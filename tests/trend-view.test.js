/**
 * TS-21: visitors by month in the province in view, from Administrative Area's shared file (js/trend-view.js, the same
 * bytes as CityMETER · Hotel's), the section in a district and a province (js/context.js#visitorsSection, placed by
 * js/app.js#areaContextHTML before the activity calendar), its source in the view's one provenance line, and the
 * calendar's coverage line (how many of the area's activities the calendar counts). The fixture is three provinces of
 * the shared file as read on 12 Dec 2026.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.js';
import {VISITORS_FILE, validTrend, visitorsAt, visitorsBlock, visitorsSource} from '../js/trend-view.js';
import {visitorsSection, calendarCoverage, calendarSection, calendarOf, CAL_YEARS} from '../js/context.js';
import {renderArea, provenance} from '../js/panel.js';
import {buildAreaProfile} from '../js/profile-model.js';
import {filterRows, unitWords} from '../js/model.js';

const DOC = JSON.parse(readFileSync(new URL('./fixtures/visitors-sample.json', import.meta.url), 'utf8'));
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const NAMES = {BKK: 'กรุงเทพมหานคร', CMI: 'เชียงใหม่', PKT: 'ภูเก็ต'};
const nameOf = code => NAMES[code] || code;

test('the shared file is read by its address beside this page; a district shows its province, the country nothing', () => {
  assert.equal(VISITORS_FILE, '../administrativearea/data/trend/visitors.json');
  assert.ok(validTrend(DOC));
  assert.ok(!validTrend({...DOC, areas: {CMI: [['2026-10', 0, 'no_data']]}}), 'missing is never 0');
  assert.equal(visitorsAt({area: {province: 'CMI'}}), 'CMI');
  assert.equal(visitorsAt({province: 'PKT'}), 'PKT');
  assert.equal(visitorsAt({}), '');
  assert.equal(visitorsBlock(DOC, 'TH', {nameOf}), '', 'the file has no country total');
});

test('the season reading and the source in the words of the file', () => {
  const th = text(visitorsBlock(DOC, 'CMI', {nameOf}));
  assert.ok(th.includes('12 เดือนล่าสุด (พ.ย. 2568 – ต.ค. 2569) 12.31 ล้าน คน-ครั้ง จาก 11.95 ล้าน ใน 12 เดือนก่อน (+3.0%)'), th.slice(0, 300));
  assert.equal(visitorsSource(DOC), 'ผู้เยี่ยมเยือนรายเดือน: กระทรวงการท่องเที่ยวและกีฬา ผ่าน CityMETER Administrative Area อ่าน 12 ธ.ค. 2569');
  const en = text(visitorsBlock(DOC, 'PKT', {lang: 'en', nameOf: c => ({PKT: 'Phuket'})[c] || c}));
  assert.ok(en.includes('14.05 million visits, from 14.29 million in the 12 months before (−1.7%)') && !/[฀-๿]/.test(en), en.slice(0, 300));
  const section = visitorsSection(visitorsBlock(DOC, 'CMI', {nameOf}), 'เชียงใหม่');
  assert.ok(text(section).startsWith('ผู้เยี่ยมเยือนเชียงใหม่ คน-ครั้งต่อเดือน'), text(section).slice(0, 80));
  assert.ok(section.includes('aria-labelledby="visitors-title"') && section.includes('trend-section'));
  assert.equal(visitorsSection('', 'เชียงใหม่'), '');
});

test('the calendar says how many of the area\'s activities it counts: a numerator, a denominator and the years', () => {
  const two = calendarOf([{kind: 'activity', start: '2023-11-14', end: '2023-11-16'}, {kind: 'activity', start: '2026-01-01', end: ''}, {kind: 'attraction', start: '', end: ''}]);
  assert.equal(text(calendarCoverage(two)), '1 จาก 2 กิจกรรม อยู่ในปี พ.ศ. 2566–2568');
  assert.match(calendarCoverage(two), /class="bar-fill coverage-fill" style="width:50%"/);
  assert.equal(calendarCoverage(calendarOf([{kind: 'attraction'}])), '', 'no activity, no line');
  const later = calendarOf([{kind: 'activity', start: '2026-03-01', end: '2026-03-02'}]);
  const empty = text(calendarSection(later, {hint: ''}));
  assert.ok(empty.includes('0 จาก 1 กิจกรรม อยู่ในปี พ.ศ. 2566–2568') && !empty.includes('ไม่มีกิจกรรมในข้อมูล'), 'an area whose activities all fall after the calendar is not called empty');
  const {data} = load();
  const all = calendarOf(data.rows);
  const acts = data.rows.filter(r => r.kind === 'activity').length;
  assert.equal(all.records + all.outside, acts, 'every activity is counted in or out (all carry a start date)');
  assert.ok(text(calendarSection(all, {hint: ''})).includes(`${all.records.toLocaleString('en-US')} จาก ${acts.toLocaleString('en-US')} กิจกรรม อยู่ในปี พ.ศ. ${CAL_YEARS[0] + 543}–${CAL_YEARS[CAL_YEARS.length - 1] + 543}`));
});

test('a district carries the visitors section in its context and the source in its one provenance line, with no caveat', () => {
  const {data, index} = load();
  const kind = 'attraction', rows = filterRows(data.rows, {kind});
  const visitors = visitorsSection(visitorsBlock(DOC, 'CMI', {nameOf}), 'เชียงใหม่');
  const base = {meta: data.meta, unit: unitWords(kind), index, ctypes: data.ctypes};
  const html = renderArea(buildAreaProfile(rows, '5001', index, data.groups, {metric: kind, ctypes: data.ctypes}), () => '#000',
    {...base, areaContext: visitors, trendSource: visitorsSource(DOC)});
  const t = text(html);
  assert.ok(t.includes('ผู้เยี่ยมเยือนเชียงใหม่'));
  assert.ok(html.indexOf('trend-section') < html.indexOf('class="hint panel-foot provenance"'));
  assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1);
  assert.ok(text(html.slice(html.indexOf('class="hint panel-foot provenance"'))).includes('ผู้เยี่ยมเยือนรายเดือน: กระทรวงการท่องเที่ยวและกีฬา'));
  assert.ok(!/ไม่ใช่|ยังไม่ได้ตรวจ|อาจเป็นไปได้|ไม่ได้แปลว่า|ยืนยันแล้ว|ค่าประมาณ/.test(t), 'no caveat on screen');
  assert.ok(!text(provenance(base, 'อำเภอเมืองเชียงใหม่ เชียงใหม่', {context: ''})).includes('ผู้เยี่ยมเยือนรายเดือน'), 'no section, no source');
});

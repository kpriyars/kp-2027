import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays, wd, diffDays, occ, fmtTime, csvString } from '../js/utils.js';
import { parseTextLines, parseICS, normalizeDate, inferCategory } from '../js/importer.js';
import { seed } from '../js/state.js';

// 1. Date & Recurrence Tests
assert.equal(addDays('2027-01-31', 1), '2027-02-01');
assert.equal(wd('2027-01-01'), 5); // 2027-01-01 is Friday (5)
assert.equal(diffDays('2027-01-01', '2027-01-10'), 9);
assert.equal(fmtTime('14:30', '12h'), '2:30 PM');
assert.equal(fmtTime('14:30', '24h'), '14:30');

const weeklyEv = { d: '2027-01-04', r: { f: 'WEEKLY', i: 1, b: [1, 3], u: '2027-01-20' } };
assert.equal(occ(weeklyEv, '2027-01-04'), true);  // Mon
assert.equal(occ(weeklyEv, '2027-01-06'), true);  // Wed
assert.equal(occ(weeklyEv, '2027-01-05'), false); // Tue
assert.equal(occ(weeklyEv, '2027-01-25'), false); // Past end date

// 2. Academic Calendar Importer Tests
assert.equal(normalizeDate('22/02/2027'), '2027-02-22');
assert.equal(normalizeDate('14 Apr 2027'), '2027-04-14');
assert.equal(inferCategory('CAT-I Examination Begins'), 'Exam');
assert.equal(inferCategory('Tamil New Year Holiday'), 'Holiday');

const parsed = parseTextLines('2027-02-22,CAT-I Begins,Exam,Original CAT-I note\n14 Apr 2027 - Pongal Holiday');
assert.equal(parsed.length, 2);
assert.equal(parsed[0].c, 'Exam');
assert.equal(parsed[1].d, '2027-04-14');
assert.equal(parsed[1].c, 'Holiday');

const ics = `BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20270503\nSUMMARY:FAT Examination\nDESCRIPTION:Final Assessment Test\nEND:VEVENT\nEND:VCALENDAR`;
const icsEvents = parseICS(ics);
assert.equal(icsEvents.length, 1);
assert.equal(icsEvents[0].d, '2027-05-03');
assert.equal(icsEvents[0].c, 'Exam');

// 3. CSV Export Test
const csv = csvString([{ a: 'hello, world', b: 42 }]);
assert.ok(csv.includes('"hello, world"'));

// 4. Seed & Branding Integrity
const s = seed();
assert.ok(Array.isArray(s.rt) && s.rt.length >= 12);
assert.equal(s.lg.cpp, 30);
assert.equal(s.dg, 2);

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes('<title>KP — Personal Workspace</title>'));
assert.ok(!/lifeos/i.test(html));

console.log('All KP 2027 tests passed.');

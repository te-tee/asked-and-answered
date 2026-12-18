import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv, isoDate, guessColumns, guessMonthFirst, outcomeOf, recordsFromRows } from '../src/engine/csv.js';
import { replay, buckets } from '../src/engine/replay.js';
import { repeatMap } from '../src/engine/map.js';

test('CSV: quotes, commas and line breaks inside fields, tabs and semicolons as separators', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi""\nthere"\n'), [['a', 'b'], ['x, y', 'say "hi"\nthere']]);
  assert.deepEqual(parseCsv('a\tb\r\n1\t2\r\n'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('﻿a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,b\n\n,\n1,2\n'), [['a', 'b'], ['1', '2']]);
});

test('dates in the formats logs use, day first unless the file says otherwise', () => {
  assert.equal(isoDate('2025-03-14'), '2025-03-14');
  assert.equal(isoDate('14/03/2025'), '2025-03-14');
  assert.equal(isoDate('14.03.25'), '2025-03-14');
  assert.equal(isoDate('14 March 2025'), '2025-03-14');
  assert.equal(isoDate('Sept 4, 2025'), '2025-09-04');
  assert.equal(isoDate('03/14/2025', { monthFirst: true }), '2025-03-14');
  assert.equal(isoDate('not a date'), null);
  assert.equal(isoDate('14/13/2025'), null);
  assert.equal(guessMonthFirst(['03/14/2025', '04/02/2025']), true);
  assert.equal(guessMonthFirst(['14/03/2025', '04/02/2025']), false);
});

test("columns are found by name, and outcomes map to the app's", () => {
  assert.deepEqual(guessColumns(['Case Number', 'Date Received', 'Date Completed', 'Status', 'Case Label']), { ref: 0, title: 4, received: 1, answered: 2, outcome: 3 });
  const c = guessColumns(['Reference', 'Request', 'Received', 'Response date', 'Outcome', 'Link']);
  assert.equal(c.title, 1);
  assert.equal(c.url, 5);
  assert.equal(outcomeOf('All information sent', '2025-01-01'), 'released');
  assert.equal(outcomeOf('Some information sent', '2025-01-01'), 'part-released');
  assert.equal(outcomeOf('Refused - s.43 exemption', '2025-01-01'), 'refused');
  assert.equal(outcomeOf('Information not held', '2025-01-01'), 'not-held');
  assert.equal(outcomeOf('Withdrawn', '2025-01-01'), null);
  assert.equal(outcomeOf('', '2025-01-01'), 'released');
  assert.equal(outcomeOf('Open', null), null);
});

test('rows become replay records; what is left out is counted', () => {
  const rows = parseCsv('Ref,Received,Answered,Outcome,Title\nA1,01/02/2025,20/02/2025,Released,Parking fines 2024\nA1,01/02/2025,,,Duplicate\nA2,,,,No date\nA3,05/03/2025,,,\nA4,10/03/2025,,Open,Parking fines issued in 2024\n');
  const { records, skipped } = recordsFromRows(rows, guessColumns(rows[0]));
  assert.equal(records.length, 2);
  assert.deepEqual(skipped, { noDate: 1, noTitle: 1, duplicate: 1, overLimit: 0 });
  assert.deepEqual(records[0].release, { outcome: 'released', answeredAt: '2025-02-20' });
  assert.equal(records[1].release, null);
  const r = replay(records);
  assert.equal(r.matched, 1);
  assert.equal(r.pairs[1].best.key, 'A1');
});

test('the sample log replays in the browser the same way, from titles alone', () => {
  const rows = parseCsv(readFileSync(new URL('../ui/public/sample-disclosure-log.csv', import.meta.url), 'utf8'));
  const { records, skipped } = recordsFromRows(rows, guessColumns(rows[0]));
  assert.equal(records.length, 82);
  assert.equal(Object.values(skipped).reduce((a, b) => a + b, 0), 0);
  const r = replay(records);
  assert.ok(r.matched > 15, `matched ${r.matched}`);
  const b = buckets(r.pairs);
  assert.equal(b.rows.reduce((n, x) => n + x.same + x.partial + x.other, 0), r.requests);
});

test('the sample log under the repeat map is its own council and maps to its own subjects', () => {
  const rows = parseCsv(readFileSync(new URL('../ui/public/sample-foi-log.csv', import.meta.url), 'utf8'));
  const cols = guessColumns(rows[0]);
  assert.deepEqual([cols.ref, cols.received, cols.answered, cols.outcome, cols.title], [0, 1, 2, 3, 4]);
  const { records, skipped } = recordsFromRows(rows, cols);
  assert.equal(records.length, rows.length - 1);
  assert.equal(skipped.noDate + skipped.noTitle + skipped.duplicate, 0);
  const m = repeatMap(records, replay(records, { examples: 0 }));
  assert.ok(m.headline.matched > 40 && m.headline.share > 25 && m.headline.share < 50, `matched ${m.headline.matched}`);
  assert.equal(m.lanes[0].title, 'Number of fixed penalty notices for littering');
  assert.ok(m.threads.length > 30);
});

test('a log longer than the limit keeps its newest requests', async () => {
  const { recordsFromRows } = await import('../src/engine/csv.js');
  const rows = [['Ref', 'Title', 'Date received']];
  for (let i = 0; i < 30; i++) rows.push([`R${i}`, `Request ${i}`, `2025-01-${String(i + 1).padStart(2, '0')}`]);
  const { records, skipped } = recordsFromRows(rows, { ref: 0, title: 1, received: 2 }, { max: 10 });
  assert.equal(records.length, 10);
  assert.equal(skipped.overLimit, 20);
  assert.equal(records[0].received, '2025-01-21');
  assert.equal(records.at(-1).received, '2025-01-30');
});

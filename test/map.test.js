import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../src/engine/replay.js';
import { repeatMap, monthTicks } from '../src/engine/map.js';
import { cleanConfig } from '../src/engine/config.js';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { repeatMapFor } from '../src/map.js';

const rec = (key, title, received, answeredAt = null, extra = {}) => ({ key, title, text: '', received, open: !answeredAt, release: answeredAt ? { outcome: 'released', answeredAt } : null, ...extra });

test('repeats get a thread back to the answer that already covered them, in their subject row', () => {
  const records = [
    rec('A-1', 'Parking fines issued in 2024', '2025-01-10', '2025-02-01'),
    rec('A-2', 'Library opening hours', '2025-01-12', '2025-01-20'),
    rec('A-3', 'Number of parking fines issued in 2024', '2025-03-01', '2025-03-20'),
    rec('A-4', 'Parking fines issued in 2024', '2025-04-02'),
    rec('A-5', 'Pothole compensation claims', '2025-04-03'),
  ];
  const m = repeatMap(records, replay(records), { hoursPerRequest: 5 });
  assert.equal(m.lanes.length, 1);
  assert.equal(m.lanes[0].firstAnswer, 'A-1');
  assert.equal(m.lanes[0].asks, 3);
  assert.equal(m.lanes[0].shouldPublish, true, 'asked three times and not on the disclosure log');
  const by = Object.fromEntries(m.dots.map((d) => [d.key, d]));
  assert.equal(by['A-1'].kind, 'first');
  assert.equal(by['A-3'].kind, 'same');
  assert.equal(by['A-3'].source, 'A-1');
  assert.equal(by['A-4'].lane, 0);
  assert.equal(by['A-2'].lane, -1, 'a subject asked once stays out of the rows');
  assert.equal(by['A-5'].kind, 'open');
  assert.ok(m.threads.every((t) => t.lane === 0 && by[t.from].lane === 0));
  assert.equal(m.headline.matched, 2);
  assert.equal(m.headline.hours, 10);
  assert.deepEqual(m.ticks, ['2025-01-01', '2025-02-01', '2025-03-01', '2025-04-01']);
});

test('month ticks span the years and stop at the last month', () => {
  assert.deepEqual(monthTicks('2025-11-20', '2026-02-03'), ['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01']);
  assert.deepEqual(monthTicks(null, null), []);
});

test('hours per request is a setting with sane bounds', () => {
  assert.equal(cleanConfig({ hoursPerRequest: '6.5' }).hoursPerRequest, 6.5);
  assert.throws(() => cleanConfig({ hoursPerRequest: 0 }), /between/);
});

test('the demo project draws a repeat map with the round-robin in one row', async () => {
  const fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  try {
    for (let i = 0; i < 400; i++) {
      const st = await runNextStep();
      if (st.state.done || st.state.error) break;
    }
    const m = await repeatMapFor();
    assert.equal(m.demo, true);
    assert.ok(m.lanes.length >= 4, `lanes: ${m.lanes.length}`);
    assert.ok(m.threads.length >= 10, `threads: ${m.threads.length}`);
    assert.equal(m.headline.requests, m.dots.length);
    const rrLane = m.lanes.find((l) => l.requests >= 12);
    assert.ok(rrLane, 'the round-robin of twelve sits in one row');
    assert.ok(!/requester|@/.test(JSON.stringify(m)), "the map carries no requester details");
  } finally {
    fake.restore();
    __pinTodayForTests(null);
  }
});

test('subjects never merge: a request linked to two subjects does not join them into one row', () => {
  // Two subjects, each a cluster of four, and one request that sits in the first but whose best earlier answer is in
  // the second. Joining every link merged such subjects until one row held most of a real council's log.
  const day = (i) => `2025-0${i}-01`;
  const records = [];
  const pairs = [];
  const add = (key, title, i, best = null) => {
    records.push(rec(key, title, day(i), `2025-0${i}-15`));
    pairs.push({ key, title, received: day(i), best });
  };
  const same = (key) => ({ key, kind: 'same', score: 0.9 });
  add('A-1', 'Pothole repairs', 1);
  add('C-1', 'Flood claims', 1);
  add('A-2', 'Pothole repairs', 2, same('A-1'));
  add('C-2', 'Flood claims', 2, same('C-1'));
  add('A-3', 'Pothole repairs', 3, same('A-2'));
  add('C-3', 'Flood claims', 3, same('C-2'));
  add('A-4', 'Pothole flood repairs', 4, same('C-3'));
  add('C-4', 'Flood claims', 4, same('C-3'));
  const rep = { pairs, clusters: [{ keys: ['A-1', 'A-2', 'A-3', 'A-4'] }, { keys: ['C-1', 'C-2', 'C-3', 'C-4'] }], rrGroups: [] };
  const m = repeatMap(records, rep);
  assert.deepEqual(m.lanes.map((l) => l.requests), [4, 4]);
});

test("an imported log's map says when it doesn't know what was published", () => {
  const records = [rec('A-1', 'Parking fines issued in 2024', '2025-01-10', '2025-02-01'), rec('A-2', 'Parking fines issued in 2024', '2025-03-01')];
  assert.equal(repeatMap(records, replay(records)).publishedKnown, false);
  records[0].published = { url: 'https://example.org/log/1', at: '2025-02-02' };
  assert.equal(repeatMap(records, replay(records)).publishedKnown, true);
});

test('the city gets every subject asked more than once, busiest first, with how many matched an earlier answer', () => {
  const records = [
    rec('A-1', 'Parking fines issued in 2024', '2025-01-10', '2025-02-01'),
    rec('A-2', 'Library opening hours', '2025-01-12', '2025-01-20'),
    rec('A-3', 'Number of parking fines issued in 2024', '2025-03-01', '2025-03-20'),
    rec('A-4', 'Parking fines issued in 2024', '2025-04-02'),
    rec('A-5', 'Pothole compensation claims', '2025-04-03'),
  ];
  const m = repeatMap(records, replay(records), { hoursPerRequest: 5 });
  assert.equal(m.subjects.length, 1, 'subjects asked once get no tower');
  const [s] = m.subjects;
  assert.equal(s.requests, 3);
  assert.equal(s.answered, 2, 'the two repeats matched the first answer');
  assert.deepEqual(s.keys, ['A-1', 'A-3', 'A-4']);
  assert.equal(s.firstAnswer, 'A-1', 'a tower knows the answer it would publish');
  assert.equal(s.published, null);
  assert.ok(s.answered <= s.requests);
  const capped = repeatMap(records, replay(records), { subjectLimit: 0 });
  assert.equal(capped.subjects.length, 0);
});

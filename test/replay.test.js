import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../src/engine/replay.js';
import { parseCsv, barnetRecords, baseline, wilson, seededSample } from '../scripts/proof/replay-csv.mjs';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { proof } from '../src/proof.js';

const rec = (key, title, received, answeredAt = null, extra = {}) => ({ key, title, text: '', received, release: answeredAt ? { outcome: 'released', answeredAt } : null, ...extra });

test('the replay only sees answers given before the request arrived', () => {
  const r = replay([
    rec('A-1', 'Parking fines issued in 2024', '2025-01-10', '2025-02-01'),
    rec('A-2', 'Parking fines issued in 2024', '2025-01-20', '2025-02-10'), // A-1 not answered yet
    rec('A-3', 'Number of parking fines in 2024', '2025-03-01', '2025-03-20'), // A-1 and A-2 known
    rec('A-4', 'Library opening hours', '2025-03-02'),
  ]);
  const by = Object.fromEntries(r.pairs.map((p) => [p.key, p.best]));
  assert.equal(by['A-1'], null);
  assert.equal(by['A-2'], null, 'an answer given after the request arrived is never suggested');
  assert.equal(by['A-3'].kind, 'same');
  assert.equal(by['A-4'], null);
  assert.equal(r.matched, 1);
  assert.equal(r.requests, 4);
});

test('refusals and "not held" are not answers to reuse, and publication counts only if it came first', () => {
  const r = replay([
    rec('A-1', 'Council fleet fuel cards', '2025-01-01', null, { release: { outcome: 'not-held', answeredAt: '2025-01-05' } }),
    rec('A-2', 'Council fleet fuel cards', '2025-02-01'),
    rec('A-3', 'Air quality monitoring results 2025', '2025-03-01', '2025-03-10', { published: { at: '2025-03-12T09:00:00Z', url: 'https://x.example/1' } }),
    rec('A-4', 'Air quality monitoring results 2025', '2025-03-11'),
    rec('A-5', 'Air quality monitoring results 2025', '2025-03-20'),
  ]);
  const by = Object.fromEntries(r.pairs.map((p) => [p.key, p.best]));
  assert.equal(by['A-2'], null);
  assert.equal(by['A-4'].publishedThen, false, 'published the day after it arrived');
  assert.equal(by['A-5'].publishedThen, true);
  assert.equal(r.pointToPublished, 1);
});

test('rule of three: requests after the third ask are counted', () => {
  const rows = ['2025-01-10', '2025-03-10', '2025-05-10', '2025-07-10', '2025-09-10'].map((d, i) => rec(`A-${i + 1}`, 'Empty homes list with addresses', d, d.replace(/-10$/, '-20')));
  const r = replay(rows);
  assert.equal(r.repeats.subjects, 1);
  assert.equal(r.repeats.top[0].thirdAsk, '2025-05-10');
  assert.equal(r.repeats.afterThird, 2);
  assert.equal(r.from, null);
  const later = replay(rows, { from: '2025-08-01' });
  assert.equal(later.requests, 1, 'history before "from" still counts, but is not reported');
  assert.equal(later.matched, 1);
});

test('the Barnet CSV maps as pre-registered', () => {
  const csv = [
    'Case number,Date received,Date due,Date completed,Days open,Directorate,Team,Status,Case label,Category,Internal Review received,Internal Review due,Internal Review completed,IR Outcome,',
    '1,03/03/2021,01/04/2021,18/03/2021,10,Re,Traffic,All information sent,Yellow Line Traffic Restriction - Raleigh Close,Resident,,,,,',
    '2,04/03/2021,06/04/2021,01/04/2021,19,Finance,HR,Information not held,"Support for children, over 3 months",Individual,,,,,',
    '2,04/03/2021,06/04/2021,01/04/2021,19,Finance,HR,Information not held,duplicate row,Individual,,,,,',
    '3,05/03/2021,07/04/2021,,,,Planning,Open,"Freedom of Information  Request- ""signage"" at Mayfield Avenue",Individual,,,,,',
    '4,05/03/2021,07/04/2021,07/04/2021,20,X,Y,Some information sent but part exempt,Covid Changes,Press,,,,,',
  ].join('\r\n');
  const recs = barnetRecords(parseCsv(csv));
  assert.equal(recs.length, 4);
  assert.deepEqual(recs.map((r) => r.release?.outcome ?? null), ['released', null, null, 'part-released']);
  assert.equal(recs[0].received, '2021-03-03');
  assert.equal(recs[0].release.answeredAt, '2021-03-18');
  assert.equal(recs[1].title, 'Support for children, over 3 months');
  assert.equal(recs[2].open, true);
  assert.equal(recs[2].title, 'Freedom of Information Request- "signage" at Mayfield Avenue');
});

test('baseline, sample and interval helpers', () => {
  const b = baseline([rec('A-1', 'FOI request: Recycling!', '2025-01-01', '2025-01-10'), rec('A-2', 'recycling', '2025-02-01'), rec('A-3', 'Recycling rates', '2025-02-02')], '2025-01-15');
  assert.deepEqual(b, { requests: 2, matched: 1, matchedShare: 50 });
  const list = Array.from({ length: 50 }, (_, i) => i);
  assert.deepEqual(seededSample(list, 10, 7), seededSample(list, 10, 7));
  assert.notDeepEqual(seededSample(list, 10, 7), seededSample(list, 10, 8));
  const [lo, hi] = wilson(80, 100);
  assert.ok(lo > 0.70 && lo < 0.72 && hi > 0.86 && hi < 0.88);
});

test('the proof page replays the demo project and says it is demo data', async () => {
  const fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  try {
    let st;
    for (let i = 0; i < 400; i++) {
      st = await runNextStep();
      if (st.state.done || st.state.error) break;
    }
    const p = await proof();
    assert.equal(p.demo, true);
    assert.equal(p.requests, 82);
    assert.ok(p.matched > 20);
    assert.equal(p.roundRobins.largest, 12);
    assert.equal(p.timeline.length, 82);
    assert.equal(p.examples[0].key, st.state.hero.consultants);
    // one example per round-robin
    assert.equal(p.examples.filter((e) => /cyber/i.test(e.title)).length, 1);
    assert.ok(!JSON.stringify(p).includes('requester'));
    // the month-by-month chart counts every replayed request once
    const total = p.buckets.rows.reduce((n, r) => n + r.same + r.partial + r.other, 0);
    assert.equal(total, p.requests);
    assert.equal(p.buckets.rows.reduce((n, r) => n + r.same + r.partial, 0), p.matched);
  } finally {
    fake.restore();
    __pinTodayForTests(null);
  }
});

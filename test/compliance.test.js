import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compliance, bandFor, deadlineStrip, monthsBack } from '../src/engine/compliance.js';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { complianceFor } from '../src/compliance.js';

const ans = (key, received, at) => ({ key, title: key, law: 'uk-foia', received, events: [{ type: 'answered', at }], open: false, release: { outcome: 'released', answeredAt: at } });
const open = (key, received, events = []) => ({ key, title: key, law: 'uk-foia', received, events, open: true });

test('bands follow the ICO toolkit: 95% and up is good, 90 to 95 adequate, under 90 unsatisfactory', () => {
  assert.equal(bandFor(0.95).id, 'good');
  assert.equal(bandFor(19 / 20).id, 'good');
  assert.equal(bandFor(0.9).id, 'adequate');
  assert.equal(bandFor(0.8999).id, 'unsatisfactory');
  assert.equal(bandFor(null), null);
});

test('the rate counts answers in the last twelve months, on time against the legal deadline', () => {
  const recs = [
    ans('A-1', '2026-03-02', '2026-03-20'), // on time
    ans('A-2', '2026-04-01', '2026-05-20'), // late
    ans('A-3', '2025-06-02', '2025-06-20'), // outside the window
    open('A-4', '2026-12-01'),
  ];
  const c = compliance(recs, { today: '2026-12-16' });
  assert.equal(c.answered, 2);
  assert.equal(c.onTime, 1);
  assert.equal(c.rate, 0.5);
  assert.equal(c.band, 'unsatisfactory');
  assert.equal(c.lateAnswers[0].key, 'A-2');
  assert.ok(c.lateAnswers[0].lateBy > 0);
  assert.equal(c.months.length, 12);
  assert.equal(c.months.find((m) => m.month === '2026-05').late, 1);
});

test('open requests: overdue are late, an earlier answer makes one ready, a close deadline without one is at risk', () => {
  const recs = [
    ...Array.from({ length: 19 }, (_, i) => ans(`A-${i + 1}`, '2026-06-01', '2026-06-10')),
    ans('A-20', '2026-06-01', '2026-08-10'),
    open('B-1', '2026-10-01'), // overdue
    open('B-2', '2026-11-20'), // due soon, nothing to reuse
    open('B-3', '2026-11-20'), // due soon, earlier answer
    open('B-4', '2026-12-14'), // plenty of time
    open('B-5', '2026-12-10', [{ type: 'clarification-requested', at: '2026-12-11' }]),
  ];
  const c = compliance(recs, { today: '2026-12-16', ready: (k) => (k === 'B-3' ? { kind: 'same', source: 'A-1' } : null) });
  const f = Object.fromEntries(c.open.map((o) => [o.key, o.forecast]));
  assert.deepEqual(f, { 'B-1': 'late', 'B-2': 'at-risk', 'B-3': 'ready', 'B-4': 'on-track', 'B-5': 'paused' });
  assert.equal(c.rate, 0.95);
  assert.deepEqual(c.counts, { open: 5, paused: 1, overdue: 1, atRisk: 1, ready: 1, onTrack: 1 });
  assert.equal(c.forecast.allOnTime.total, 24);
  assert.equal(c.forecast.allOnTime.onTime, 22);
  assert.equal(c.forecast.riskLate.onTime, 21);
});

test('the deadline strip runs to the 20th working day and names the bank holidays on the way', () => {
  const s = deadlineStrip('2026-12-16', { calendar: 'uk-any' });
  assert.equal(s.days.filter((d) => d.working).length, 21, 'today and the next 20 working days');
  assert.equal(s.days.find((d) => d.date === '2026-12-25').holiday, 'Christmas Day');
  assert.equal(s.days.find((d) => d.date === '2027-01-01').holiday, "New Year's Day");
  assert.equal(s.days.find((d) => d.date === '2026-12-19').working, false);
  assert.deepEqual(monthsBack('2026-12-16', 3), ['2026-10', '2026-11', '2026-12']);
});

test('the demo council is adequate, two requests decide the band, and the round-robin of twelve is ready', async () => {
  fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  try {
    for (let i = 0; i < 400; i++) {
      const st = await runNextStep();
      if (st.state.done || st.state.error) break;
    }
    const c = await complianceFor();
    assert.equal(c.demo, true);
    assert.equal(c.band, 'adequate');
    assert.equal(c.late, 4);
    assert.equal(c.counts.overdue, 1);
    assert.equal(c.counts.atRisk, 2);
    assert.equal(c.forecast.allOnTime.band, 'adequate');
    assert.equal(c.forecast.riskLate.band, 'unsatisfactory');
    assert.equal(c.forecast.group.size, 12);
    assert.ok(c.forecast.group.ifLate.rate < 0.8);
    assert.ok(c.open.filter((o) => o.roundRobin).every((o) => o.forecast === 'ready'));
    assert.ok(!JSON.stringify(c).includes('requester'), 'no requester details on the compliance view');
  } finally {
    __pinTodayForTests(null);
  }
});

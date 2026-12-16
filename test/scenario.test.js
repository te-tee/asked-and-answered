import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenarioRequests, daysAgo, PAST, OPEN, ROUND_ROBIN } from '../src/seed/scenario.js';
import { computeClock } from '../src/engine/clock.js';
import { LAW_IDS } from '../src/engine/laws.js';
import { OUTCOMES } from '../src/engine/request.js';

const TODAY = '2026-12-16';
const all = scenarioRequests(TODAY);

test('the demo world has the size the story needs', () => {
  assert.equal(PAST.length, 60);
  assert.equal(OPEN.length, 10);
  assert.equal(ROUND_ROBIN.length, 12);
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
});

test('dates are relative to the day it is loaded', () => {
  assert.equal(daysAgo(TODAY, 0), TODAY);
  assert.equal(daysAgo('2026-03-01', 1), '2026-02-28');
  for (const r of all) {
    assert.ok(r.received <= TODAY, r.id);
    if (!r.open) assert.ok(r.received < r.answeredAt && r.answeredAt <= TODAY, r.id);
  }
});

test('every record is well formed', () => {
  for (const r of all) {
    assert.ok(LAW_IDS.includes(r.law), r.id);
    assert.ok(r.title && r.text && r.requester?.name, r.id);
    if (!r.open) assert.ok(Object.keys(OUTCOMES).includes(r.release.outcome), `${r.id} ${r.release.outcome}`);
  }
});

test('the open queue looks live: due this week, overdue, paused and extended clocks', () => {
  const clocks = all.filter((r) => r.open).map((r) => ({ id: r.id, ...computeClock({ law: r.law, received: r.received, events: r.events, today: TODAY }) }));
  const states = new Set(clocks.map((c) => c.state));
  assert.ok(states.has('overdue'), 'one overdue');
  assert.ok(states.has('paused'), 'one paused');
  assert.ok(clocks.some((c) => c.state === 'running' && c.daysLeft <= 5), 'some due this week');
  assert.ok(clocks.some((c) => c.appliedExtensions.length), 'one extended');
});

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { onRequestCreated } from '../src/arrival.js';
import { CHECKS, siteCheckNext, siteCheckStatus, __setPollForTests } from '../src/sitecheck.js';

// "Check this site" runs the judge's path on the real site, one step per call, and waits for the live trigger.
let fake;
beforeEach(() => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  __setPollForTests(1, 5);
});
afterEach(() => {
  fake.restore();
  __pinTodayForTests(null);
  __setPollForTests(null, null);
});

async function seed() {
  for (let i = 0; i < 400; i++) {
    const st = await runNextStep();
    if (st.state.done || st.state.error) return st;
  }
  throw new Error('seed did not finish');
}
const newest = () => [...fake.db.issues.values()].sort((a, b) => Number(b.id) - Number(a.id))[0].key;

test('without the demo the check stops at the first step and says what to do', async () => {
  assert.equal((await siteCheckStatus()).run, null, 'never run');
  const st = await siteCheckNext({ restart: true });
  assert.equal(st.run.done, true);
  assert.equal(st.run.results.length, 1);
  assert.equal(st.run.results[0].state, 'fail');
  assert.match(st.run.results[0].detail, /Load the demo first/);
});

test('on a loaded demo every check passes, and the arrival check waits for the real trigger', async () => {
  await seed();
  let st = await siteCheckNext({ restart: true }); // demo
  assert.equal(st.run.results[0].state, 'pass');
  assert.match(st.run.results[0].detail, /82 requests in FOI/);

  st = await siteCheckNext(); // files the test request
  const key = newest();
  assert.equal(st.run.next, 1, 'still on the arrival check');
  st = await siteCheckNext(); // the trigger hasn't run yet: keep waiting
  assert.equal(st.run.next, 1);
  await onRequestCreated({ issue: { key } }); // Jira's trigger fires
  st = await siteCheckNext();
  const arrival = st.run.results.find((r) => r.id === 'arrival');
  assert.equal(arrival.state, 'pass', arrival.detail);
  assert.match(arrival.detail, new RegExp(`${key} matched to FOI-\\d+`));

  for (let i = 0; i < 20 && !st.run.done; i++) st = await siteCheckNext();
  assert.equal(st.run.done, true);
  const by = Object.fromEntries(st.run.results.map((r) => [r.id, r]));
  assert.deepEqual(st.run.results.map((r) => r.id), CHECKS.map((c) => c.id), 'one result per check, in order');
  for (const id of ['match', 'draft', 'clock', 'group', 'privacy', 'disclosure', 'portal']) assert.equal(by[id].state, 'pass', `${id}: ${by[id].detail}`);
  assert.match(by.group.detail, /^12 requests share one answer/);
  assert.match(by.clock.detail, /^(\d+) of \1 Jira due dates match the law/);
  assert.ok(['pass', 'skip'].includes(by.ai.state));
  assert.equal(st.run.failed, 0);

  // the result is kept for the next visit
  const again = await siteCheckStatus();
  assert.equal(again.run.done, true);
  assert.equal(again.run.passed, st.run.passed);
});

test('a due date someone changed by hand is reported, not hidden', async () => {
  await seed();
  const open = [...fake.db.issues.values()].find((i) => i.fields.status.statusCategory.key !== 'done' && i.fields.duedate);
  open.fields.duedate = '2030-01-01';
  let st = await siteCheckNext({ restart: true });
  st = await siteCheckNext();
  await onRequestCreated({ issue: { key: newest() } });
  for (let i = 0; i < 20 && !st.run.done; i++) st = await siteCheckNext();
  const clock = st.run.results.find((r) => r.id === 'clock');
  assert.equal(clock.state, 'fail');
  assert.match(clock.detail, new RegExp(`for example ${open.key}`));
});

test('a trigger that never fires fails the arrival check with the fix', async () => {
  await seed();
  let st = await siteCheckNext({ restart: true });
  st = await siteCheckNext();
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 120_000;
    st = await siteCheckNext();
  } finally {
    Date.now = realNow;
  }
  const arrival = st.run.results.find((r) => r.id === 'arrival');
  assert.equal(arrival.state, 'fail');
  assert.match(arrival.detail, /forge install --upgrade/);
});

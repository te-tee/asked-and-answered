import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { askedBefore, desk } from '../src/desk.js';
import { askTeam, workingDaysBefore } from '../src/parts.js';
import { workingDayTest } from '../src/engine/holidays.js';

let fake;
let hero;
before(async () => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  let st;
  for (let i = 0; i < 400; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  hero = st.state.hero;
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

test('a request of three questions: one answered before, two new for Highways, and the desk says so', async () => {
  const ab = await askedBefore(hero.potholes);
  assert.deepEqual(ab.parts.map((p) => [p.status, p.team]), [['answered', null], ['new', 'Highways'], ['new', 'Highways']]);
  assert.deepEqual({ ...ab.partsSummary, keys: undefined }, { total: 3, answered: 1, partly: 0, new: 2, keys: undefined });
  assert.equal(ab.matches[0].kind, 'partial', 'never "answered before" while a question is new');
  assert.equal(ab.matches[0].periodNote, '1 of 3 questions answered before; 2 new.');
  const row = (await desk()).open.find((o) => o.key === hero.potholes);
  assert.equal(row.best.kind, 'partial');
  assert.equal(row.parts.new, 2);
});

test('asking a team makes a sub-task with the question only and an internal due date before the legal one', async () => {
  const before = (await desk()).stats.open;
  const { ask } = await askTeam(hero.potholes, 2, 'acc-officer');
  assert.equal(ask.team, 'Highways');
  const task = fake.db.issues.get(ask.task);
  assert.equal(task.fields.parent.key, hero.potholes);
  assert.equal(task.fields.summary, `Highways: question 2 of ${hero.potholes}`);
  const text = JSON.stringify(task.fields.description);
  assert.match(text, /How many potholes were reported in 2025\?/);
  assert.doesNotMatch(text, /Marcus Bell|Motorists/, 'who asked never goes to the team');
  const legal = fake.db.issues.get(hero.potholes).fields.duedate;
  assert.equal(task.fields.duedate, workingDaysBefore(legal, 5, workingDayTest('uk-any')));
  assert.ok(task.fields.duedate < legal);
  assert.equal(task.asUser, true, 'made as the officer, with their permissions');
  // the sub-task is part of the request, not a request of its own
  assert.equal((await desk()).stats.open, before);
  assert.equal((await askTeam(hero.potholes, 2)).already, true, 'asked once');
  await assert.rejects(askTeam(hero.potholes, 1), /answered before/);

  let ab = await askedBefore(hero.potholes);
  assert.equal(ab.parts[1].ask.task, ask.task);
  assert.equal(ab.parts[1].ask.back, false);
  task.fields.status = { name: 'Done', statusCategory: { key: 'done' } };
  ab = await askedBefore(hero.potholes);
  assert.equal(ab.parts[1].ask.back, true, 'the team marked it done: it is back');
});

test('where a project has no sub-task type, the ask is an internal note, tracked the same way', async () => {
  fake.db.noSubtasks = true;
  const { ask } = await askTeam(hero.potholes, 3);
  assert.equal(ask.task, null);
  const note = fake.db.issues.get(hero.potholes).comments.at(-1);
  assert.match(JSON.stringify(note.body), /Asked Highways/);
  fake.db.noSubtasks = false;
});

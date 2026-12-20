import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { askedBefore, desk } from '../src/desk.js';
import { judgeMatch } from '../src/checked.js';
import { draftFrom, sendAnswer } from '../src/answer.js';
import { askTeams } from '../src/parts.js';
import { partsValidator } from '../src/validator.js';
import { __setLlmForTests, aiStatus } from '../src/ai.js';
import { officerTally } from '../src/engine/request.js';
import { historyOf } from '../src/engine/history.js';
import { getRequest } from '../src/service.js';

let fake;
let hero;
const prop = (k) => fake.db.issues.get(k).properties['aa.request'];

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
  __setLlmForTests(null);
  fake.restore();
  __pinTodayForTests(null);
});

test('the tally counts a request once: confirmed or answered from a match, else not the same', () => {
  assert.deepEqual(officerTally([]), { confirmed: 0, notSame: 0, checked: 0 });
  assert.deepEqual(
    officerTally([
      { checked: { A: { same: true } } },
      { checked: { A: { same: false }, B: { same: true } } }, // the officer found the right one
      { checked: { A: { same: false } } },
      { answeredFrom: { key: 'A', kind: 'same' } }, // answered from the match
      { answeredFrom: { key: 'A', kind: 'round-robin' } }, // a round-robin is not a judgement on a match
      {},
    ]),
    { confirmed: 3, notSame: 1, checked: 4 },
  );
});

test('an officer confirms a match: it stays, is marked, and the desk counts it', async () => {
  const src = (await askedBefore(hero.consultants)).matches[0].key;
  const before = (await desk()).stats.officers;
  const a = await judgeMatch(hero.consultants, src, true, 'acc-officer');
  assert.equal(a.matches[0].key, src);
  assert.equal(a.matches[0].officer, 'confirmed');
  assert.equal(prop(hero.consultants).checked[src].same, true);
  const after = (await desk()).stats.officers;
  assert.equal(after.confirmed, before.confirmed + 1);
  assert.ok(historyOf((await getRequest(hero.consultants)).issue.doc).some((l) => l.what === `Confirmed ${src} answers the same question`));
});

test('"Not the same" demotes the match: nothing drafts from it and the desk stops offering it', async () => {
  const before = await askedBefore(hero.potholes);
  const src = before.matches[0].key;
  assert.ok(['same', 'partial'].includes(before.matches[0].kind));
  const a = await judgeMatch(hero.potholes, src, false, 'acc-officer');
  const it = a.matches.find((m) => m.key === src);
  assert.equal(it.kind, 'related');
  assert.equal(it.officer, 'not-same');
  assert.notEqual(a.matches[0].key, src, 'the next best leads now');
  const row = (await desk()).open.find((o) => o.key === hero.potholes);
  assert.notEqual(row.best?.key, src);
  assert.equal((await desk()).stats.officers.notSame >= 1, true);
  // taken back, it is a suggestion again
  const undone = await judgeMatch(hero.potholes, src, null, 'acc-officer');
  assert.equal(undone.matches[0].key, src);
  assert.equal(undone.matches[0].officer, null);
});

test('a bad judgement is refused', async () => {
  await assert.rejects(judgeMatch(hero.potholes, hero.potholes, true), /match itself/);
  await assert.rejects(judgeMatch(hero.potholes, 'FOI-1', 'yes'), /same question/);
});

test('Resolve is refused while a part sent to a team is open, and allowed once it is done', async () => {
  __setLlmForTests({
    list: async () => ({ models: [{ model: 'claude-sonnet-test', status: 'active', class: 'sonnet' }] }),
    chat: async () => ({ choices: [{ message: { role: 'assistant', content: [{ type: 'text', text: '{"asks":["Cyber attacks each year, 2021 to 2024","Cyber attacks in 2025","Whether any ransom was paid","What recovery cost"],"covered":[0,2],"verdict":"partial","reason":"x"}' }] } }] }),
  });
  await aiStatus({ fresh: true });
  assert.deepEqual(await partsValidator({ issue: { key: hero.cyber } }), { result: true }, 'nothing sent to teams: nothing to wait for');
  const src = (await askedBefore(hero.cyber)).matches[0].key;
  const { parts } = await askTeams(hero.cyber, src, 'acc-officer');
  const refused = await partsValidator({ issue: { key: hero.cyber } });
  assert.equal(refused.result, false);
  assert.match(refused.errorMessage, /2 parts sent to teams are still open \(FOI-\d+, FOI-\d+\)/);

  // sending the letter records it but leaves the request open
  const { draft } = await draftFrom(hero.cyber, src);
  const body = draft.body.split('[add the new information here before sending]').join('figures from the team');
  const out = await sendAnswer(hero.cyber, { sourceKey: src, body, release: draft.release, resolve: true }, 'acc-officer');
  assert.equal(out.resolved, false);
  assert.equal(out.leftOpen.length, 2);
  assert.notEqual(fake.db.issues.get(hero.cyber).fields.status.statusCategory.key, 'done');

  fake.db.issues.get(parts[0].key).fields.status = { name: 'Done', statusCategory: { key: 'done' } };
  assert.match((await partsValidator({ issue: { key: hero.cyber } })).errorMessage, /^A part sent to a team is still open/);
  fake.db.issues.get(parts[1].key).fields.status = { name: 'Done', statusCategory: { key: 'done' } };
  assert.deepEqual(await partsValidator({ issue: { key: hero.cyber } }), { result: true });
  // a deleted sub-task no longer holds it up
  assert.deepEqual(await partsValidator({ issue: {} }), { result: true });
});


test('"not the same" on the match the arrival trigger named takes its label off the queue', async () => {
  const { matchOnArrival } = await import('../src/arrival.js');
  const key = hero.consultants;
  const issue = fake.db.issues.get(key);
  const doc = issue.properties['aa.request'];
  delete doc.arrival;
  await matchOnArrival(key, { retryMs: 0 });
  const named = issue.properties['aa.request'].arrival?.matched;
  assert.ok(named && issue.fields.labels?.some((l) => /answered/.test(l)));
  await judgeMatch(key, named, false, 'acc-officer');
  assert.ok(!issue.fields.labels?.some((l) => l === 'answered-before' || l === 'partly-answered'));
  await judgeMatch(key, named, null, 'acc-officer');
});

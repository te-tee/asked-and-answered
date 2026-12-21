import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { newPartsOf, partsLine, withNewParts, routePart, internalDue, GAP, PART_LABEL } from '../src/engine/parts.js';
import { workingDayTest } from '../src/engine/holidays.js';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { askedBefore, desk } from '../src/desk.js';
import { draftFrom, sendAnswer } from '../src/answer.js';
import { askTeams, partsStatus } from '../src/parts.js';
import { __setLlmForTests, aiStatus } from '../src/ai.js';
import { getRequest } from '../src/service.js';
import { matchOnArrival } from '../src/arrival.js';
import { historyOf } from '../src/engine/history.js';

const check = (covered, asks = ['Cyber attacks each year, 2021 to 2024', 'Cyber attacks in 2025', 'Whether any ransom was paid', 'What recovery cost']) => ({
  available: true,
  verdict: covered.length === asks.length ? 'same' : 'partial',
  asks: asks.map((text, i) => ({ text, covered: covered.includes(i) })),
});

test('the new parts are the ones the earlier answer leaves out, and only when it answers some of them', () => {
  assert.deepEqual(newPartsOf(check([0, 2])), ['Cyber attacks in 2025', 'What recovery cost']);
  assert.deepEqual(newPartsOf(check([0, 1, 2, 3])), []);
  assert.deepEqual(newPartsOf(check([])), [], 'nothing covered means the match is wrong, not that every part is new');
  assert.deepEqual(newPartsOf({ ...check([0]), verdict: 'different' }), []);
  assert.deepEqual(newPartsOf(null), []);
  assert.deepEqual(newPartsOf({ available: false }), []);
});

test('the parts line says how many were answered before and how many are new', () => {
  assert.equal(partsLine(check([0, 2])), '2 of 4 parts answered before · 2 new');
  assert.equal(partsLine(check([0, 1, 2, 3])), 'All 4 parts answered before');
  assert.equal(partsLine(check([0], ['One thing'])), null);
  assert.equal(partsLine(check([])), null);
});

test('the letter keeps the earlier answer and leaves a gap for each new part, before the review rights', () => {
  const rights = 'You can ask us for an internal review of this response.';
  const draft = { body: `Dear Sam,\n\nThe information we released then is below.\n\nFor 2025: ${GAP}.\n\n${rights}\n\nYours sincerely,\nRecords`, release: { outcome: 'released' } };
  const out = withNewParts(draft, ['Cyber attacks in 2025', 'What recovery cost'], rights);
  assert.equal(out.body.split(GAP).length - 1, 2, 'one gap per new part; the years gap is replaced, not repeated');
  assert.match(out.body, /also asks for information we have not released before:\n• Cyber attacks in 2025: \[add/);
  assert.ok(out.body.indexOf('What recovery cost') < out.body.indexOf(rights));
  assert.equal(out.needsEdit, true);
  assert.deepEqual(out.newParts, ['Cyber attacks in 2025', 'What recovery cost']);
  assert.equal(withNewParts(draft, [], rights), draft);
  const pointer = withNewParts({ body: `x\n\n${rights}`, release: { outcome: 'already-published' } }, ['More'], rights);
  assert.equal(pointer.release.outcome, 'part-released', 'a pointer plus new information is a part release');
});

test('a part goes to the team whose words it shares, or to nobody', () => {
  const teams = [
    { id: '1', name: 'IT and digital', description: 'Cyber security, computers, software, systems, data, licences.' },
    { id: '2', name: 'Finance', description: 'Costs, spending, budgets, payments, payouts.' },
  ];
  assert.equal(routePart('Cyber attacks in 2025', teams).name, 'IT and digital');
  assert.equal(routePart('What recovery cost', teams).name, 'Finance');
  assert.equal(routePart('Names of the councillors on the committee', teams), null);
  assert.equal(routePart('Cyber attacks', []), null);
});

test('a team\'s date is five working days before the legal one, never in the past or after it', () => {
  const isWorking = workingDayTest('uk-any');
  assert.equal(internalDue({ legalDue: '2027-01-15', today: '2026-12-16', isWorking }), '2027-01-08');
  // over Christmas the bank holidays don't count
  assert.equal(internalDue({ legalDue: '2027-01-04', today: '2026-12-16', isWorking }), '2026-12-23');
  // too close to the deadline: the next working day
  assert.equal(internalDue({ legalDue: '2026-12-18', today: '2026-12-16', isWorking }), '2026-12-17');
  assert.equal(internalDue({ legalDue: '2026-12-17', today: '2026-12-16', isWorking }), '2026-12-17');
  // overdue: today
  assert.equal(internalDue({ legalDue: '2026-12-10', today: '2026-12-16', isWorking }), '2026-12-16');
  // clock paused: ten working days (FOIA counts a bank holiday anywhere in the UK, so Scotland's 4 Jan too)
  assert.equal(internalDue({ legalDue: null, today: '2026-12-16', isWorking }), '2027-01-05');
});

// On the demo site, with the AI saying the cyber round-robin is answered in 2 of its 4 parts.
let fake;
let hero;
const CYBER = '{"asks":["Cyber attacks each year, 2021 to 2024","Cyber attacks in 2025","Whether any ransom was paid","What recovery cost"],"covered":[0,2],"verdict":"partial","reason":"2025 and recovery costs are new."}';
const llm = (text) => ({
  list: async () => ({ models: [{ model: 'claude-sonnet-test', status: 'active', class: 'sonnet' }] }),
  chat: async () => ({ choices: [{ message: { role: 'assistant', content: [{ type: 'text', text }] } }] }),
});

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
  __setLlmForTests(llm(CYBER));
  await aiStatus({ fresh: true });
});
after(() => {
  __setLlmForTests(null);
  fake.restore();
  __pinTodayForTests(null);
});

test('the demo project has teams to send parts to', () => {
  assert.deepEqual(fake.db.components.map((c) => c.name), ['IT and digital', 'Finance', 'Highways and parking', 'Housing']);
});

test('the draft answers the old parts, leaves a gap for each new one, and can\'t be sent until they are filled', async () => {
  const src = (await askedBefore(hero.cyber)).matches[0].key;
  const { draft, parts } = await draftFrom(hero.cyber, src, { check: 'run' });
  assert.equal(parts.line, '2 of 4 parts answered before · 2 new');
  assert.deepEqual(parts.new, ['Cyber attacks in 2025', 'What recovery cost']);
  assert.equal(draft.body.split(GAP).length - 1, 2);
  await assert.rejects(sendAnswer(hero.cyber, { body: draft.body, release: draft.release }), /Fill in the parts/);
  // a batch uses the stored check and never waits on the model
  const cached = await draftFrom(hero.cyber, src);
  assert.equal(cached.draft.body, draft.body);
});

test('"Ask the teams" makes a sub-task for each new part, for the right team, due before the legal date', async () => {
  const src = (await askedBefore(hero.cyber)).matches[0].key;
  const { clock } = await getRequest(hero.cyber);
  const out = await askTeams(hero.cyber, src, 'acc-officer');
  assert.equal(out.parts.length, 2);
  assert.equal(out.open, 2);
  const [it, fin] = out.parts;
  assert.equal(it.team, 'IT and digital');
  assert.equal(fin.team, 'Finance');
  assert.ok(it.due < clock.dueDate, `${it.due} before ${clock.dueDate}`);
  const sub = fake.db.issues.get(it.key);
  assert.equal(sub.fields.parent.key, hero.cyber);
  assert.equal(sub.fields.issuetype.subtask, true);
  assert.equal(sub.fields.duedate, it.due);
  assert.deepEqual(sub.fields.labels, [PART_LABEL]);
  assert.equal(sub.fields.components[0].name, 'IT and digital');
  const text = JSON.stringify(sub.fields.description);
  assert.match(text, /Cyber attacks in 2025/);
  assert.equal(sub.fields.summary, `Team part of ${hero.cyber}: Cyber attacks in 2025`, 'named as a part of its request, not as a request of its own');
  assert.match(text, new RegExp(`This is part of ${hero.cyber}, not a new request`));
  assert.doesNotMatch(text, new RegExp((await getRequest(hero.cyber)).issue.doc.requester?.name ?? 'nobody-named'), 'the requester is not named to the teams');
  // asking again sends nothing twice
  const again = await askTeams(hero.cyber, src, 'acc-officer');
  assert.equal(again.parts.length, 2);
  // the history says so
  const h = historyOf((await getRequest(hero.cyber)).issue.doc).map((x) => x.what);
  assert.ok(h.includes('2 new parts sent to IT and digital and Finance'), h.join(' | '));
});

test('parts are not requests: not on the desk, not matched on arrival, and their dates are left alone', async () => {
  const { parts } = await partsStatus(hero.cyber);
  const d = await desk();
  const keys = new Set(d.open.map((o) => o.key));
  for (const p of parts) assert.ok(!keys.has(p.key), `${p.key} is not a request on the desk`);
  const r = await matchOnArrival(parts[0].key);
  assert.match(r.skipped, /part sent to a team/);
});

test('a finished part shows as done', async () => {
  const { parts } = await partsStatus(hero.cyber);
  const sub = fake.db.issues.get(parts[0].key);
  sub.fields.status = { name: 'Done', statusCategory: { key: 'done' } };
  const out = await partsStatus(hero.cyber);
  assert.equal(out.open, 1);
  assert.equal(out.parts[0].done, true);
});

test('with no teams set up the parts still go, unassigned; with no sub-task type the officer is told plainly', async () => {
  const src = (await askedBefore(hero.consultants)).matches[0].key;
  fake.db.components.length = 0;
  __setLlmForTests(llm('{"asks":["Consultancy contracts signed in 2025","Names of the councillors on the committee"],"covered":[0],"verdict":"partial","reason":"x"}'));
  fake.db.subtaskType = false;
  await assert.rejects(askTeams(hero.consultants, src, 'acc-officer'), /no sub-task type/);
  fake.db.subtaskType = true;
  fake.db.rejectSubtaskFields = true; // a site whose sub-task screen has no due date
  const out = await askTeams(hero.consultants, src, 'acc-officer');
  fake.db.rejectSubtaskFields = false;
  assert.equal(out.parts.length, 1);
  assert.equal(out.parts[0].team, null);
  assert.ok(fake.db.issues.get(out.parts[0].key), 'created without the fields the screen refused');
});

test('with no AI check there are no parts to send, and the officer is told why', async () => {
  __setLlmForTests({ list: async () => { throw new Error('off'); }, chat: async () => { throw new Error('off'); } });
  await aiStatus({ fresh: true });
  const src = (await askedBefore(hero.potholes)).matches[0].key;
  await assert.rejects(askTeams(hero.potholes, src, 'acc-officer'), /AI check is not available/);
});

test('a typed request splits into the questions about different things, keeping short follow-ups together', async () => {
  const { splitAsks } = await import('../src/engine/parts.js');
  assert.deepEqual(splitAsks('Pothole compensation claims in 2025, how many were paid and the total paid out'), ['Pothole compensation claims in 2025, how many were paid and the total paid out']);
  assert.deepEqual(splitAsks('Parking fines in 2025 by street. Also, how much did the council spend on external consultants in 2025/26?'), ['Parking fines in 2025 by street', 'how much did the council spend on external consultants in 2025/26']);
  assert.deepEqual(splitAsks('1. Number of Copilot licences held by the council 2. The council policy on generative AI tools'), ['Number of Copilot licences held by the council', 'The council policy on generative AI tools']);
  assert.deepEqual(splitAsks('How many cyber attacks did the council suffer in 2025? Was any ransom paid?'), ['How many cyber attacks did the council suffer in 2025, Was any ransom paid']);
  assert.deepEqual(splitAsks(''), []);
});

test('a new question that is already overdue goes to its team due today, and the sub-task says the legal date has passed', async () => {
  const key = [...fake.db.issues.values()].find((i) => i.fields.summary === 'Air quality monitoring results 2025').key;
  const { clock } = await getRequest(key);
  assert.equal(clock.state, 'overdue');
  const out = await askTeams(key, null, 'acc-officer');
  const [part] = out.parts;
  assert.equal(part.whole, true);
  assert.equal(part.due, '2026-12-16', 'due today: the pinned date');
  const sub = fake.db.issues.get(part.key);
  assert.equal(sub.fields.summary, `Team part of ${key} (the whole request): Air quality monitoring results 2025`);
  assert.match(JSON.stringify(sub.fields.description), new RegExp(`The legal deadline for the whole request was [^.]+ and has passed, so please reply here with the information by`));
});

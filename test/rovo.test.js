import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { __setLlmForTests } from '../src/ai.js';
import {
  findAskedBeforeTool,
  searchAnswersTool,
  deskSummaryTool,
  requestClockTool,
  draftResponseTool,
  saveDraftNoteTool,
  recordClockEventTool,
  deadlineForecastTool,
  readyDraftsTool,
  saveReadyDraftsTool,
  privacyCheckTool,
  checkConsistencyTool,
} from '../src/rovo.js';

// The Records Officer's tools against the seeded Wrenmouth demo, the same world the video shows.
let fake;
let hero;
const ctx = { principal: { accountId: 'acc-officer' } };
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
  assert.equal(st.state.error, null);
  hero = st.state.hero;
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

const noRequester = (out) => {
  const text = JSON.stringify(out);
  for (const i of fake.db.issues.values()) {
    const name = i.properties['aa.request']?.requester?.name;
    if (name) assert.ok(!text.includes(name), `requester name "${name}" leaked into a tool result`);
  }
};

test('find-asked-before names the earlier answer, says why, and keeps requesters out', async () => {
  const out = await findAskedBeforeTool({ issueKey: hero.consultants }, ctx);
  assert.equal(out.error, undefined, out.error);
  const [m] = out.matches;
  assert.ok(['same', 'partial'].includes(m.kind));
  assert.match(m.why, /shares/);
  assert.ok(m.answer.summary);
  assert.match(out.note, /suggestions/);
  noRequester(out);
});

test('personal details in an earlier answer stay in Jira: tool output (MCP clients too) has them removed', async () => {
  // the demo's consultancy answer names a contract manager with a mobile number and an email
  const found = await findAskedBeforeTool({ issueKey: hero.consultants }, ctx);
  const draft = await draftResponseTool({ issueKey: hero.consultants }, ctx);
  for (const text of [JSON.stringify(found), draft.letter]) {
    assert.doesNotMatch(text, /07700 900461|priya\.shah@/, 'no staff phone or email leaves through a tool');
  }
  assert.match(found.matches[0].answer.summary, /\[phone number removed\].*\[email address removed\]/);
  assert.match(found.matches[0].answer.summary, /14 consultancy contracts/, 'the rest of the answer is kept');
});

test('the issue key can come from the Rovo context instead of the input', async () => {
  const out = await findAskedBeforeTool({ context: { jira: { issueKey: hero.parking } } }, ctx);
  assert.equal(out.issueKey, hero.parking);
  assert.ok(out.matches.length > 0);
  assert.equal((await findAskedBeforeTool({}, ctx)).error, 'Which request? Pass issueKey, for example FOI-42.');
  assert.match((await findAskedBeforeTool({ issueKey: 'not a key' }, ctx)).error, /key/i);
});

test('search-answers finds answered requests from a few words', async () => {
  const out = await searchAnswersTool({ query: 'parking fines' }, ctx);
  assert.ok(out.matches.length > 0, JSON.stringify(out));
  assert.ok(out.matches.slice(0, 2).some((m) => /[Pp]arking/.test(m.title)));
  assert.equal(out.matches[0].match, 'Strong match');
  assert.ok(out.matches.every((m) => m.answer), 'only answered requests come back');
  noRequester(out);
  assert.match((await searchAnswersTool({ query: 'x' }, ctx)).error, /few words/);
});

test("desk-summary answers \"what's due this week, and what's been asked before?\"", async () => {
  const out = await deskSummaryTool({}, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.equal(out.today, '2026-12-16');
  assert.ok(out.counts.open > 0 && out.due.length > 0);
  for (const d of out.due) assert.ok(['overdue', 'due-today', 'running'].includes(d.state) && d.deadline);
  // a round-robin appears once, as its lead
  const rrLeads = out.roundRobins.map((g) => g.lead);
  assert.ok(rrLeads.length >= 1 && out.roundRobins[0].size >= 10);
  const rrInDue = out.due.filter((d) => d.roundRobin);
  assert.ok(rrInDue.every((d) => rrLeads.includes(d.key)));
  assert.ok(out.due.some((d) => d.askedBefore), 'something due this week was asked before');
  assert.ok(out.askedBefore.some((a) => a.key === hero.consultants), 'the hero request is in the asked-before list');
  assert.ok(out.askedBefore.every((a) => a.answeredBefore && a.deadline));
  assert.ok(out.publishNext.some((p) => /Pothole/.test(p.title)));
  assert.ok(Array.isArray(out.likelySoon), 'subjects that come back each year are listed');
  assert.match(out.note, /not legal advice/);
  noRequester(out);
  const wide = await deskSummaryTool({ days: 60 }, ctx);
  assert.ok(wide.counts.dueInWindow >= out.counts.dueInWindow);
});

test('request-clock explains the date with the law behind each step', async () => {
  const out = await requestClockTool({ issueKey: hero.consultants }, ctx);
  assert.ok(out.dueDate && out.deadline && out.law);
  assert.ok(out.why.length > 0 && out.why.some((l) => l.cite));
  assert.ok(out.extensionsAvailable.length >= 0);
  assert.match(out.note, /not legal advice/);
});

test('draft-response drafts from the best earlier answer and sends nothing', async () => {
  const before = fake.db.issues.get(hero.potholes).comments.length;
  const out = await draftResponseTool({ issueKey: hero.potholes }, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.ok(out.letter.length > 100);
  assert.ok(out.from.key);
  assert.match(out.note, /Nothing has been sent/);
  assert.equal(fake.db.issues.get(hero.potholes).comments.length, before);
  assert.equal(prop(hero.potholes).release ?? null, null);
  assert.match(out.letter, /Dear \[requester name\]/);
  noRequester(out);
});

test('save-draft-note adds an internal note, never a reply', async () => {
  const d = await draftResponseTool({ issueKey: hero.potholes }, ctx);
  const out = await saveDraftNoteTool({ issueKey: hero.potholes, letter: d.letter, sourceKey: d.from.key }, ctx);
  assert.equal(out.visibleToRequester, false);
  const last = fake.db.issues.get(hero.potholes).comments.at(-1);
  assert.equal(last.public, false);
  assert.equal(prop(hero.potholes).release ?? null, null, 'a note does not answer the request');
  assert.equal(prop(hero.potholes).log.at(-1).by, 'acc-officer');
  assert.match((await saveDraftNoteTool({ issueKey: hero.potholes, letter: '' }, ctx)).error, /letter/);
});

test('record-clock-event pauses the clock for clarification, and never records an answer', async () => {
  const out = await recordClockEventTool({ issueKey: hero.parking, type: 'clarification-requested', date: '2026-12-15' }, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.equal(out.recorded.type, 'clarification-requested');
  assert.ok(prop(hero.parking).events.some((e) => e.type === 'clarification-requested' && e.by === 'acc-officer'));
  assert.match((await recordClockEventTool({ issueKey: hero.parking, type: 'answered', date: '2026-12-15' }, ctx)).error, /from the panel/);
  assert.match((await recordClockEventTool({ issueKey: hero.parking, type: 'fee-notice', date: '2027-01-02' }, ctx)).error, /future/);
});

test('an MCP client before consent: asApp only after Jira confirms the caller can see the request', async () => {
  fake.db.userNeedsAuth = true;
  try {
    const ok = await requestClockTool({ issueKey: hero.consultants }, ctx);
    assert.equal(ok.error, undefined, ok.error);
    assert.ok(ok.dueDate);
    fake.db.browseFor = (accountId) => accountId !== 'acc-officer';
    assert.match((await requestClockTool({ issueKey: hero.consultants }, ctx)).error, /permission/);
    assert.match((await requestClockTool({ issueKey: hero.consultants }, {})).error, /who is asking/);
    // desk-wide reads have no per-issue check, so they don't fall back
    assert.match((await deskSummaryTool({}, ctx)).error, /NEEDS_AUTHENTICATION/);
  } finally {
    fake.db.userNeedsAuth = false;
    fake.db.browseFor = null;
  }
});

test('deadline-forecast gives the rate with its band and the requests that decide it', async () => {
  const out = await deadlineForecastTool({}, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.equal(out.lastTwelveMonths.band, 'Adequate');
  assert.match(out.lastTwelveMonths.rate, /^9\d(\.\d)?%$/);
  assert.equal(out.thisWeek.atRisk.length, 2);
  assert.equal(out.thisWeek.ifAtRiskGoLate.band, 'Unsatisfactory');
  assert.equal(out.roundRobin.requests, 12);
  assert.match(out.bands.url, /^https:\/\/ico\.org\.uk\//);
  noRequester(out);
});

test('ready-drafts drafts every request an earlier answer covers, the round-robin once, and saves nothing', async () => {
  const before = fake.db.issues.get(hero.parking).comments?.length ?? 0;
  const out = await readyDraftsTool({ limit: 10 }, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.ok(out.drafts.length >= 5);
  const keys = out.drafts.map((d) => d.issueKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(out.drafts.filter((d) => d.roundRobin).length, 1, 'a round-robin appears once');
  assert.ok(out.drafts.every((d) => d.letter.length > 50 && d.from.key));
  assert.equal(fake.db.issues.get(hero.parking).comments?.length ?? 0, before);
  noRequester(out);
});

test('save-ready-drafts adds internal notes only on keys an earlier answer covers, once each', async () => {
  const ready = (await readyDraftsTool({ limit: 3 }, ctx)).drafts.map((d) => d.issueKey);
  const fresh = ready.filter((k) => !(prop(k).log ?? []).some((l) => l.what === 'draft-note'));
  const out = await saveReadyDraftsTool({ issueKeys: `${ready.join(', ')}, FOI-66` }, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.deepEqual(out.saved.map((x) => x.issueKey).sort(), [...fresh].sort());
  assert.ok(fresh.length >= 1);
  assert.ok(out.skipped.some((x) => x.issueKey === 'FOI-66'));
  assert.equal(out.visibleToRequester, false);
  for (const k of ready) assert.ok(prop(k).log.some((l) => l.what === 'draft-note'));
  const again = await saveReadyDraftsTool({ issueKeys: ready.join(',') }, ctx);
  assert.equal(again.saved.length, 0);
  assert.ok(again.skipped.every((x) => /already/.test(x.why)));
  assert.match((await saveReadyDraftsTool({ issueKeys: '' }, ctx)).error, /issueKeys/);
});

test('privacy-check finds a staff phone number and email, and offers the text without them', async () => {
  const text = 'Dear [requester name], the register is attached. Queries to Priya Shah on 07700 900461 or priya.shah@wrenmouth.gov.uk.';
  const out = await privacyCheckTool({ text }, ctx);
  assert.equal(out.error, undefined, out.error);
  const kinds = out.findings.map((f) => f.kind);
  assert.ok(kinds.includes('phone number') && kinds.includes('email address'), kinds.join());
  assert.ok(!out.withTheseRemoved.includes('07700'));
  assert.match(out.withTheseRemoved, /\[phone number removed\]/);
  assert.match(out.note, /not a guarantee/);
});


test('privacy-check doesn\'t call a text clean when names couldn\'t be checked', async () => {
  const out = await privacyCheckTool({ text: 'Dear [requester name], the register is attached. Thank you for asking.' }, ctx);
  assert.equal(out.found, 0);
  if (out.aiCheck !== 'ran') {
    assert.doesNotMatch(out.summary, /^No personal details found/);
    assert.match(out.summary, /Names were not checked/);
  }
});

test('check-consistency flags a cost refusal of figures released before, and changes nothing', async () => {
  const before = JSON.stringify(prop(hero.potholes) ?? null);
  const out = await checkConsistencyTool({ issueKey: hero.potholes, outcome: 'refused', exemptions: 'FOIA s.12 Cost of compliance exceeds the appropriate limit' }, ctx);
  assert.equal(out.consistent, false);
  assert.equal(out.severity, 'hard to defend');
  assert.match(out.finding, /released this on .*cost refusal now is hard to defend/);
  assert.ok(out.comparedWith.length >= 1);
  assert.equal(JSON.stringify(prop(hero.potholes) ?? null), before);
  const ok = await checkConsistencyTool({ issueKey: hero.potholes, outcome: 'released' }, ctx);
  assert.equal(ok.consistent, true);
  const bad = await checkConsistencyTool({ issueKey: hero.potholes, outcome: 'maybe' }, ctx);
  assert.match(bad.error, /outcome must be one of/);
});

test('check-consistency with no outcome lists answers already sent that disagree', async () => {
  const out = await checkConsistencyTool({}, ctx);
  assert.equal(out.disagreeing, 1);
  assert.match(out.answers[0].title, /Interpreter costs 2024/);
  assert.match(out.answers[0].finding, /released this on/);
  assert.equal(out.answers[0].requester, undefined);
});

// Seen on a production site: a reused letter kept a staff member's name, because patterns can't find names. With AI on,
// the same check the officer runs before sending now runs on what the tools return.
const aiNames = (...names) => ({
  list: async () => ({ models: [{ model: 'claude-sonnet-test', status: 'active', class: 'sonnet' }] }),
  chat: async () => ({ choices: [{ message: { content: [{ type: 'text', text: JSON.stringify({ items: names.map((n) => ({ text: n, kind: 'name', why: 'member of staff' })) }) }] } }] }),
});

test('a staff name in an earlier answer stays in Jira: draft-response and the search tools take it out when AI is on', async () => {
  __setLlmForTests(aiNames('Priya Shah'));
  try {
    const d = await draftResponseTool({ issueKey: hero.consultants }, ctx);
    assert.equal(d.error, undefined, d.error);
    assert.doesNotMatch(d.letter, /Priya Shah|07700 900461|priya\.shah@/);
    assert.match(d.letter, /\[name removed\]/);
    assert.match(d.letter, /Dear \[requester name\]/, 'the requester placeholder is kept');
    assert.equal(d.personalDetailsRemoved, '1 name, 1 phone number and 1 email address');
    assert.equal(d.privacyCheck, 'patterns and AI');
    assert.ok(d.checkBeforeSending.some((l) => /panel still has them/.test(l)), 'says the panel copy still has them');
    assert.ok(!d.checkBeforeSending.some((l) => /Names were not checked/.test(l)));
    const found = await findAskedBeforeTool({ issueKey: hero.consultants }, ctx);
    assert.doesNotMatch(JSON.stringify(found), /Priya Shah/);
    const searched = await searchAnswersTool({ query: 'consultancy contracts' }, ctx);
    assert.doesNotMatch(JSON.stringify(searched), /Priya Shah/);
    const ready = await readyDraftsTool({ limit: 10 }, ctx);
    assert.doesNotMatch(JSON.stringify(ready), /Priya Shah/);
    assert.ok(ready.drafts.every((x) => x.privacyCheck === 'patterns and AI'));
    noRequester(d);
  } finally {
    __setLlmForTests(null);
  }
});

test('with AI off, a draft says names were not checked instead of passing as clean', async () => {
  __setLlmForTests({ list: async () => { throw new Error('off'); } });
  try {
    const d = await draftResponseTool({ issueKey: hero.consultants }, ctx);
    assert.equal(d.privacyCheck, 'patterns only: names were not checked');
    assert.equal(d.personalDetailsRemoved, '1 phone number and 1 email address');
    assert.ok(d.checkBeforeSending.some((l) => /Names were not checked/.test(l)));
  } finally {
    __setLlmForTests(null);
  }
});

test('draft-response on a request that is already answered says so and drafts nothing', async () => {
  const src = (await findAskedBeforeTool({ issueKey: hero.consultants }, ctx)).matches[0].key;
  const out = await draftResponseTool({ issueKey: src }, ctx);
  assert.equal(out.error, undefined, out.error);
  assert.equal(out.alreadyAnswered, true);
  assert.equal(out.draft, null);
  assert.equal(out.letter, undefined);
  assert.equal(out.answeredAt, prop(src).release.answeredAt);
  assert.match(out.note, new RegExp(`^${src} was already answered on ${out.answeredAt}, so nothing was drafted`));
  if (prop(src).published?.url) assert.match(out.note, /disclosure log: https:/);
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import {
  findAskedBeforeTool,
  searchAnswersTool,
  deskSummaryTool,
  requestClockTool,
  draftResponseTool,
  saveDraftNoteTool,
  recordClockEventTool,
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

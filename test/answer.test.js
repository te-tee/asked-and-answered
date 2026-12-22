import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { getConfig, setConfig } from '../src/store.js';
import { desk, askedBefore } from '../src/desk.js';
import { draftFrom, sendAnswer, answerMember } from '../src/answer.js';
import { publishPreview, publishAnswer } from '../src/publish.js';
import { portalSuggest, portalTrack, portalStats, portalStatus } from '../src/portal.js';
import { runAsApp, runAsUser } from '../src/data/http.js';
import { readReleaseLog } from '../src/releaseLog.js';
import { verifyReceipt, verifyEntry, shownText } from '../src/engine/receipt.js';

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// One demo world for the whole file: the tests run in order and build on each other, like the demo does.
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
  assert.equal(st.state.error, null);
  hero = st.state.hero;
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

test('the demo starts with six answers on the disclosure log', async () => {
  const cfg = await getConfig();
  assert.equal(cfg.spaceKey, 'WRENFOI');
  assert.equal(fake.db.pages.size, 6);
  const page = [...fake.db.pages.values()].find((p) => p.title.includes('Parking fines issued in 2025'));
  assert.ok(page.labels.includes('disclosure-log') && page.labels.includes('year-2025'));
  // what was released is on the page; who asked is not
  assert.match(page.body, /What we released/);
  const requester = fake.db.issues.get(page.title.split(':')[0]).properties['aa.request'].requester;
  assert.ok(requester?.name && !page.body.includes(requester.name));
  const d = await desk();
  assert.deepEqual(d.publishCandidates.map((c) => c.sourceTitle), ['Pothole compensation claims paid in 2025']);
});

test('a request asked before gets a draft built from the earlier answer', async () => {
  const a = await askedBefore(hero.consultants);
  const src = a.matches[0];
  assert.equal(src.kind, 'same');
  const { draft, match } = await draftFrom(hero.consultants, src.key);
  assert.equal(draft.kind, 'reuse');
  assert.match(draft.body, new RegExp(`our reference ${src.key}`));
  assert.match(match.why, /similarity/);
  assert.equal(draft.release.outcome, 'part-released');
});

test('an already-published answer drafts a pointer to the disclosure log only when the log is public', async () => {
  const a = await askedBefore(hero.parking);
  const closed = (await draftFrom(hero.parking, a.matches[0].key)).draft;
  assert.equal(closed.kind, 'reuse', 'by default the log is not public, so the information is sent');
  assert.doesNotMatch(closed.body, /FOIA s\.21/);
  assert.match(closed.notes.join(' '), /doesn't say the log is public/);
  await setConfig({ logPublic: true });
  try {
    const { draft } = await draftFrom(hero.parking, a.matches[0].key);
    assert.equal(draft.kind, 'already-published');
    assert.match(draft.body, /FOIA s\.21/);
    assert.match(draft.body, /https:\/\/example\.atlassian\.net\/wiki\//);
  } finally {
    await setConfig({ logPublic: false });
  }
});

test('sending the answer replies on the portal, records it and closes the request', async () => {
  const a = await askedBefore(hero.consultants);
  const { draft } = await draftFrom(hero.consultants, a.matches[0].key);
  const out = await sendAnswer(hero.consultants, { sourceKey: a.matches[0].key, body: draft.body, release: draft.release, mode: 'reply', privacy: { found: 3, removed: 7 } }, 'acc-officer');
  assert.equal(out.posted, 'portal');
  assert.equal(out.resolved, true);
  assert.equal(out.clock.state, 'answered');
  const issue = fake.db.issues.get(hero.consultants);
  assert.equal(issue.comments.at(-1).public, true);
  assert.equal(issue.fields.status.statusCategory.key, 'done');
  const doc = prop(hero.consultants);
  assert.equal(doc.answeredFrom.key, a.matches[0].key);
  assert.equal(doc.answeredFrom.kind, 'same');
  assert.equal(doc.release.answeredAt, '2026-12-16');
  assert.equal(doc.log.at(-1).what, 'answered');
  assert.deepEqual(doc.log.at(-1).privacy, { found: 3, removed: 3 }, 'counts only, and never more removed than found');
  assert.equal(doc.note, prop(a.matches[0].key).note, 'demo marks survive a write');
  await assert.rejects(sendAnswer(hero.consultants, { body: draft.body, release: draft.release }), /already answered/);
});

test('the reply carries the fingerprint of what was released, and publishing shows the same one, checkable by anyone', async () => {
  const doc = prop(hero.consultants);
  assert.ok(doc.receipt?.root && doc.receipt.when === 'sent');
  assert.equal(doc.receipt.leaves.map((l) => l.text).join(''), doc.release.summary);
  const reply = JSON.stringify(fake.db.issues.get(hero.consultants).comments.at(-1).body);
  assert.ok(reply.includes(doc.receipt.root) && reply.includes(`release log entry ${doc.receipt.log.n}`), 'the requester holds the fingerprint');
  const log = await readReleaseLog();
  assert.ok(log.ok);
  assert.deepEqual(log.entries.find((e) => e.n === doc.receipt.log.n), { n: doc.receipt.log.n, key: hero.consultants, root: doc.receipt.root, at: '2026-12-16', prev: doc.receipt.log.prev, head: doc.receipt.log.head });

  const pre = await publishPreview(hero.consultants);
  assert.equal(pre.receipt.root, doc.receipt.root);
  assert.ok(pre.preview.some((l) => l.startsWith('Proof of release: fingerprint') && l.includes(`release log entry ${doc.receipt.log.n}, logged when the answer was sent`)));
  const out = await publishAnswer(hero.consultants, 'acc-officer');
  assert.equal(out.published.receipt.root, doc.receipt.root);
  const page = fake.db.pages.get(out.published.pageId);
  const shown = JSON.parse(page.body.match(/<!\[CDATA\[(.*?)\]\]>/s)[1]);
  const v = verifyReceipt(shown, { root: doc.receipt.root });
  assert.ok(v.ok, 'the page rebuilds the fingerprint the requester was sent');
  assert.ok(verifyEntry(shown).ok, 'and its log entry covers it');
  assert.ok(page.body.includes(`<p>${escHtml(shownText(shown))}</p>`), 'the words on the page are the words the receipt rebuilds');
  assert.deepEqual(prop(hero.consultants).published.receipt.page, shown, 'the panel shows the officer the receipt the page carries');
});

test('an internal note records nothing as answered', async () => {
  const a = await askedBefore(hero.potholes);
  const { draft } = await draftFrom(hero.potholes, a.matches[0].key);
  const out = await sendAnswer(hero.potholes, { sourceKey: a.matches[0].key, body: draft.body, mode: 'note' });
  assert.equal(out.resolved, false);
  assert.equal(fake.db.issues.get(hero.potholes).comments.at(-1).public, false);
  assert.equal(prop(hero.potholes).release, null);
});

test('a draft with new years left to fill in cannot be sent', async () => {
  const a = await askedBefore(hero.cyber);
  const { draft } = await draftFrom(hero.cyber, a.matches[0].key);
  assert.equal(draft.needsEdit, true);
  await assert.rejects(sendAnswer(hero.cyber, { body: draft.body, release: draft.release }), /Fill in the parts/);
});

test('a round-robin is answered once, then the same letter goes to the other eleven', async () => {
  const a = await askedBefore(hero.cyber);
  assert.equal(a.roundRobin.size, 12);
  const { draft } = await draftFrom(hero.cyber, a.matches[0].key);
  const body = draft.body.replace('[add the new information here before sending]', 'two incidents, both phishing, neither caused data loss.');
  const out = await sendAnswer(hero.cyber, { sourceKey: a.matches[0].key, body, release: draft.release, group: true }, 'acc-officer');
  assert.equal(out.group.members.length, 11);
  for (const m of out.group.members) {
    const r = await answerMember(hero.cyber, m, 'acc-officer');
    assert.equal(r.resolved, true);
  }
  const one = fake.db.issues.get(out.group.members[3]);
  assert.match(one.comments.at(-1).body, /from several people/);
  assert.match(one.comments.at(-1).body, /two incidents, both phishing/);
  assert.equal(prop(out.group.members[3]).group.lead, hero.cyber);
  // sending twice is harmless; a request outside the group is refused
  assert.equal((await answerMember(hero.cyber, out.group.members[0])).skipped, 'already answered');
  await assert.rejects(answerMember(hero.cyber, hero.parking), /isn't in the round-robin/);
  // its own round-robin no longer shows as "asked before" on any of its requests
  const after = await askedBefore(out.group.members[5]);
  assert.ok(after.matches.every((x) => x.key !== hero.cyber && !out.group.members.includes(x.key)));
  const d = await desk();
  assert.equal(d.roundRobins.length, 0);
  assert.equal(d.stats.inRoundRobin, 0);
});

test('the third ask is published to the disclosure log, and later requests point to it', async () => {
  const d = await desk();
  const cand = d.publishCandidates[0];
  const pre = await publishPreview(cand.source);
  assert.equal(pre.spaceKey, 'WRENFOI');
  assert.match(pre.preview.join('\n'), /asked 3 times/);
  const out = await publishAnswer(cand.source, 'acc-officer');
  assert.match(out.published.url, /^https:\/\//);
  assert.equal(prop(cand.source).pub, 1);
  assert.equal((await publishAnswer(cand.source)).already, true);
  const after = await desk();
  assert.equal(after.publishCandidates.length, 0);
  const a = await askedBefore(hero.potholes);
  assert.equal(a.asked.published.pageId, out.published.pageId);
  await setConfig({ logPublic: true });
  const { draft } = await draftFrom(hero.potholes, cand.source);
  await setConfig({ logPublic: false });
  assert.equal(draft.kind, 'already-published');
});

test('refusals are not published', async () => {
  const refused = [...fake.db.issues.values()].find((i) => i.properties['aa.request']?.release?.outcome === 'refused');
  await assert.rejects(publishAnswer(refused.key), /nothing to publish/);
});

test('the portal suggests published answers while someone types, and nothing about who asked', async () => {
  const cfg = await getConfig();
  runAsApp();
  try {
    const off = await portalSuggest({ query: 'pothole claims 2025', typeId: '999' });
    assert.equal(off.enabled, false);
    // the demo's own type is not listed on a new portal, so every form of the records project offers the answers
    assert.equal((await portalSuggest({ query: 'pothole claims 2025', typeId: '999', portalId: Number(cfg.serviceDeskId) })).enabled, true);
    assert.equal((await portalSuggest({ query: 'pothole claims 2025', typeId: '999', portalId: 987654 })).enabled, false);
    const s = await portalSuggest({ query: 'How many pothole compensation claims did you pay in 2025?', typeId: cfg.requestTypeId });
    assert.equal(s.enabled, true);
    assert.match(s.suggestions[0].title, /Pothole/);
    assert.equal(s.suggestions[0].strong, true);
    assert.deepEqual(Object.keys(s.suggestions[0]).sort(), ['answered', 'missing', 'pageId', 'strong', 'summary', 'title', 'url', 'years']);
    assert.equal((await portalSuggest({ query: 'zz', typeId: cfg.requestTypeId })).suggestions.length, 0);
    // before anything is typed: the titles of the published answers asked for most, and nothing else
    const empty = await portalSuggest({ query: '', typeId: cfg.requestTypeId });
    assert.equal(empty.suggestions.length, 0);
    assert.ok(empty.popular.length >= 1 && empty.popular.length <= 3);
    assert.ok(empty.popular.every((t) => typeof t === 'string' && t.length <= 48));
    await portalTrack({ event: 'shown', pageIds: s.suggestions.map((x) => x.pageId) });
    await portalTrack({ event: 'opened', pageIds: [s.suggestions[0].pageId] });
    await portalTrack({ event: 'opened', pageIds: ['../evil'] });
    await portalTrack({ event: 'helped', pageIds: [s.suggestions[0].pageId] });
    assert.equal((await portalTrack({ event: 'sent', pageIds: [s.suggestions[0].pageId] })).ok, false);
    const stats = await portalStats();
    assert.equal(stats.shown, 1);
    assert.equal(stats.opened, 1);
    assert.equal(stats.helped, 1);
    // a year the published answers don't cover is named, so nobody reads 2025's figures as 2027's
    const later = await portalSuggest({ query: 'parking fines 2027', typeId: cfg.requestTypeId });
    assert.ok(later.suggestions.length >= 1);
    assert.ok(later.suggestions.every((x) => x.missing.includes(2027) || x.missing.includes('2027')), JSON.stringify(later.suggestions.map((x) => x.missing)));

    // a request about two things: the one already published is answered there, the other stays in the request
    const two = await portalSuggest({ query: 'How many pothole compensation claims did you pay in 2025? Also, how many temporary accommodation places does the council fund?', typeId: cfg.requestTypeId });
    assert.equal(two.parts.length, 2);
    assert.match(two.parts[0].answer.title, /Pothole/);
    assert.deepEqual(Object.keys(two.parts[0].answer).sort(), ['answered', 'missing', 'pageId', 'title', 'url']);
    assert.equal(two.parts[1].answer, null);
    // one question, or questions nobody published an answer to, get no list
    assert.equal((await portalSuggest({ query: 'How many pothole compensation claims did you pay in 2025?', typeId: cfg.requestTypeId })).parts, undefined);

    const open = await portalStatus({ issueKey: hero.parking });
    assert.match(open.text, /We aim to reply by \d+ \w+ 2027|We aim to reply by \d+ \w+ 2026/);
    const done = await portalStatus({ issueKey: hero.consultants });
    assert.equal(done.state, 'answered');
  } finally {
    runAsUser();
  }
});

test('the desk lists what an earlier answer covers, and counts what was answered today', async () => {
  const d = await desk();
  const ready = d.open.filter((o) => o.best && ['same', 'partial'].includes(o.best.kind) && (!o.roundRobin || o.roundRobin.isLead));
  assert.ok(ready.length >= 1);
  for (const o of ready) {
    assert.ok(o.best.answeredAt, `${o.key} shows when the earlier answer went out`);
    assert.ok(o.best.outcome);
  }
  const partial = ready.find((o) => o.best.kind === 'partial');
  if (partial) assert.match(partial.best.periodNote, /new/);
  assert.equal(typeof d.stats.answeredToday, 'number');
  assert.ok(d.stats.answeredToday >= 1, 'answers sent earlier in this run count as today');
});

test('the context panel lozenge says what matters most on each request', async () => {
  const { contextStatus, contextLozenge } = await import('../src/context.js');
  const r = await contextStatus({ extension: { type: 'jira:issueContext', issue: { key: hero.parking } } });
  assert.equal(r.status.type, 'lozenge');
  assert.ok(['Already published', 'Answered before', 'Answered'].includes(r.status.value.label), r.status.value.label);
  assert.deepEqual(await contextStatus({ extension: { issue: { key: 'not a key' } } }), {});
  assert.deepEqual(contextLozenge({ answered: true }), { label: 'Answered', type: 'success' });
  assert.equal(contextLozenge({ clock: { state: 'overdue' } }).type, 'removed');
  assert.equal(contextLozenge({ clock: { state: 'running', daysLeft: 2 }, asked: { matches: [] } }).label, '2 working days left');
  assert.equal(contextLozenge({ clock: { state: 'running', daysLeft: 9 }, asked: { matches: [{ kind: 'partial', release: {} }] } }).label, 'Partly answered');
});

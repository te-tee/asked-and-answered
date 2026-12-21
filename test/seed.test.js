import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep, seedStatus, STEPS, __setBudgetForTests, sendTestRequest, TEST_REQUESTS } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { getConfig } from '../src/store.js';
import { desk, askedBefore } from '../src/desk.js';
import { runAsUser } from '../src/data/http.js';

let fake;
beforeEach(() => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
});
afterEach(() => {
  fake.restore();
  __setBudgetForTests(null);
  __pinTodayForTests(null);
});

async function seedAll(max = 400) {
  let st;
  for (let i = 0; i < max; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) return st;
  }
  throw new Error('seed did not finish');
}

test('the demo loads into a new service project and the desk tells the story', async () => {
  const st = await seedAll();
  assert.equal(st.state.error, null);
  assert.equal(st.state.done, true);
  assert.equal(st.state.created, 82);
  const cfg = await getConfig();
  assert.equal(cfg.projectKey, 'FOI');
  assert.equal(cfg.orgName, 'Wrenmouth City Council');
  assert.equal(cfg.demo.keys.length, 82);
  const type = fake.db.requestTypes.find((t) => t.id === cfg.requestTypeId);
  assert.equal(type.name, 'Information request');

  // past requests are resolved properly, never canceled
  const resolved = [...fake.db.issues.values()].filter((i) => i.fields.status.statusCategory.key === 'done');
  assert.equal(resolved.length, 60);
  assert.ok(resolved.every((i) => i.fields.status.name === 'Resolved'));

  const d = await desk();
  assert.equal(d.stats.open, 22);
  assert.equal(d.stats.answered, 60);
  assert.ok(d.stats.overdue >= 1);
  assert.equal(d.stats.paused, 1);
  assert.equal(d.roundRobins.length, 1);
  assert.equal(d.roundRobins[0].size, 12);
  // nothing is on the disclosure log yet, so every subject asked three times is a candidate (M4 publishes the old ones)
  assert.ok(d.publishCandidates.some((c) => c.sourceTitle === 'Pothole compensation claims paid in 2025'));
  // sorted by legal deadline, paused last
  const dues = d.open.filter((o) => o.clock.state !== 'paused').map((o) => o.clock.dueDate);
  assert.deepEqual(dues, [...dues].sort());
  assert.equal(d.open.at(-1).clock.state, 'paused');

  const hero = st.state.hero.consultants;
  const row = d.open.find((o) => o.key === hero);
  assert.equal(row.best.kind, 'same');
  assert.equal(row.best.title, 'Consultancy contracts signed in 2025');

  const ab = await askedBefore(hero);
  assert.equal(ab.matches[0].kind, 'same');
  assert.equal(ab.matches[0].release.outcome, 'part-released');
  assert.match(ab.matches[0].why, /Both ask about 2025/);

  const pot = await askedBefore(st.state.hero.potholes);
  assert.equal(pot.asked.count, 3);
  assert.equal(pot.publish.count, 3);

  const cyber = await askedBefore(st.state.hero.cyber);
  assert.equal(cyber.roundRobin.size, 12);
  assert.equal(cyber.roundRobin.isLead, true);
  assert.equal(cyber.matches[0].kind, 'partial');

  // due dates written for open, running requests
  const heroIssue = fake.db.issues.get(hero);
  assert.match(heroIssue.fields.duedate, /^2027-01-1\d$/);
});

test('a small time budget makes the loader resume without filing anything twice', async () => {
  __setBudgetForTests(0);
  const st = await seedAll(2000);
  assert.equal(st.state.done, true);
  assert.equal([...fake.db.issues.values()].length, 82);
});

test('loading again replaces the previous demo and nothing else', async () => {
  fake.addIssue({ key: 'OTHER-1', summary: 'Not demo' });
  await seedAll();
  await runNextStep({ restart: true });
  const st = await seedAll();
  assert.equal(st.state.done, true);
  const keys = [...fake.db.issues.keys()];
  assert.equal(keys.filter((k) => k.startsWith('FOI-')).length, 82);
  assert.ok(keys.includes('OTHER-1'));
  assert.equal(fake.db.projects.size, 1, 'reuses the project');
});

test('loading again replaces the disclosure log; trashed pages never clash with the new titles', async () => {
  await seedAll();
  await runNextStep({ restart: true });
  await seedAll();
  await runNextStep({ restart: true });
  const st = await seedAll();
  assert.equal(st.state.done, true);
  const pages = [...fake.db.pages.values()];
  assert.equal(pages.length, 6, 'only the current demo is live');
  assert.equal(fake.db.trash.size, 12, 'both earlier logs went to the trash');
  assert.ok(pages.every((p) => /^FOI-\d+: /.test(p.title) && !/\(\d{4}-\d{2}-\d{2}\)$/.test(p.title)), 'no dated fallback titles');
});

test('where deleting is not allowed, old demo requests are taken out of matching', async () => {
  await seedAll();
  fake.db.denyDelete = true;
  await runNextStep({ restart: true });
  const st = await seedAll();
  assert.equal(st.state.done, true);
  const old = [...fake.db.issues.values()].filter((i) => i.fields.summary.startsWith('[old demo]'));
  assert.equal(old.length, 82);
  assert.ok(old.every((i) => !('aa.request' in i.properties)));
  const d = await desk();
  assert.equal(d.stats.open, 22);
});

test('if the request type cannot be created, the demo uses the closest one and says so', async () => {
  fake.db.failRequestTypeCreate = true;
  const st = await seedAll();
  assert.equal(st.state.done, true);
  assert.match(st.state.note, /uses "Ask a question"/);
});

test('status before any load', async () => {
  const s = await seedStatus();
  assert.equal(s.state, null);
  assert.equal(s.steps.length, STEPS.length);
});

test('an earlier round-robin shows once, with the requests it was sent to', async () => {
  const st = await seedAll();
  const ab = await askedBefore(st.state.hero.cyber);
  const cyber = ab.matches.filter((m) => /cyber|ransomware/i.test(m.title));
  assert.equal(cyber.length, 1);
  assert.equal(cyber[0].answeredWith.length, 3);
  assert.equal(cyber[0].periodNote, 'Covers 2021–2024. 2025 is new.');
});

test('a test request lands in the demo project and is recognised as asked before at once', async () => {
  await assert.rejects(sendTestRequest(), /Load the demo first/);
  await seedAll();
  const seen = [];
  for (let i = 0; i < TEST_REQUESTS.length; i++) {
    const { key, title } = await sendTestRequest();
    assert.equal(title, TEST_REQUESTS[i].title);
    const ab = await askedBefore(key);
    seen.push([title, ab.matches[0]?.kind, !!ab.matches[0]?.published?.url]);
    const d = await desk();
    const row = d.open.find((o) => o.key === key);
    assert.ok(row, `${key} is on the desk`);
    assert.equal(row.received, '2026-12-16');
    assert.ok(['same', 'partial'].includes(row.best?.kind), `${title}: ${row.best?.kind}`);
  }
  // the fly-tipping answer was "Jan–Sep 2025", so a request for 2025 is partly answered, never "answered before"
  assert.deepEqual(seen.map((x) => x[1]), ['same', 'same', 'partial']);
  // the first is already on the disclosure log, so the desk can point the requester straight to it
  assert.equal(seen[0][2], true);
  // the portal in the sandbox sends what the visitor typed
  const own = await sendTestRequest({ title: 'Pothole compensation paid out in 2025', text: 'How many pothole compensation claims did the council pay in 2025, and how much was paid out in total?' });
  assert.ok(['same', 'partial'].includes((await desk()).open.find((o) => o.key === own.key).best?.kind));
});

test('loading again also clears requests filed after the load (test requests, the site check)', async () => {
  fake.addIssue({ key: 'OTHER-1', summary: 'Not demo' });
  await seedAll();
  const a = await sendTestRequest();
  const b = await sendTestRequest({ title: 'Library opening hours', text: 'When are the libraries open?' });
  await runNextStep({ restart: true });
  await seedAll();
  const keys = [...fake.db.issues.keys()];
  assert.ok(!keys.includes(a.key) && !keys.includes(b.key), 'test requests went with the old demo');
  assert.equal(keys.filter((k) => k.startsWith('FOI-')).length, 82);
  assert.ok(keys.includes('OTHER-1'), 'nothing outside the demo is touched');
});

test('loading again also clears requests split into parts ("Ask the teams" sub-tasks)', async () => {
  await seedAll();
  const parent = [...fake.db.issues.keys()].find((k) => k.startsWith('FOI-'));
  const sub = fake.addIssue({ key: 'FOI-900', summary: 'Part for Finance' });
  sub.fields.parent = { key: parent };
  await runNextStep({ restart: true });
  await seedAll();
  const keys = [...fake.db.issues.keys()];
  assert.ok(!keys.includes('FOI-900'), 'the sub-task went with the old demo');
  assert.equal(keys.filter((k) => k.startsWith('FOI-')).length, 82);
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { setupOptions, requestTypesOf, saveSetup, setupCheck, readPastReplies, replyText } from '../src/setup.js';
import { askedBefore, desk } from '../src/desk.js';
import { draftFrom } from '../src/answer.js';

// A team's own site, not the demo: a service project that has been answering requests for years without the app.
let fake;
const adf = (text) => ({ type: 'doc', version: 1, content: text.split('\n\n').map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p }] })) });

before(() => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  const db = fake.db;
  db.projects.set('INFO', { id: '1', key: 'INFO', name: 'Information Requests', projectTypeKey: 'service_desk' });
  db.projects.set('IT', { id: '2', key: 'IT', name: 'IT Help', projectTypeKey: 'service_desk' });
  db.serviceDesks.push({ id: '5', projectKey: 'INFO', projectId: '1' }, { id: '6', projectKey: 'IT', projectId: '2' });
  db.requestTypes.push({ id: '50', serviceDeskId: '5', name: 'Make an information request' }, { id: '60', serviceDeskId: '6', name: 'Get IT help' });
  db.spaces.set('FOI', { id: '900', key: 'FOI', name: 'Disclosure log' });
  const closed = { status: 'Resolved', statusCategory: 'done' };
  const a = fake.addIssue({ key: 'INFO-1', summary: 'Spend on agency social workers 2023/24', created: '2024-05-02T09:00:00Z', resolutiondate: '2024-05-28T09:00:00Z', ...closed });
  a.comments.push(
    { id: 'c1', body: adf('Passed to children’s services.'), jsdPublic: false },
    { id: 'c2', body: adf('Dear Ms Patel,\n\nThe council spent £3.2m on agency social workers in 2023/24, across 41 workers. A breakdown by month is attached.\n\nYours sincerely,\n\nInformation team'), jsdPublic: true },
  );
  fake.addIssue({ key: 'INFO-2', summary: 'Duplicate of INFO-1', created: '2024-05-03T09:00:00Z', resolutiondate: '2024-05-03T10:00:00Z', ...closed });
  fake.addIssue({ key: 'INFO-3', summary: 'Spending on agency social workers in 2023/24', created: '2026-12-10T09:00:00Z' });
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

test('setup lists the service projects, their request types and the spaces to pick from', async () => {
  const { desks, spaces } = await setupOptions();
  assert.deepEqual(desks.map((d) => `${d.projectKey} ${d.projectName}`), ['INFO Information Requests', 'IT IT Help']);
  assert.deepEqual(spaces, [{ key: 'FOI', name: 'Disclosure log' }]);
  assert.deepEqual(await requestTypesOf('5'), [{ id: '50', name: 'Make an information request' }]);
});

test('a request type from another project is refused', async () => {
  await assert.rejects(() => saveSetup({ serviceDeskId: '5', requestTypeId: '60' }), /not in this project/);
});

test('before past replies are read, a team with years of answers sees nothing to reuse, and setup says why', async () => {
  const check = await saveSetup({ serviceDeskId: '5', requestTypeId: '50', spaceKey: 'FOI' });
  assert.equal(check.config.projectKey, 'INFO');
  const history = check.checks.find((c) => c.id === 'history');
  assert.equal(history.state, 'todo');
  assert.equal(history.toRead, 2);
  assert.equal(check.ready, false);
  assert.equal((await askedBefore('INFO-3')).matches.length, 0);
});

test('reading past replies turns the reply a requester was sent into an answer to reuse', async () => {
  const out = await readPastReplies();
  assert.deepEqual(out, { read: 2, recorded: 1, remaining: 0 });
  const doc = fake.db.issues.get('INFO-1').properties['aa.request'];
  assert.equal(doc.release.outcome, 'answered');
  assert.equal(doc.release.answeredAt, '2024-05-28');
  // the public reply, without the internal note, the greeting or the sign-off
  assert.equal(doc.release.summary, 'The council spent £3.2m on agency social workers in 2023/24, across 41 workers. A breakdown by month is attached.');
  // closed without a reply: read once, never an answer
  const dup = fake.db.issues.get('INFO-2').properties['aa.request'];
  assert.equal(dup.release, null);
  assert.equal(dup.history.found, false);
  assert.deepEqual(await readPastReplies(), { read: 0, recorded: 0, remaining: 0 });

  const check = await setupCheck();
  assert.equal(check.checks.find((c) => c.id === 'history').state, 'ok');
  assert.equal(check.ready, true);

  const [m] = (await askedBefore('INFO-3')).matches;
  assert.equal(m.key, 'INFO-1');
  const { draft } = await draftFrom('INFO-3', 'INFO-1');
  assert.match(draft.body, /Our reply then is below\.\n\nThe council spent £3\.2m/);
  const d = await desk();
  assert.equal(d.projectKey, 'INFO');
});

test('a reply loses its greeting and sign-off but keeps the answer', () => {
  assert.equal(replyText('Hi Sam,\n\nHere are the figures.\n\nKind regards\nRecords'), 'Here are the figures.');
  assert.equal(replyText('Figures attached.'), 'Figures attached.');
});

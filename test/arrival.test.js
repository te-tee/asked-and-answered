import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep, sendTestRequest, seedLoading } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { arrivalNote, onRequestCreated, matchOnArrival } from '../src/arrival.js';

// A request is matched the moment it lands: due date, a label for the queue, and one internal note.
let fake;
const issue = (k) => fake.db.issues.get(k);

before(async () => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  assert.equal(await seedLoading(), false, 'nothing loading before the demo starts');
  let st = await runNextStep();
  assert.equal(await seedLoading(), true, 'the demo loader is part-way through');
  for (let i = 0; i < 400; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  assert.equal(st.state.error, null);
  assert.equal(await seedLoading(), false);
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

test('the arrival note names the earlier answer, its outcome and date, and the deadline', () => {
  const note = arrivalNote({
    clock: { dueDate: '2027-01-15', state: 'running', lawShort: 'FOIA' },
    best: { key: 'FOI-12', title: 'Business rates credits', kind: 'same', release: { outcome: 'released', answeredAt: '2026-03-04' }, published: { url: 'https://example.org/log/1' } },
    roundRobin: null,
  });
  assert.match(note, /^Answered before: /);
  assert.match(note, /Answered before: FOI-12 "Business rates credits" was released in full on 4 Mar 2026\./);
  assert.match(note, /On the disclosure log: https:\/\/example\.org\/log\/1/);
  assert.match(note, /Due Fri 15 Jan 2027 \(FOIA\)\./);
  assert.match(note, /check the earlier answer first/);
  assert.equal(arrivalNote({ clock: { dueDate: '2027-01-15', state: 'running' }, best: null, roundRobin: null }), null, 'nothing to say: no note');
});

test('a request answered before is labelled, noted internally and given its due date', async () => {
  const { key } = await sendTestRequest({ pick: 0 });
  issue(key).fields.duedate = null; // as if the loader hadn't set it
  const out = await onRequestCreated({ issue: { key } });
  assert.ok(out.matched, `matched an earlier answer: ${JSON.stringify(out)}`);
  const i = issue(key);
  assert.ok(i.fields.duedate, 'due date set');
  assert.ok(i.fields.labels.some((l) => ['answered-before', 'partly-answered'].includes(l)), i.fields.labels.join());
  const notes = i.comments.filter((c) => /before: /.test(JSON.stringify(c.body)));
  assert.equal(notes.length, 1);
  assert.equal(notes[0].public, false, 'internal: the requester never sees it');
  assert.match(String(notes[0].body), new RegExp(out.matched));
  const doc = i.properties['aa.request'];
  assert.equal(doc.arrival.matched, out.matched);
  assert.equal(doc.requester.name, 'Nadia Holt', 'the record written at creation is kept');

  const again = await onRequestCreated({ issue: { key } });
  assert.equal(again.skipped, 'already matched');
  assert.equal(issue(key).comments.length, notes.length, 'no second note');
});

test('a new question gets its due date and no label or note', async () => {
  const { key } = await sendTestRequest({ title: 'Beehives on council allotments', text: 'How many beehives are kept on council allotment sites, and who keeps them?' });
  const out = await matchOnArrival(key, { retryMs: 0 });
  const i = issue(key);
  assert.equal(out.matched, null);
  assert.ok(i.fields.duedate);
  assert.deepEqual(i.fields.labels ?? [], []);
  assert.equal(i.comments.length, 0);
  assert.equal(i.properties['aa.request'].arrival.matched, null);
});

test('issues outside the records project, and answered requests, are left alone', async () => {
  fake.addIssue({ key: 'OPS-1', summary: 'Printer on floor 2' });
  assert.equal((await onRequestCreated({ issue: { key: 'OPS-1' } })).skipped, 'not the records project');
  assert.equal(issue('OPS-1').comments.length, 0);
  const answered = [...fake.db.issues.values()].find((i) => i.properties['aa.request']?.release);
  assert.equal((await onRequestCreated({ issue: { key: answered.key } })).skipped, 'already answered');
  assert.deepEqual(await onRequestCreated({}), { skipped: 'no issue' });
});

test('the demo loader leaves its open requests as the trigger would have: labelled and noted', () => {
  const open = [...fake.db.issues.values()].filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.properties['aa.request']?.arrival?.at ?? ''));
  const labelled = open.filter((i) => i.fields.labels?.length);
  assert.ok(labelled.length >= 10, `${labelled.length} labelled`);
  const cyber = labelled.find((i) => i.fields.labels.includes('round-robin'));
  assert.ok(cyber.fields.labels.includes('partly-answered'));
  const note = String(cyber.comments.find((c) => c.public === false).body);
  assert.match(note, /^Partly answered before: FOI-\d+ /);
  assert.match(note, /is new\./);
  assert.match(note, /One of \d+ near-identical requests/);
  assert.equal(cyber.properties['aa.request'].arrival.at, cyber.properties['aa.request'].received, 'dated the day it arrived');
});

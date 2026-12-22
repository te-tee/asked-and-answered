import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { answerMember, sendAnswer } from '../src/answer.js';
import { handler } from '../src/index.js';
import { historyOf } from '../src/engine/history.js';
import { runAsUser } from '../src/data/http.js';

// Sending files with the letter, against the in-memory Service Management: a file goes out in the same comment as the
// letter, only if the check passed it, and the record keeps its fingerprint.

const LETTER = 'Dear Jess, here is the register you asked for. Yours, the team.';
const release = { outcome: 'released', summary: '14 contracts.', documents: [{ title: 'Register.xlsx' }], exemptions: [] };
const file = (temp, over = {}) => ({ name: 'Register.csv', sha256: 'b'.repeat(64), blocked: false, temp, ...over });
let fake;
const issue = () => fake.db.issues.get('FOI-1');
const upload = async () => {
  const f = new FormData();
  f.append('file', new File(['a'], 'Register.csv'));
  const r = await fake.userApi.requestJira('/rest/servicedeskapi/servicedesk/7/attachTemporaryFile', { method: 'POST', body: f });
  return (await r.json()).temporaryAttachments[0].temporaryAttachmentId;
};
beforeEach(() => {
  fake = fakeAtlassian();
  runAsUser();
  fake.db.serviceDesks.push({ id: '7', projectKey: 'FOI' });
  fake.addIssue({ key: 'FOI-1', summary: 'Contracts signed in 2025' }).fields.requestTypeId = '1';
});
afterEach(() => fake.restore());

test('a checked file goes out with the letter, in one public comment, and is recorded with its fingerprint', async () => {
  await sendAnswer('FOI-1', { body: LETTER, release, files: [file(await upload())] }, 'acc-officer');
  assert.equal(issue().comments.length, 1);
  const [c] = issue().comments;
  assert.deepEqual([c.public, c.files], [true, ['Register.csv']]);
  assert.match(c.body, /Attached: Register\.csv/);
  const doc = issue().properties['aa.request'];
  assert.deepEqual(doc.release.documents, [{ title: 'Register.csv' }]);
  assert.deepEqual(doc.log.at(-1).files, [{ name: 'Register.csv', sha256: 'b'.repeat(64) }]);
  assert.ok(historyOf(doc).some((l) => l.what === 'File check: Register.csv sent, nothing hidden found'));
});

test('a stopped file, or one that never uploaded, sends nothing and records nothing', async () => {
  await assert.rejects(sendAnswer('FOI-1', { body: LETTER, release, files: [file('temp1', { blocked: true })] }), { user: true });
  await assert.rejects(sendAnswer('FOI-1', { body: LETTER, release, files: [file('temp999')] }));
  assert.equal(issue().comments.length, 0);
  assert.equal(issue().properties['aa.request']?.release, undefined);
});

test('a work item that is not a portal request keeps the plain letter, with the file already attached to it', async () => {
  delete issue().fields.requestTypeId;
  await sendAnswer('FOI-1', { body: LETTER, release, files: [file(null)] });
  assert.equal(issue().comments.length, 1);
  assert.match(JSON.stringify(issue().comments[0].body), /Attached: Register\.csv/);
});

test('the others in a round-robin get the file too, through the app\'s own resolver', async () => {
  fake.addIssue({ key: 'FOI-2', summary: 'Contracts signed in 2025' }).fields.requestTypeId = '1';
  await sendAnswer('FOI-1', { body: LETTER, release, files: [file(await upload())] });
  const doc = issue().properties['aa.request'];
  doc.group = { lead: 'FOI-1', members: ['FOI-2'] };
  await assert.rejects(answerMember('FOI-1', 'FOI-2', null, [file('temp1', { blocked: true })]), { user: true });
  const r = await handler({ call: { functionKey: 'answerMember', payload: { issueKey: 'FOI-1', memberKey: 'FOI-2', files: [file(await upload())] } }, context: { accountId: 'acc', extension: { issue: { key: 'FOI-1' } } } });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(fake.db.issues.get('FOI-2').comments[0].files, ['Register.csv']);
});

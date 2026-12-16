import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { __pinTodayForTests } from '../src/now.js';
import { getRequest, recordEvent, setTerms } from '../src/service.js';

test('a request without a record gets the default law, received on its created date', async () => {
  const f = fakeAtlassian();
  __pinTodayForTests('2026-03-24');
  f.addIssue({ key: 'FOI-1', summary: 'Consultant spend 2025', created: '2026-03-02T09:00:00.000+0000' });
  const r = await getRequest('FOI-1');
  assert.equal(r.issue.doc.law, 'uk-foia');
  assert.equal(r.issue.doc.received, '2026-03-02');
  assert.equal(r.clock.dueDate, '2026-03-31');
  assert.equal(r.clock.daysLeft, 5);
  f.restore();
});

test('recording a fees notice pauses the clock, clears Jira\'s due date, and payment sets it again', async () => {
  const f = fakeAtlassian();
  __pinTodayForTests('2026-03-12');
  f.addIssue({ key: 'FOI-2', summary: 'Parking fines', created: '2026-03-02T09:00:00.000+0000', duedate: '2026-03-31' });
  let r = await recordEvent('FOI-2', { type: 'fee-notice', at: '2026-03-10' }, 'acc-1');
  assert.equal(r.clock.state, 'paused');
  assert.equal(f.db.issues.get('FOI-2').fields.duedate, null);
  __pinTodayForTests('2026-03-16');
  r = await recordEvent('FOI-2', { type: 'fee-paid', at: '2026-03-16' }, 'acc-1');
  assert.equal(r.clock.dueDate, '2026-04-09');
  assert.equal(f.db.issues.get('FOI-2').fields.duedate, '2026-04-09');
  assert.equal(f.db.issues.get('FOI-2').properties['aa.request'].events.length, 2);
  f.restore();
});

test('events are validated: no future dates, no unknown extensions', async () => {
  const f = fakeAtlassian();
  __pinTodayForTests('2026-03-12');
  f.addIssue({ key: 'FOI-3', summary: 'x', created: '2026-03-02T09:00:00.000+0000' });
  await assert.rejects(recordEvent('FOI-3', { type: 'fee-notice', at: '2026-03-20' }), /future/);
  await assert.rejects(recordEvent('FOI-3', { type: 'extension', kind: 'unusual', at: '2026-03-10' }), /no such extension/);
  f.restore();
});

test('people who cannot see the issue get nothing', async () => {
  const f = fakeAtlassian({ browse: () => false });
  __pinTodayForTests('2026-03-12');
  f.addIssue({ key: 'FOI-4', summary: 'x', created: '2026-03-02T09:00:00.000+0000' });
  await assert.rejects(getRequest('FOI-4'), /403/);
  await assert.rejects(recordEvent('FOI-4', { type: 'fee-notice', at: '2026-03-10' }), /403/);
  assert.equal(f.db.issues.get('FOI-4').properties['aa.request'], undefined);
  f.restore();
});

test('changing the law re-times the request', async () => {
  const f = fakeAtlassian();
  __pinTodayForTests('2026-03-12');
  f.addIssue({ key: 'FOI-5', summary: 'x', created: '2026-03-02T09:00:00.000+0000' });
  const r = await setTerms('FOI-5', { law: 'us-foia', received: '2026-02-27' });
  assert.equal(r.clock.lawLabel, 'US FOIA');
  assert.equal(r.clock.dueDate, '2026-03-27');
  f.restore();
});

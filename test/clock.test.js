import test from 'node:test';
import assert from 'node:assert/strict';
import { computeClock } from '../src/engine/clock.js';

// Every expected date below was counted by hand on a calendar, independently of the code.
const clock = (law, received, events = [], today = received) => computeClock({ law, received, events, today });

test('UK FOIA: 20 working days, skipping a Northern Ireland bank holiday (s.10(6): any part of the UK)', () => {
  // Mon 2 Mar 2026; St Patrick's Day, Tue 17 Mar, is a bank holiday in NI so it doesn't count
  assert.equal(clock('uk-foia', '2026-03-02').dueDate, '2026-03-31');
});

test('UK FOIA over Christmas: Scotland\'s 2nd January substitute day (Mon 4 Jan 2027) does not count', () => {
  assert.equal(clock('uk-foia', '2026-12-18').dueDate, '2027-01-21');
});

test('US FOIA over Christmas skips federal holidays only (MLK Day)', () => {
  assert.equal(clock('us-foia', '2026-12-18').dueDate, '2027-01-20');
});

test('Scotland FOISA uses Scottish holidays: St Patrick\'s Day counts there', () => {
  assert.equal(clock('scot-foisa', '2026-03-02').dueDate, '2026-03-30');
});

test('UK FOIA fees notice: days from notice to payment are disregarded (s.10(2))', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'fee-notice', at: '2026-03-10' }, { type: 'fee-paid', at: '2026-03-16' }]);
  assert.equal(c.dueDate, '2026-04-09');
  assert.equal(c.state, 'running');
});

test('UK FOIA clarification restarts the full 20 days (s.1(3))', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'clarification-requested', at: '2026-03-04' }, { type: 'clarification-received', at: '2026-03-09' }]);
  assert.equal(c.dueDate, '2026-04-09');
});

test('US FOIA clarification tolls (pauses) once; a second toll is ignored', () => {
  const ev = [
    { type: 'clarification-requested', at: '2026-03-04' },
    { type: 'clarification-received', at: '2026-03-09' },
    { type: 'clarification-requested', at: '2026-03-11' },
  ];
  const c = clock('us-foia', '2026-03-02', ev);
  assert.equal(c.dueDate, '2026-04-03');
  assert.equal(c.state, 'running');
  assert.match(c.lines.at(-1).text, /only be stopped once/);
});

test('US FOIA unusual circumstances adds 10 working days, once', () => {
  const ev = [{ type: 'extension', kind: 'unusual', at: '2026-03-20' }, { type: 'extension', kind: 'unusual', at: '2026-03-25' }];
  assert.equal(clock('us-foia', '2026-03-02', ev).dueDate, '2026-04-13');
});

test('UK EIR complex and voluminous extension goes to 40 working days', () => {
  const c = clock('uk-eir', '2026-03-02', [{ type: 'extension', kind: 'complex', at: '2026-03-20' }]);
  assert.equal(c.period, 40);
  assert.equal(c.dueDate, '2026-04-30'); // 20 days -> 31 Mar; +20: Apr 1,2,7..10,13..17,20..24,27..30 (Good Fri, Easter Mon off)
});

test('UK EIR fees notice does not stop the clock (earlier date kept)', () => {
  assert.equal(clock('uk-eir', '2026-03-02', [{ type: 'fee-notice', at: '2026-03-10' }]).dueDate, '2026-03-31');
});

test('working days left, due today and overdue', () => {
  const c1 = clock('uk-foia', '2026-03-02', [], '2026-03-24');
  assert.equal(c1.daysLeft, 5);
  assert.equal(c1.badge.text, 'FOIA · 5 working days left');
  assert.equal(c1.badge.tone, 'warn');
  assert.equal(clock('uk-foia', '2026-03-02', [], '2026-03-31').state, 'due-today');
  const c3 = clock('uk-foia', '2026-03-02', [], '2026-04-02');
  assert.equal(c3.state, 'overdue');
  assert.equal(c3.daysLeft, -2);
  assert.equal(c3.badge.text, 'FOIA · 2 working days overdue');
  assert.equal(clock('uk-foia', '2026-03-02', [], '2026-03-03').badge.tone, 'ok');
});

test('answered late, with working days taken', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'answered', at: '2026-04-02' }], '2026-05-01');
  assert.equal(c.state, 'answered-late');
  assert.equal(c.lateBy, 2);
  assert.equal(c.workingDaysTaken, 22);
  const ok = clock('uk-foia', '2026-03-02', [{ type: 'answered', at: '2026-03-04' }], '2026-05-01');
  assert.equal(ok.state, 'answered');
  assert.equal(ok.workingDaysTaken, 2);
  assert.equal(ok.badge.text, 'FOIA · Answered on time');
});

test('paused clock has no due date and keeps the days left', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'fee-notice', at: '2026-03-10' }], '2026-03-20');
  assert.equal(c.state, 'paused');
  assert.equal(c.dueDate, null);
  assert.equal(c.daysLeft, 15);
  assert.equal(c.badge.text, 'FOIA · Paused (waiting for fee)');
});

test('a deadline that passed before a pause is not revived by it', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'fee-notice', at: '2026-04-07' }, { type: 'fee-paid', at: '2026-04-10' }], '2026-04-10');
  assert.equal(c.dueDate, '2026-03-31');
  assert.equal(c.state, 'overdue');
});

test('Germany IFG: one calendar month, moved past weekends and holidays', () => {
  assert.equal(clock('de-ifg', '2026-01-31').dueDate, '2026-03-02'); // 28 Feb is a Saturday
  assert.equal(clock('de-ifg', '2026-04-01').dueDate, '2026-05-04'); // 1 May holiday, then weekend
  assert.equal(clock('de-ifg', '2026-03-31').dueDate, '2026-04-30');
});

test('a request received on a Saturday: Monday is day one', () => {
  assert.equal(clock('us-foia', '2026-03-07').dueDate, '2026-04-03'); // Mon 9 Mar = day 1 … Fri 3 Apr = day 20
});

test('every line of the explanation that applies a rule cites it', () => {
  const c = clock('uk-foia', '2026-03-02', [{ type: 'fee-notice', at: '2026-03-10' }, { type: 'fee-paid', at: '2026-03-16' }, { type: 'extension', kind: 'pit', at: '2026-03-20' }]);
  for (const l of c.lines) assert.ok(l.cite, `no citation on "${l.text}"`);
  assert.equal(c.dueDate, '2026-05-08'); // 9 Apr + 20: 10,13..17,20..24,27..30, May 1, 5..8 (4 May bank holiday)
});

test('rejects bad input', () => {
  assert.throws(() => clock('uk-foia', '2026-02-30'), /Invalid received date/);
  assert.throws(() => clock('mars-foia', '2026-02-03'), /Unknown law/);
});

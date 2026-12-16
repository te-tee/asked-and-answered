import { addDays, addMonths, assertDate, formatDate, isIsoDate } from './dates.js';
import { workingDayTest, holidayName } from './holidays.js';
import { lawOf } from './laws.js';

// The legal clock. Input: the law, the date a request was received, and what happened since (clarification asked and
// received, fees notice and payment, extensions, the answer). Output: the due date, working days left, the state, and
// a plain explanation with a citation for each line. Pure and deterministic: same input, same date, every time.
//
// Counting convention (ICO and DOJ guidance alike): the day a request arrives is day zero; day one is the next
// working day. A pause disregards every day from the day it starts to the day it ends, both included.

export const EVENT_TYPES = ['clarification-requested', 'clarification-received', 'fee-notice', 'fee-paid', 'extension', 'answered'];

/** Working days d with from < d <= to. */
export function workingDaysAfter(from, to, isWorking) {
  if (to <= from) return 0;
  let n = 0;
  for (let d = addDays(from, 1); d <= to; d = addDays(d, 1)) if (isWorking(d)) n++;
  return n;
}

/** The nth working day after `from` (from itself not counted). n = 0 returns `from`. */
export function addWorkingDays(from, n, isWorking) {
  let d = from;
  for (let left = n; left > 0; ) {
    d = addDays(d, 1);
    if (isWorking(d)) left--;
  }
  return d;
}

const nextWorkingDay = (d, isWorking) => {
  let x = d;
  while (!isWorking(x)) x = addDays(x, 1);
  return x;
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function normalizeEvents(events = []) {
  return (Array.isArray(events) ? events : [])
    .filter((e) => e && EVENT_TYPES.includes(e.type) && isIsoDate(e.at))
    .map((e, i) => ({ ...e, i }))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i));
}

/**
 * @param {object} input
 * @param {string} input.law        law id (see laws.js)
 * @param {string} input.received   YYYY-MM-DD
 * @param {Array}  input.events     [{ type, at: 'YYYY-MM-DD', kind? }]
 * @param {string} input.today      YYYY-MM-DD in the team's time zone
 * @param {Array}  input.closures   extra non-working dates ('YYYY-MM-DD' or { date, name })
 */
export function computeClock({ law: lawId, received, events = [], today, closures = [] }) {
  const law = lawOf(lawId);
  assertDate(received, 'received date');
  assertDate(today, 'today');
  const isWorking = workingDayTest(law.calendar, closures);
  const lines = [];
  const line = (date, text, cite = null) => lines.push({ date, text, cite });
  const evs = normalizeEvents(events);

  if (law.base.kind === 'month') return monthClock({ law, received, evs, today, isWorking, closures });

  let period = law.base.days;
  let anchor = received; // working days after the anchor count
  let used = 0; // working days used before the anchor
  let paused = null; // { reason, since }
  let tolledForClarification = false;
  let expiredOn = null; // a deadline that passed before a pause keeps its date: pauses can't revive it
  let answeredAt = null;
  let taken = null;
  const applied = [];

  line(received, `Received. ${period} working days to respond`, law.base.cite);
  const dueNow = () => addWorkingDays(anchor, period - used, isWorking);
  const stopClock = (at) => {
    if (!expiredOn && dueNow() < at) expiredOn = dueNow();
    used += workingDaysAfter(anchor, addDays(at, -1), isWorking);
  };

  for (const e of evs) {
    if (answeredAt) break;
    switch (e.type) {
      case 'clarification-requested': {
        if (paused) break;
        if (law.clarification.mode === 'none') {
          line(e.at, 'Clarification asked; the deadline does not change', law.clarification.cite);
          break;
        }
        if (law.clarification.once && tolledForClarification) {
          line(e.at, 'Clarification asked again; the clock may only be stopped once for this, so it keeps running', law.clarification.cite);
          break;
        }
        if (law.clarification.mode === 'restart' && !expiredOn && dueNow() < e.at) expiredOn = dueNow();
        if (law.clarification.mode === 'pause') stopClock(e.at);
        paused = { reason: 'clarification', since: e.at };
        tolledForClarification = true;
        line(e.at, law.clarification.mode === 'restart' ? 'Clarification asked; the clock stops until the reply' : 'Clarification asked; the clock is stopped', law.clarification.cite);
        break;
      }
      case 'clarification-received': {
        if (paused?.reason !== 'clarification') break;
        paused = null;
        anchor = e.at;
        if (law.clarification.mode === 'restart') {
          used = 0;
          expiredOn = null; // a valid request only exists once it's clear, so the full period starts again
          line(e.at, `Clarification received; ${period} working days start again`, law.clarification.cite);
        } else line(e.at, `Clarification received; the clock runs again with ${plural(period - used, 'working day')} left`, law.clarification.cite);
        break;
      }
      case 'fee-notice': {
        if (paused) break;
        if (law.fee.mode !== 'pause') {
          line(e.at, 'Fees notice sent; the deadline does not change', law.fee.cite);
          break;
        }
        stopClock(e.at);
        paused = { reason: 'fee', since: e.at };
        line(e.at, 'Fees notice sent; the clock is stopped until payment', law.fee.cite);
        break;
      }
      case 'fee-paid': {
        if (paused?.reason !== 'fee') break;
        paused = null;
        anchor = e.at;
        line(e.at, `Fee paid; the clock runs again with ${plural(Math.max(0, period - used), 'working day')} left`, law.fee.cite);
        break;
      }
      case 'extension': {
        const ext = law.extensions.find((x) => x.kind === e.kind) ?? (law.extensions.length === 1 && !e.kind ? law.extensions[0] : null);
        if (!ext) {
          line(e.at, `Extension recorded, but ${law.label} has no such extension; the deadline does not change`);
          break;
        }
        if (applied.includes(ext.kind)) break;
        applied.push(ext.kind);
        period += ext.addDays;
        line(e.at, `${ext.label}: ${plural(ext.addDays, 'more working day')}`, ext.cite);
        break;
      }
      case 'answered': {
        answeredAt = e.at;
        if (paused) {
          taken = used;
        } else taken = used + workingDaysAfter(anchor, e.at, isWorking);
        line(e.at, 'Answered', null);
        break;
      }
      default:
    }
  }

  const due = paused ? null : (expiredOn ?? dueNow());
  const availableExtensions = law.extensions.filter((x) => !applied.includes(x.kind));
  const base = { law: law.id, lawLabel: law.label, lawShort: law.short, received, period, lines, appliedExtensions: applied, availableExtensions, workingDayCite: law.workingDayCite };

  if (answeredAt) {
    const late = due && answeredAt > due ? workingDaysAfter(due, answeredAt, isWorking) : 0;
    return finish({ ...base, state: late ? 'answered-late' : 'answered', dueDate: due, answeredAt, workingDaysTaken: taken, lateBy: late, daysLeft: null });
  }
  if (paused) {
    const left = Math.max(0, period - used);
    return finish({ ...base, state: 'paused', dueDate: null, pausedReason: paused.reason, pausedSince: paused.since, daysLeft: left, workingDaysUsed: used });
  }
  return finish({ ...base, ...runningState(due, today, isWorking), workingDaysUsed: period - Math.max(0, workingDaysAfter(today, due, isWorking)) });

  function finish(r) {
    r.badge = badgeFor(r);
    r.dueNote = due ? noteFor(law.calendar, due, closures) : null;
    return r;
  }
}

function runningState(due, today, isWorking) {
  if (today === due) return { state: 'due-today', dueDate: due, daysLeft: 0 };
  if (today < due) return { state: 'running', dueDate: due, daysLeft: workingDaysAfter(today, due, isWorking) };
  return { state: 'overdue', dueDate: due, daysLeft: -workingDaysAfter(due, today, isWorking) };
}

function noteFor(calendar, due, closures) {
  const h = holidayName(calendar, addDays(due, 1), closures);
  return h ? `The day after is ${h}` : null;
}

function monthClock({ law, received, evs, today, isWorking }) {
  const lines = [{ date: received, text: 'Received. One month to respond', cite: law.base.cite }];
  const raw = addMonths(received, law.base.months);
  const due = nextWorkingDay(raw, isWorking);
  if (due !== raw) lines.push({ date: raw, text: `${formatDate(raw)} is not a working day, so the deadline moves to ${formatDate(due)}`, cite: law.workingDayCite });
  const answered = evs.find((e) => e.type === 'answered');
  for (const e of evs) if (e.type === 'clarification-requested') lines.push({ date: e.at, text: 'Clarification asked; the deadline does not change', cite: law.clarification.cite });
  const base = { law: law.id, lawLabel: law.label, lawShort: law.short, received, period: null, lines, appliedExtensions: [], availableExtensions: [], workingDayCite: law.workingDayCite };
  let r;
  if (answered) {
    lines.push({ date: answered.at, text: 'Answered', cite: null });
    const late = answered.at > due ? workingDaysAfter(due, answered.at, isWorking) : 0;
    r = { ...base, state: late ? 'answered-late' : 'answered', dueDate: due, answeredAt: answered.at, lateBy: late, daysLeft: null, workingDaysTaken: workingDaysAfter(received, answered.at, isWorking) };
  } else r = { ...base, ...runningState(due, today, isWorking) };
  r.badge = badgeFor(r);
  r.dueNote = null;
  return r;
}

/** Short label + tone for queues and the issue panel: "FOIA · 6 working days left". */
export function badgeFor(c) {
  const p = c.lawShort;
  switch (c.state) {
    case 'answered':
      return { text: `${p} · Answered on time`, tone: 'done' };
    case 'answered-late':
      return { text: `${p} · Answered ${plural(c.lateBy, 'working day')} late`, tone: 'late' };
    case 'paused':
      return { text: `${p} · Paused (${c.pausedReason === 'fee' ? 'waiting for fee' : 'waiting for clarification'})`, tone: 'paused' };
    case 'due-today':
      return { text: `${p} · Due today`, tone: 'danger' };
    case 'overdue':
      return { text: `${p} · ${plural(-c.daysLeft, 'working day')} overdue`, tone: 'danger' };
    default:
      return { text: `${p} · ${plural(c.daysLeft, 'working day')} left`, tone: c.daysLeft <= 5 ? 'warn' : 'ok' };
  }
}

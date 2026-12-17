import { computeClock, addWorkingDays } from './clock.js';
import { addMonths, addDays } from './dates.js';
import { lawOf } from './laws.js';
import { workingDayTest, holidayName } from './holidays.js';

// Compliance: how many requests were answered within the legal deadline over the last twelve months, rated the way
// the ICO's FOI self-assessment toolkit rates response rates, and what the open requests would do to that rate.

export const BANDS = [
  { id: 'good', label: 'Good', min: 0.95, rule: '95% or more answered within the deadline' },
  { id: 'adequate', label: 'Adequate', min: 0.9, rule: '90% to 95%' },
  { id: 'unsatisfactory', label: 'Unsatisfactory', min: 0, rule: 'fewer than 90%' },
];
export const BAND_SOURCE = { label: 'ICO FOI self-assessment toolkit: response rates', url: 'https://ico.org.uk/for-organisations/foi/foi-self-assessment-toolkit/topic-1-timeliness/response-rates' };

/** At-risk: no earlier answer to start from and this few working days left. */
export const AT_RISK_DAYS = 5;
export const STRIP_DAYS = 20;

export function bandFor(rate) {
  if (rate == null) return null;
  // a hair of tolerance so a fraction like 57/60 isn't pushed under the line by floating point
  return BANDS.find((b) => rate + 1e-9 >= b.min);
}

const rateOf = (onTime, total) => (total ? onTime / total : null);
const scenario = (onTime, total) => {
  const rate = rateOf(onTime, total);
  return { onTime, total, rate, band: bandFor(rate)?.id ?? null };
};

/**
 * @param records  corpus records ({ key, title, law, received, events, open, release })
 * @param today    YYYY-MM-DD
 * @param ready    key → { kind, source } for open requests with an earlier answer to start from (same or partial)
 * @param rrOf     key → { lead, size, id } for requests in an open round-robin
 */
export function compliance(records, { today, closures = [], ready = () => null, rrOf = () => null, calendar } = {}) {
  const from = addMonths(today, -12);
  const months = monthsBack(today, 12);
  const byMonth = new Map(months.map((m) => [m, { month: m, onTime: 0, late: 0, keys: [] }]));
  const late = [];
  let onTime = 0;
  let total = 0;
  const taken = [];

  const open = [];
  for (const r of records) {
    const clock = computeClock({ law: r.law, received: r.received, events: r.events, today, closures });
    if (!r.open) {
      if (clock.state !== 'answered' && clock.state !== 'answered-late') continue;
      if (clock.answeredAt <= from || clock.answeredAt > today) continue;
      total++;
      const isLate = clock.state === 'answered-late';
      if (!isLate) onTime++;
      if (clock.workingDaysTaken != null) taken.push(clock.workingDaysTaken);
      const m = byMonth.get(clock.answeredAt.slice(0, 7));
      if (m) {
        if (isLate) m.late++;
        else m.onTime++;
      }
      if (isLate) late.push({ key: r.key, title: r.title, answeredAt: clock.answeredAt, dueDate: clock.dueDate, lateBy: clock.lateBy });
      continue;
    }
    const rr = rrOf(r.key);
    const prior = rr ? (ready(rr.lead) ?? ready(r.key)) : ready(r.key);
    let forecast;
    if (clock.state === 'paused') forecast = 'paused';
    else if (clock.state === 'overdue') forecast = 'late';
    else if (prior) forecast = 'ready';
    else if (clock.daysLeft <= AT_RISK_DAYS) forecast = 'at-risk';
    else forecast = 'on-track';
    open.push({
      key: r.key,
      title: r.title,
      law: clock.lawShort,
      state: clock.state,
      dueDate: clock.dueDate,
      daysLeft: clock.daysLeft,
      forecast,
      source: prior?.source ?? null,
      sourceKind: prior?.kind ?? null,
      roundRobin: rr ? { lead: rr.lead, size: rr.size, isLead: rr.lead === r.key } : null,
    });
  }
  open.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.key.localeCompare(b.key, undefined, { numeric: true }));

  const rate = rateOf(onTime, total);
  const live = open.filter((o) => o.forecast !== 'paused');
  const count = (f) => live.filter((o) => o.forecast === f).length;
  const overdue = count('late');
  const atRisk = count('at-risk');

  // what the open requests would do to the rate, counted together with the last twelve months
  const allOnTime = scenario(onTime + live.length - overdue, total + live.length);
  const riskLate = scenario(onTime + live.length - overdue - atRisk, total + live.length);
  // the biggest open round-robin: answered one by one it could all slip at once; answered together it can't
  const groups = new Map();
  for (const o of live) if (o.roundRobin) groups.set(o.roundRobin.lead, [...(groups.get(o.roundRobin.lead) ?? []), o]);
  const [lead, members] = [...groups].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  const group = members && members.length >= 3
    ? {
        lead,
        size: members.length,
        firstDue: members.map((o) => o.dueDate).sort()[0],
        lastDue: members.map((o) => o.dueDate).sort().at(-1),
        source: members.find((o) => o.source)?.source ?? null,
        ifLate: scenario(onTime + live.length - overdue - members.filter((o) => o.forecast !== 'late').length, total + live.length),
      }
    : null;

  taken.sort((a, b) => a - b);
  return {
    today,
    window: { from: addDays(from, 1), to: today },
    answered: total,
    onTime,
    late: total - onTime,
    rate,
    band: bandFor(rate)?.id ?? null,
    bands: BANDS,
    bandSource: BAND_SOURCE,
    atRiskDays: AT_RISK_DAYS,
    medianWorkingDays: taken.length ? taken[Math.floor((taken.length - 1) / 2)] : null,
    months: months.map((m) => byMonth.get(m)).map(({ keys, ...m }) => m),
    lateAnswers: late.sort((a, b) => b.answeredAt.localeCompare(a.answeredAt)).slice(0, 6),
    open,
    counts: { open: open.length, paused: open.length - live.length, overdue, atRisk, ready: count('ready'), onTrack: count('on-track') },
    forecast: { allOnTime, riskLate, group },
    strip: deadlineStrip(today, { closures, calendar: calendar ?? lawOf(records.find((r) => r.open)?.law).calendar }),
  };
}

/** The last `n` months as YYYY-MM, oldest first, ending with this month. */
export function monthsBack(today, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(`${today.slice(0, 7)}-01`, -i).slice(0, 7));
  return out;
}

/** Every calendar day from today to the 20th working day after it, with weekends and holidays marked. */
export function deadlineStrip(today, { closures = [], calendar = 'england-and-wales', workingDays = STRIP_DAYS } = {}) {
  const isWorking = workingDayTest(calendar, closures);
  const end = addWorkingDays(today, workingDays, isWorking);
  const days = [];
  for (let d = today; d <= end; d = addDays(d, 1)) {
    const working = isWorking(d);
    days.push({ date: d, working, holiday: working ? null : holidayName(calendar, d, closures) });
  }
  return { from: today, to: end, workingDays, days };
}

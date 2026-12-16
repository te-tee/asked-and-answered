import { ymd, addDays, isWeekend, nthWeekday, easterSunday, dayOfWeek } from './dates.js';

// Public holiday calendars, computed from rules for any year plus a short table of one-off days. Checked against
// GOV.UK's bank-holidays.json (2025–2027) and OPM's federal holiday list in test/holidays.test.js.
// Calendars: england-and-wales, scotland, northern-ireland, uk-any (union, for FOIA/EIR s.10(6)), us-federal, de-federal.

// UK: a holiday that falls on a weekend moves to the next weekday that isn't already a holiday ("substitute day").
function ukSubstitutes(year, fixed) {
  const taken = new Map();
  const weekend = [];
  for (const [date, name] of fixed) (isWeekend(date) ? weekend.push([date, name]) : taken.set(date, name));
  for (const [date, name] of weekend) {
    let d = addDays(date, 1);
    while (isWeekend(d) || taken.has(d)) d = addDays(d, 1);
    taken.set(d, `${name} (substitute day)`);
  }
  return taken;
}

// One-off UK changes by royal proclamation: [division(s), date to drop or null, date to add, name].
const UK_ONE_OFFS = [
  [['england-and-wales', 'scotland', 'northern-ireland'], '2020-05-04', '2020-05-08', 'Early May bank holiday (VE day)'],
  [['england-and-wales', 'scotland', 'northern-ireland'], '2022-05-30', '2022-06-02', 'Spring bank holiday'],
  [['england-and-wales', 'scotland', 'northern-ireland'], null, '2022-06-03', 'Platinum Jubilee bank holiday'],
  [['england-and-wales', 'scotland', 'northern-ireland'], null, '2022-09-19', 'Bank Holiday for the State Funeral of Queen Elizabeth II'],
  [['england-and-wales', 'scotland', 'northern-ireland'], null, '2023-05-08', 'Bank holiday for the coronation of King Charles III'],
  [['scotland'], null, '2026-06-15', 'World Cup bank holiday'],
];

function ukDivision(division, year) {
  const easter = easterSunday(year);
  const fixed = [[ymd(year, 1, 1), "New Year's Day"]];
  if (division === 'scotland') fixed.push([ymd(year, 1, 2), '2nd January']);
  if (division === 'northern-ireland') fixed.push([ymd(year, 3, 17), "St Patrick's Day"]);
  if (division === 'northern-ireland') fixed.push([ymd(year, 7, 12), 'Battle of the Boyne (Orangemen’s Day)']);
  if (division === 'scotland') fixed.push([ymd(year, 11, 30), "St Andrew's Day"]);
  fixed.push([ymd(year, 12, 25), 'Christmas Day'], [ymd(year, 12, 26), 'Boxing Day']);
  const days = ukSubstitutes(year, fixed);
  days.set(addDays(easter, -2), 'Good Friday');
  if (division !== 'scotland') days.set(addDays(easter, 1), 'Easter Monday');
  days.set(nthWeekday(year, 5, 1, 1), 'Early May bank holiday');
  days.set(nthWeekday(year, 5, 1, -1), 'Spring bank holiday');
  days.set(division === 'scotland' ? nthWeekday(year, 8, 1, 1) : nthWeekday(year, 8, 1, -1), 'Summer bank holiday');
  for (const [divs, drop, add, name] of UK_ONE_OFFS) {
    if (!divs.includes(division)) continue;
    if (drop && drop.startsWith(String(year))) days.delete(drop);
    if (add.startsWith(String(year))) days.set(add, name);
  }
  return days;
}

// US federal (5 U.S.C. 6103): Saturday holidays are observed on Friday, Sunday holidays on Monday.
function usObserved(date) {
  const d = dayOfWeek(date);
  return d === 6 ? addDays(date, -1) : d === 0 ? addDays(date, 1) : date;
}
function usFederal(year) {
  const days = new Map();
  const add = (date, name) => days.set(date, name);
  const fixed = (y, m, d, name) => {
    const actual = ymd(y, m, d);
    const obs = usObserved(actual);
    if (obs.startsWith(String(year))) add(obs, obs === actual ? name : `${name} (observed)`);
  };
  fixed(year, 1, 1, "New Year's Day");
  fixed(year + 1, 1, 1, "New Year's Day"); // 1 Jan on a Saturday is observed on 31 Dec of the year before
  add(nthWeekday(year, 1, 1, 3), 'Birthday of Martin Luther King, Jr.');
  add(nthWeekday(year, 2, 1, 3), "Washington's Birthday");
  add(nthWeekday(year, 5, 1, -1), 'Memorial Day');
  if (year >= 2021) fixed(year, 6, 19, 'Juneteenth National Independence Day');
  fixed(year, 7, 4, 'Independence Day');
  add(nthWeekday(year, 9, 1, 1), 'Labor Day');
  add(nthWeekday(year, 10, 1, 2), 'Columbus Day');
  fixed(year, 11, 11, 'Veterans Day');
  add(nthWeekday(year, 11, 4, 4), 'Thanksgiving Day');
  fixed(year, 12, 25, 'Christmas Day');
  return days;
}

// Germany, nationwide holidays only (state holidays vary; add them as closures in Settings).
function deFederal(year) {
  const e = easterSunday(year);
  return new Map([
    [ymd(year, 1, 1), 'Neujahr'],
    [addDays(e, -2), 'Karfreitag'],
    [addDays(e, 1), 'Ostermontag'],
    [ymd(year, 5, 1), 'Tag der Arbeit'],
    [addDays(e, 39), 'Christi Himmelfahrt'],
    [addDays(e, 50), 'Pfingstmontag'],
    [ymd(year, 10, 3), 'Tag der Deutschen Einheit'],
    [ymd(year, 12, 25), '1. Weihnachtstag'],
    [ymd(year, 12, 26), '2. Weihnachtstag'],
  ]);
}

export const CALENDARS = {
  'england-and-wales': { label: 'England and Wales bank holidays' },
  scotland: { label: 'Scotland bank holidays' },
  'northern-ireland': { label: 'Northern Ireland bank holidays' },
  'uk-any': { label: 'Bank holidays in any part of the UK' },
  'us-federal': { label: 'US federal holidays' },
  'de-federal': { label: 'German nationwide public holidays' },
};

const cache = new Map();
/** Map of date → holiday name for one calendar and year. */
export function holidaysFor(calendar, year) {
  const key = `${calendar}:${year}`;
  if (cache.has(key)) return cache.get(key);
  let days;
  if (calendar === 'uk-any') {
    days = new Map();
    for (const div of ['england-and-wales', 'scotland', 'northern-ireland']) {
      for (const [d, n] of ukDivision(div, year)) if (!days.has(d)) days.set(d, n);
    }
  } else if (calendar in { 'england-and-wales': 1, scotland: 1, 'northern-ireland': 1 }) days = ukDivision(calendar, year);
  else if (calendar === 'us-federal') days = usFederal(year);
  else if (calendar === 'de-federal') days = deFederal(year);
  else throw new Error(`Unknown holiday calendar: ${calendar}`);
  const sorted = new Map([...days].sort(([a], [b]) => (a < b ? -1 : 1)));
  cache.set(key, sorted);
  return sorted;
}

/** Name of the holiday on a date, or null. `closures` are extra non-working dates (office closures) with optional names. */
export function holidayName(calendar, date, closures = []) {
  const extra = closures.find((c) => (typeof c === 'string' ? c : c.date) === date);
  if (extra) return typeof extra === 'string' ? 'Office closure' : extra.name || 'Office closure';
  return holidaysFor(calendar, Number(date.slice(0, 4))).get(date) ?? null;
}

/** Predicate: is `date` a working day (not a weekend, holiday or closure)? */
export function workingDayTest(calendar, closures = []) {
  const closed = new Set(closures.map((c) => (typeof c === 'string' ? c : c.date)));
  return (date) => !isWeekend(date) && !closed.has(date) && !holidaysFor(calendar, Number(date.slice(0, 4))).has(date);
}

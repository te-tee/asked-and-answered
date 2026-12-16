// Calendar dates as plain "YYYY-MM-DD" strings. All arithmetic is done in UTC so a date never shifts with the
// server's time zone. Pure: shared by the Forge backend, the tests and the browser sandbox.

const DAY = 864e5;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s) {
  if (typeof s !== 'string' || !ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function assertDate(s, what = 'date') {
  if (!isIsoDate(s)) throw Object.assign(new Error(`Invalid ${what}: expected YYYY-MM-DD, got ${JSON.stringify(s)}`), { user: true });
  return s;
}

const toMs = (s) => Date.parse(`${s}T00:00:00Z`);
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (s, n) => fromMs(toMs(s) + n * DAY);
export const dayOfWeek = (s) => new Date(toMs(s)).getUTCDay(); // 0 = Sunday
export const isWeekend = (s) => {
  const d = dayOfWeek(s);
  return d === 0 || d === 6;
};
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);
export const ymd = (y, m, d) => fromMs(Date.UTC(y, m - 1, d));
export const yearOf = (s) => Number(s.slice(0, 4));
export const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const minDate = (a, b) => (a <= b ? a : b);
export const maxDate = (a, b) => (a >= b ? a : b);

/** Add calendar months; a day that doesn't exist in the target month becomes that month's last day (31 Jan + 1 = 28/29 Feb). */
export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return ymd(first.getUTCFullYear(), first.getUTCMonth() + 1, Math.min(d, last));
}

/** nth (1-based) weekday of a month; n = -1 for the last one. weekday: 0 = Sunday … 6 = Saturday. */
export function nthWeekday(year, month, weekday, n) {
  if (n > 0) {
    const first = ymd(year, month, 1);
    const offset = (weekday - dayOfWeek(first) + 7) % 7;
    return addDays(first, offset + (n - 1) * 7);
  }
  const last = addDays(ymd(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1), -1);
  const back = (dayOfWeek(last) - weekday + 7) % 7;
  return addDays(last, -back);
}

/** Western (Gregorian) Easter Sunday, anonymous Gregorian algorithm. */
export function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

/** Today's date in an IANA time zone (the records team's, not the server's). */
export function todayIn(timeZone = 'UTC', now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Mon 3 Mar 2026" (or without the year when `year` is false). */
export function formatDate(s, { weekday = false, year = true } = {}) {
  if (!isIsoDate(s)) return '';
  const [y, m, d] = s.split('-').map(Number);
  return `${weekday ? `${WEEKDAYS[dayOfWeek(s)]} ` : ''}${d} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`;
}

import { findMatches } from './matcher.js';

// Likely soon: subjects that come back at the same time every year. A subject asked around this date last year that
// had also been asked around the same date the year before is likely to be asked again in the next few weeks, so the
// team can publish this year's figures before the requests arrive.
//
// The rule is fixed before testing (docs/proof/SEASONS.md): a year apart means 365 days give or take TOLERANCE, and
// "the next few weeks" is AHEAD days. On Barnet's and Camden's real logs, subjects picked this way were asked again
// on time several times as often as other subjects asked a year earlier.

export const SEASON = { ahead: 56, tolerance: 45, year: 365 };
const KINDS = new Set(['same', 'partial', 'period']);
const DAY = 86_400_000;
const t = (iso) => Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const days = (a, b) => Math.round((t(b) - t(a)) / DAY);

/**
 * @param index   buildIndex() of every request so far (only requests received up to `today` are used)
 * @returns [{ key, title, expected, asked: [dates, oldest first], source: { key, title, published } | null }] soonest first
 */
export function likelySoon(index, { today, ahead = SEASON.ahead, tolerance = SEASON.tolerance, limit = 5 } = {}) {
  const Y = SEASON.year;
  const past = (d) => d.received && d.received <= today;
  // last year's asks whose anniversary falls between a fortnight ago and `ahead` days from now
  const anchors = index.items
    .filter((d) => past(d))
    .map((d) => ({ d, until: days(today, iso(t(d.received) + Y * DAY)) }))
    .filter(({ until }) => until >= -14 && until <= ahead)
    .sort((a, b) => a.until - b.until);
  const out = [];
  const taken = new Set();
  for (const { d: a } of anchors) {
    if (taken.has(a.key)) continue;
    const related = findMatches(index, a, { filter: past, limit: 40 }).filter((m) => KINDS.has(m.kind));
    for (const m of related) taken.add(m.key);
    const gap = (m) => days(m.received ?? index.byKey.get(m.key).received, a.received);
    const yearBefore = related.filter((m) => Math.abs(gap(m) - Y) <= tolerance);
    if (!yearBefore.length) continue;
    // already asked this time round: nothing to get ahead of
    if (related.some((m) => -gap(m) >= Y - tolerance)) continue;
    const expected = iso(t(a.received) + Y * DAY);
    const asked = [...new Set([a.received, ...related.map((m) => index.byKey.get(m.key).received)])].sort();
    const answered = [a, ...related.map((m) => index.byKey.get(m.key))].filter((x) => x.release).sort((x, y) => String(y.received).localeCompare(String(x.received)));
    const src = answered.find((x) => x.published?.url) ?? answered[0] ?? null;
    out.push({ key: a.key, title: a.title, expected, asked, source: src ? { key: src.key, title: src.title, published: src.published?.url ? { url: src.published.url, title: src.published.title ?? null } : null } : null });
    if (out.length >= limit) break;
  }
  return out;
}

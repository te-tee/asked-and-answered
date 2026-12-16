import { getConfig } from './store.js';
import { loadRecords, assertProjectKey } from './corpus.js';
import { replay } from './engine/replay.js';
import { today as todayFor } from './now.js';
import { addDays } from './engine/dates.js';

// The proof page: replay the project's own history as of each request's arrival. Read as the user.
const MAX = 1500;

export async function proof(projectKey, { months = null } = {}) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const records = await loadRecords(key, config);
  const today = todayFor(config.timeZone);
  const from = months ? addDays(today, -Math.round(months * 30.44)) : null;
  const r = replay(records.slice(-MAX), { from, ruleOfThree: config.ruleOfThree });
  const demo = records.some((x) => x.doc?.demo);
  const { pairs, ...rest } = r;
  return {
    projectKey: key,
    today,
    demo,
    truncated: records.length > MAX,
    ...rest,
    // the timeline the page draws: one dot per request, coloured by what was known when it arrived
    timeline: pairs.map((p) => ({ key: p.key, received: p.received, kind: p.best?.kind ?? null, source: p.best?.key ?? null })),
    buckets: buckets(pairs),
  };
}

/**
 * Requests per month (per quarter past two years), split by what was known when each arrived: answered before in
 * full, in part, or not at all. Empty periods between the first and last request are kept so gaps show as gaps.
 */
export function buckets(pairs) {
  if (!pairs.length) return { unit: 'month', rows: [] };
  const ym = (d) => [Number(d.slice(0, 4)), Number(d.slice(5, 7))];
  const [y0, m0] = ym(pairs[0].received);
  const [y1, m1] = ym(pairs.at(-1).received);
  const months = (y1 - y0) * 12 + (m1 - m0) + 1;
  const unit = months > 24 ? 'quarter' : 'month';
  const idOf = (d) => {
    const [y, m] = ym(d);
    return unit === 'quarter' ? `${y}-Q${Math.ceil(m / 3)}` : `${y}-${String(m).padStart(2, '0')}`;
  };
  const rows = [];
  const seen = new Map();
  for (let i = 0; i < months; i++) {
    const y = y0 + Math.floor((m0 - 1 + i) / 12);
    const m = ((m0 - 1 + i) % 12) + 1;
    const id = idOf(`${y}-${String(m).padStart(2, '0')}-01`);
    if (seen.has(id)) continue;
    const row = { id, same: 0, partial: 0, other: 0 };
    seen.set(id, row);
    rows.push(row);
  }
  for (const p of pairs) {
    const row = seen.get(idOf(p.received));
    const k = p.best?.kind;
    row[k === 'same' || k === 'partial' ? k : 'other']++;
  }
  return { unit, rows };
}

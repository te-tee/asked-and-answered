import { kv } from './data/kvs.js';
import { aiStatus, checkTitles } from './ai.js';
import PAIRS from './proof/recheck-pairs.js';

// Settings > Check the proof with Claude: the app's own AI check, run on the 300 published judged pairs (titles and
// dates only, as the judge saw them). A few pairs per call, so each call stays well inside Forge's time limit; the
// admin page calls again until all are done. The result says how often Claude agrees with the published judgements,
// and how often a match is right when the matcher and Claude both say it is.

// v2: the first version sent the officer's check, which needs an answer's text, so it turned every pair down; its
// results are left behind rather than mixed in
const KEY = 'proof-recheck-v2';
const PER_CALL = 3;

const useful = (verdict) => verdict === 'same' || verdict === 'partial';
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);

/** Agreement and precision from the results so far. */
export function summarize(results, pairs = PAIRS) {
  const checked = pairs.filter((p) => results[p.id]);
  // "unclear" is Claude's can't tell: counted, and left out of the shares, as in the blind judging
  const done = checked.filter((p) => results[p.id].verdict !== 'unclear');
  const agree = done.filter((p) => useful(results[p.id].verdict) === p.judged).length;
  const claudeYes = done.filter((p) => useful(results[p.id].verdict));
  const both = claudeYes.filter((p) => p.judged).length;
  const matcher = done.filter((p) => p.judged).length;
  const by = (council) => {
    const list = done.filter((p) => p.council === council);
    const yes = list.filter((p) => useful(results[p.id].verdict));
    return { pairs: list.length, matcherRight: list.filter((p) => p.judged).length, claudeSaysUseful: yes.length, bothRight: yes.filter((p) => p.judged).length };
  };
  return {
    total: pairs.length,
    done: checked.length,
    unclear: checked.length - done.length,
    judged: done.length,
    agree,
    agreeShare: pct(agree, done.length),
    // every pair was a match the matcher suggested, so its precision is the share judged useful
    matcherPrecision: pct(matcher, done.length),
    claudeSaysUseful: claudeYes.length,
    bothPrecision: pct(both, claudeYes.length),
    barnet: by('barnet'),
    camden: by('camden'),
  };
}

export async function recheckStatus() {
  const s = (await kv.get(KEY)) ?? { results: {}, failed: {} };
  const ai = await aiStatus();
  return { ai: { available: ai.available, model: ai.model ?? null, reason: ai.reason ?? null }, startedAt: s.startedAt ?? null, finishedAt: s.finishedAt ?? null, summary: summarize(s.results), failed: Object.keys(s.failed ?? {}).length };
}

/** Check the next few pairs. restart: start over. */
export async function recheckNext({ restart = false } = {}) {
  let s = restart ? null : await kv.get(KEY);
  s ??= { startedAt: new Date().toISOString(), results: {}, failed: {} };
  const todo = PAIRS.filter((p) => !s.results[p.id] && (s.failed[p.id] ?? 0) < 2).slice(0, PER_CALL);
  for (const p of todo) {
    const r = await checkTitles({ newTitle: p.newTitle, received: p.received, earlierTitle: p.earlierTitle, answered: p.answered }).catch(() => null);
    if (r) s.results[p.id] = { verdict: r.verdict, reason: String(r.reason ?? '').slice(0, 140), model: r.model };
    else s.failed[p.id] = (s.failed[p.id] ?? 0) + 1;
  }
  if (!PAIRS.some((p) => !s.results[p.id] && (s.failed[p.id] ?? 0) < 2)) s.finishedAt ??= new Date().toISOString();
  await kv.set(KEY, s);
  return { ...(await recheckStatus()), last: todo.map((p) => p.id) };
}

/** Every result, for the proof page: id, the judge's label, Claude's verdict and reason. */
export async function recheckExport() {
  const s = (await kv.get(KEY)) ?? { results: {} };
  return PAIRS.filter((p) => s.results[p.id]).map((p) => ({ id: p.id, blind: p.blind, council: p.council, judged: p.judged ? 'useful' : 'not useful', claude: s.results[p.id].verdict, reason: s.results[p.id].reason }));
}

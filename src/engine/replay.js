import { buildIndex, findMatches } from './matcher.js';
import { roundRobinGroups, repeatClusters } from './groups.js';

// The as-of replay: walk the requests in the order they arrived and, for each one, ask Asked & Answered only what it
// could have known that day: requests answered *before* it was received. No later answer, no later publication.
//
// Word weights (IDF) come from every request's title and text, which says nothing about how anything was answered;
// the methodology note in docs/proof/ says so. Everything else is strictly as of the request's received date.

const answeredOn = (r) => (r.release ? r.release.answeredAt ?? r.resolved ?? null : null);
const usable = (r) => !!r.release && r.release.outcome !== 'refused' && r.release.outcome !== 'not-held';
const byReceived = (a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : String(a.key).localeCompare(String(b.key), undefined, { numeric: true }));

/**
 * @param records   [{ key, title, text, received, release?: { outcome, answeredAt }, resolved?, published?: { at } }]
 * @param opts.from only report requests received on or after this date (earlier ones still count as history)
 * @param opts.ruleOfThree  asks before a subject counts as "should have been published"
 * @returns { requests, matched, byKind, pairs, roundRobins, repeats, pointToPublished, afterThird, examples }
 */
export function replay(records, { from = null, ruleOfThree = 3, examples = 8 } = {}) {
  const index = buildIndex(records.filter((r) => r.received));
  const items = [...index.items].sort(byReceived);
  const pairs = [];
  for (const q of items) {
    if (from && q.received < from) continue;
    const known = (d) => {
      const on = answeredOn(d);
      return usable(d) && on && on < q.received;
    };
    const [best] = findMatches(index, q, { filter: known, limit: 1 });
    pairs.push({
      key: q.key,
      title: q.title,
      received: q.received,
      best: best ? {
        key: best.key,
        title: best.title,
        kind: best.kind,
        score: best.score,
        answeredOn: answeredOn(index.byKey.get(best.key)),
        // only counts if the earlier answer was already on the disclosure log when this request arrived
        publishedThen: !!(best.published?.at && String(best.published.at).slice(0, 10) < q.received),
      } : null,
    });
  }
  const reported = pairs.length;
  const byKind = { same: 0, partial: 0, period: 0, related: 0, none: 0 };
  for (const p of pairs) byKind[p.best?.kind ?? 'none']++;
  const matched = byKind.same + byKind.partial;

  // Round-robins: near-identical requests within three weeks, as the desk would have seen them arrive.
  const rr = roundRobinGroups(index, { open: () => true });
  const inWindow = (k) => !from || index.byKey.get(k).received >= from;
  const roundRobins = rr.filter((g) => g.members.some((m) => inWindow(m.key)));

  // Rule of three: for each repeated subject, when it reached its third distinct ask, and how many asks came after.
  const clusters = repeatClusters(index, { rr });
  const rrOf = new Map();
  for (const g of rr) for (const m of g.members) rrOf.set(m.key, g.lead);
  const repeats = clusters
    .map((c) => {
      const seen = new Set();
      let third = null;
      const after = [];
      for (const k of c.keys) {
        const id = rrOf.get(k) ?? k;
        if (third) {
          if (inWindow(k)) after.push(k);
          continue;
        }
        seen.add(id);
        if (seen.size >= ruleOfThree) third = index.byKey.get(k).received;
      }
      return third ? { title: c.title, count: c.count, keys: c.keys, thirdAsk: third, askedAfterThird: after } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.askedAfterThird.length - a.askedAfterThird.length || b.count - a.count);
  const afterThird = repeats.reduce((n, r) => n + r.askedAfterThird.length, 0);

  return {
    requests: reported,
    history: items.length,
    from,
    matched,
    matchedShare: reported ? Math.round((matched / reported) * 1000) / 10 : 0,
    byKind,
    pointToPublished: pairs.filter((p) => p.best?.publishedThen && ['same', 'partial'].includes(p.best.kind)).length,
    roundRobins: { groups: roundRobins.length, requests: roundRobins.reduce((n, g) => n + g.size, 0), largest: roundRobins[0]?.size ?? 0 },
    repeats: { subjects: repeats.length, afterThird, top: repeats.slice(0, 10).map((r) => ({ title: r.title, count: r.count, thirdAsk: r.thirdAsk, askedAfterThird: r.askedAfterThird.length })) },
    // one example per round-robin, so a campaign of twelve doesn't fill the list
    examples: pairs
      .filter((p) => p.best && ['same', 'partial'].includes(p.best.kind))
      .sort((a, b) => b.best.score - a.best.score || (a.received < b.received ? 1 : -1))
      .filter(((seen) => (p) => {
        const g = rrOf.get(p.key);
        if (!g) return true;
        if (seen.has(g)) return false;
        seen.add(g);
        return true;
      })(new Set()))
      .slice(0, examples),
    pairs,
  };
}

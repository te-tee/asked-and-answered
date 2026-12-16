import { compare, THRESHOLDS } from './matcher.js';
import { daysBetween } from './dates.js';

// Two patterns a records desk sees every week:
//   Round-robin: the same request, word for word or nearly, arriving from several requesters within days (a journalist
//   network or campaign writing to many bodies). Answer once, send to all.
//   Repeats (US FOIA "rule of three"): the same records asked for again and again over months. Publish them once,
//   and point every later request at the published answer.

export const ROUND_ROBIN_MIN = 0.62;

class UnionFind {
  constructor(keys) {
    this.p = new Map(keys.map((k) => [k, k]));
  }
  find(k) {
    let r = k;
    while (this.p.get(r) !== r) r = this.p.get(r);
    this.p.set(k, r);
    return r;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.p.set(rb, ra);
  }
}

const byReceived = (a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : String(a.key).localeCompare(String(b.key), undefined, { numeric: true }));

/**
 * Open requests that arrived close together and read alike.
 * @returns [{ lead, members: [{ key, title, received, requester, score }], size, title }]
 */
export function roundRobinGroups(index, { open = (it) => it.open, days = 21, min = ROUND_ROBIN_MIN } = {}) {
  const items = index.items.filter(open).sort(byReceived);
  const uf = new UnionFind(items.map((i) => i.key));
  const best = new Map();
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (Math.abs(daysBetween(items[i].received, items[j].received)) > days) continue;
      const c = compare(index, items[i], items[j]);
      if (c.score >= min && c.period !== 'other') {
        uf.union(items[i].key, items[j].key);
        for (const k of [items[i].key, items[j].key]) best.set(k, Math.max(best.get(k) ?? 0, c.score));
      }
    }
  }
  const groups = new Map();
  for (const it of items) {
    const r = uf.find(it.key);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(it);
  }
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => {
      const sorted = g.sort(byReceived);
      const lead = sorted.find((x) => x.groupLead) ?? sorted[0];
      return {
        lead: lead.key,
        title: lead.title,
        size: g.length,
        requesters: new Set(g.map((x) => x.requester?.name ?? x.key)).size,
        firstReceived: sorted[0].received,
        lastReceived: sorted.at(-1).received,
        members: sorted.map((x) => ({ key: x.key, title: x.title, received: x.received, requester: x.requester ?? null, score: Math.round((best.get(x.key) ?? 0) * 100) / 100 })),
      };
    })
    .sort((a, b) => b.size - a.size || (a.firstReceived < b.firstReceived ? 1 : -1));
}

/**
 * Subjects asked for again and again: clusters of requests (open or answered) that match at "same" strength and
 * period. Round-robin copies count once per requester, so one campaign doesn't trip the publish prompt by itself.
 * @returns [{ keys, count, published, answered, latest, title, lead }]
 */
export function repeatClusters(index, { min = THRESHOLDS.same, rr = [] } = {}) {
  const items = [...index.items].sort(byReceived);
  const uf = new UnionFind(items.map((i) => i.key));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const c = compare(index, items[i], items[j]);
      if (c.score >= min && (c.period === 'same' || c.period === 'unstated')) uf.union(items[i].key, items[j].key);
    }
  }
  const rrOf = new Map();
  for (const g of rr) for (const m of g.members) rrOf.set(m.key, g.lead);
  const clusters = new Map();
  for (const it of items) {
    const r = uf.find(it.key);
    if (!clusters.has(r)) clusters.set(r, []);
    clusters.get(r).push(it);
  }
  return [...clusters.values()]
    .filter((c) => c.length > 1)
    .map((c) => {
      const sorted = c.sort(byReceived);
      // a round-robin group counts as one request
      const distinct = new Set(sorted.map((x) => x.group ?? rrOf.get(x.key) ?? x.key));
      const published = sorted.find((x) => x.published?.url)?.published ?? null;
      const answered = sorted.filter((x) => x.release && x.release.outcome !== 'refused' && x.release.outcome !== 'not-held');
      const source = answered.find((x) => !x.answeredFrom) ?? answered[0] ?? null;
      return {
        keys: sorted.map((x) => x.key),
        count: distinct.size,
        published,
        answeredKeys: answered.map((x) => x.key),
        source: source?.key ?? null,
        title: (source ?? sorted[0]).title,
        first: sorted[0].received,
        latest: sorted.at(-1).received,
      };
    })
    .sort((a, b) => b.count - a.count || (a.latest < b.latest ? 1 : -1));
}

/**
 * How many times a request's subject had been asked by the time it arrived (itself included), counting a
 * round-robin group once. `rr` as for repeatClusters.
 */
export function askedCount(clusters, key, { rr = [], byKey } = {}) {
  const c = clusters.find((x) => x.keys.includes(key));
  if (!c) return { count: 1, cluster: null };
  const rrOf = new Map();
  for (const g of rr) for (const m of g.members) rrOf.set(m.key, g.lead);
  const received = byKey?.get(key)?.received;
  const upTo = c.keys.filter((k) => !received || !byKey?.get(k) || byKey.get(k).received <= received);
  const count = new Set(upTo.map((k) => byKey?.get(k)?.group ?? rrOf.get(k) ?? k)).size;
  return { count, cluster: c };
}

/** Clusters that crossed the publish threshold but have no published answer yet. */
export function publishCandidates(clusters, threshold = 3) {
  return clusters.filter((c) => c.count >= threshold && !c.published && c.answeredKeys.length);
}

// The repeat map: every request on a timeline, grouped into the subjects people keep asking about, with a thread from
// each repeat back to the earlier answer that already covered it. Built from the as-of replay, so a thread only exists
// if that answer had been given before the repeat arrived.

const ANSWERED_BEFORE = new Set(['same', 'partial']);
const LINKS = new Set(['same', 'partial', 'period']);

class UnionFind {
  constructor(keys) {
    this.p = new Map(keys.map((k) => [k, k]));
  }
  find(k) {
    let r = k;
    while (this.p.get(r) !== r) r = this.p.get(r);
    let c = k;
    while (this.p.get(c) !== r) {
      const n = this.p.get(c);
      this.p.set(c, r);
      c = n;
    }
    return r;
  }
  union(a, b) {
    if (!this.p.has(a) || !this.p.has(b)) return;
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.p.set(ra, rb);
  }
}

const usable = (r) => !!r?.release && r.release.outcome !== 'refused' && r.release.outcome !== 'not-held';
const monthId = (d) => d.slice(0, 7);

/** Month starts from the first request's month to the last one's, for the axis. */
export function monthTicks(from, to) {
  if (!from || !to) return [];
  const out = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const end = monthId(to);
  for (let i = 0; i < 240; i++) {
    const id = `${y}-${String(m).padStart(2, '0')}`;
    out.push(`${id}-01`);
    if (id >= end) break;
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

/**
 * @param records  the project's requests (corpus records)
 * @param rep      replay(records) result: pairs, clusters, rrGroups, matched, requests
 * @param opts.lanes            how many subjects get their own row
 * @param opts.hoursPerRequest  officer time one request takes, for the estimate
 * @param opts.ruleOfThree      asks before a subject should be on the disclosure log
 */
export function repeatMap(records, rep, { lanes = 8, hoursPerRequest = 5.35, ruleOfThree = 3 } = {}) {
  const byKey = new Map(records.map((r) => [r.key, r]));
  const pairs = rep.pairs ?? [];
  const keys = pairs.map((p) => p.key);
  const uf = new UnionFind(keys);
  for (const p of pairs) if (p.best && LINKS.has(p.best.kind)) uf.union(p.key, p.best.key);
  for (const c of rep.clusters ?? []) for (const k of c.keys.slice(1)) uf.union(c.keys[0], k);
  for (const g of rep.rrGroups ?? []) for (const m of g.members) uf.union(g.lead, m.key);

  const rrOf = new Map();
  for (const g of rep.rrGroups ?? []) for (const m of g.members) rrOf.set(m.key, { lead: g.lead, size: g.size });

  // families of requests about the same subject
  const fams = new Map();
  for (const p of pairs) {
    const r = uf.find(p.key);
    if (!fams.has(r)) fams.set(r, []);
    fams.get(r).push(p);
  }
  const sources = new Set(pairs.filter((p) => p.best && ANSWERED_BEFORE.has(p.best.kind)).map((p) => p.best.key));

  const families = [...fams.values()].map((members) => {
    // a round-robin counts once: it's one question sent by a campaign
    const asks = new Set(members.map((m) => byKey.get(m.key)?.group ?? rrOf.get(m.key)?.lead ?? m.key)).size;
    const answered = members.filter((m) => usable(byKey.get(m.key)));
    const first = answered[0] ?? null;
    const published = members.map((m) => byKey.get(m.key)?.published).find((x) => x?.url) ?? null;
    const repeatsAnswered = members.filter((m) => m.best && ANSWERED_BEFORE.has(m.best.kind)).length;
    const titleFrom = (first && byKey.get(first.key)) ?? byKey.get(members[0].key);
    return {
      id: members[0].key,
      title: titleFrom?.title ?? members[0].title,
      keys: members.map((m) => m.key),
      requests: members.length,
      asks,
      firstAnswer: first?.key ?? null,
      firstReceived: members[0].received,
      latest: members.at(-1).received,
      repeatsAnswered,
      open: members.filter((m) => byKey.get(m.key)?.open).length,
      published: published ? { url: published.url, title: published.title ?? null } : null,
      shouldPublish: !published && !!first && asks >= ruleOfThree,
    };
  });

  const ranked = families
    .filter((f) => f.asks > 1 || f.requests > 1)
    .sort((a, b) => b.asks - a.asks || b.requests - a.requests || (a.latest < b.latest ? 1 : -1));
  const shown = ranked.slice(0, lanes);
  const laneOf = new Map();
  shown.forEach((f, i) => f.keys.forEach((k) => laneOf.set(k, i)));

  const dots = pairs.map((p) => {
    const r = byKey.get(p.key);
    const lane = laneOf.has(p.key) ? laneOf.get(p.key) : -1;
    let kind;
    if (p.best && ANSWERED_BEFORE.has(p.best.kind)) kind = p.best.kind;
    else if (sources.has(p.key)) kind = 'first';
    else if (r?.open) kind = 'open';
    else kind = 'new';
    return {
      key: p.key,
      title: p.title,
      received: p.received,
      lane,
      kind,
      source: p.best && ANSWERED_BEFORE.has(p.best.kind) ? p.best.key : null,
      sourceKind: p.best?.kind ?? null,
      open: !!r?.open,
      roundRobin: rrOf.get(p.key) ?? null,
    };
  });

  // a thread for every repeat that an earlier answer covered, drawn inside its subject's row
  const threads = dots
    .filter((d) => d.source && d.lane >= 0 && laneOf.get(d.source) === d.lane)
    .map((d) => ({ from: d.source, to: d.key, kind: d.kind, lane: d.lane }));

  const from = pairs[0]?.received ?? null;
  const to = pairs.at(-1)?.received ?? null;
  const matched = rep.matched ?? dots.filter((d) => ANSWERED_BEFORE.has(d.kind)).length;
  const requests = rep.requests ?? pairs.length;
  return {
    from,
    to,
    ticks: monthTicks(from, to),
    headline: {
      requests,
      matched,
      share: requests ? Math.round((matched / requests) * 100) : 0,
      hoursPerRequest,
      hours: Math.round(matched * hoursPerRequest),
      subjects: ranked.length,
      askedThrice: ranked.filter((f) => f.asks >= ruleOfThree).length,
      unpublished: ranked.filter((f) => f.shouldPublish).length,
    },
    lanes: shown,
    others: { requests: dots.filter((d) => d.lane < 0).length, subjects: Math.max(0, ranked.length - shown.length) },
    dots,
    threads,
  };
}

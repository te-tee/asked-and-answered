import { concepts, bigrams, yearsIn, monthsIn, refsIn, MONEY_CONCEPTS, highlight, formatYears, partPeriodIn, asksLatest } from './text.js';

// "Asked before" matching. Each request becomes a weighted bag of concepts (title counts double); two requests are
// compared by cosine similarity of their TF-IDF vectors, plus a small bonus when they share word pairs. Years are
// compared separately so "consultant spend 2025" against "consultant spend 2024" reads as the same question for a
// different period, not as the same request. Matching only ever suggests: the officer sees the shared words and decides.

export const THRESHOLDS = {
  same: 0.5, // same subject, same (or unstated) period: the earlier answer may answer this one
  period: 0.42, // same subject, different period: reuse the approach, not the documents
  related: 0.22, // worth a look
};

export const KIND_LABEL = {
  same: 'Answered before',
  partial: 'Partly answered',
  period: 'Same question, other years',
  related: 'Related',
};

const TITLE_WEIGHT = 2;
const MONEY_WEIGHT = 1.3;

// Each title concept with how many words it stands for: a phrase folded to one concept ("parking fines" -> pcn,
// "fly-tipping") counts as two words of evidence, a single word as one.
function titleMass(list) {
  const m = new Map();
  for (const { c, phrase } of list) m.set(c, Math.max(m.get(c) ?? 0, phrase ? 2 : 1));
  return m;
}

/** Turn one request into what matching needs. */
export function prepare(r) {
  const title = String(r.title ?? '');
  const text = String(r.text ?? '');
  const tc = concepts(title);
  const bc = concepts(text);
  const tf = new Map();
  const surface = new Map();
  const add = (list, w) => {
    for (const { c, w: word } of list) {
      tf.set(c, (tf.get(c) ?? 0) + w);
      if (!surface.has(c)) surface.set(c, new Set());
      surface.get(c).add(word);
    }
  };
  add(tc, TITLE_WEIGHT);
  add(bc, 1);
  return { ...r, title, text, tf, surface, tc: titleMass(tc), bi: new Set([...bigrams(tc), ...bigrams(bc)]), years: yearsIn(`${title} ${text}`), months: monthsIn(`${title} ${text}`), refs: refsIn(title) };
}

/** Index a corpus of prepared (or raw) requests. */
export function buildIndex(requests) {
  const items = requests.map((r) => (r.tf ? r : prepare(r)));
  const df = new Map();
  for (const it of items) for (const c of it.tf.keys()) df.set(c, (df.get(c) ?? 0) + 1);
  const N = items.length;
  const idf = (c) => Math.log((N + 1) / ((df.get(c) ?? 0) + 1)) + 1;
  for (const it of items) it.vec = vectorOf(it, idf);
  // concept -> positions of the requests that use it, so a search only scores requests sharing at least one concept
  // (any other request scores 0, since shared word pairs need shared concepts too)
  const postings = new Map();
  items.forEach((it, i) => {
    for (const c of it.tf.keys()) {
      if (!postings.has(c)) postings.set(c, []);
      postings.get(c).push(i);
    }
  });
  return { items, idf, N, postings, byKey: new Map(items.map((i) => [i.key, i])) };
}

/** Requests in the index that share a concept with `q`, in index order. Falls back to all of them. */
export function candidates(index, q) {
  if (!index.postings) return index.items;
  const at = new Set();
  for (const c of q.tf.keys()) for (const i of index.postings.get(c) ?? []) at.add(i);
  return [...at].sort((a, b) => a - b).map((i) => index.items[i]);
}

function vectorOf(it, idf) {
  const v = new Map();
  let norm = 0;
  for (const [c, f] of it.tf) {
    const w = (1 + Math.log(f)) * idf(c) * (MONEY_CONCEPTS.has(c) ? MONEY_WEIGHT : 1);
    v.set(c, w);
    norm += w * w;
  }
  return { v, norm: Math.sqrt(norm) || 1 };
}

/** Period relation between two year lists. */
export function periodOf(qYears, dYears) {
  if (!qYears.length || !dYears.length) return { period: 'unstated', covered: [], missing: [] };
  const d = new Set(dYears);
  const covered = qYears.filter((y) => d.has(y));
  const missing = qYears.filter((y) => !d.has(y));
  if (!covered.length) return { period: 'other', covered, missing };
  return { period: missing.length ? 'partial' : 'same', covered, missing };
}

/**
 * Period relation, by month when both requests name months. Monthly data requests ("the same query for October
 * 2024", then November) share every word and every year; on the NHS Business Services Authority's log they were most
 * of the matches an officer would not reuse. When both name months, the months decide: none in common is the same
 * question for another period, some in common is partly answered. Otherwise the years decide.
 */
export function periodBetween(q, d) {
  const byYear = periodOf(q.years ?? [], d.years ?? []);
  if (byYear.period === 'other' || !q.months?.length || !d.months?.length) return byYear;
  const byMonth = periodOf(q.months, d.months);
  return byMonth.period === 'same' ? byYear : { ...byMonth, byMonth: true };
}

/** Similarity of two prepared requests (query vector built with the index's idf). */
export function compare(index, q, d) {
  const qv = q.vec ?? vectorOf(q, index.idf);
  const dv = d.vec ?? vectorOf(d, index.idf);
  let dot = 0;
  const shared = [];
  const [small, big] = qv.v.size <= dv.v.size ? [qv.v, dv.v] : [dv.v, qv.v];
  for (const [c, w] of small) {
    const w2 = big.get(c);
    if (w2) {
      dot += w * w2;
      shared.push({ c, weight: w * w2 });
    }
  }
  const cos = dot / (qv.norm * dv.norm);
  let bi = 0;
  if (q.bi.size && d.bi.size) {
    let n = 0;
    for (const b of q.bi) if (d.bi.has(b)) n++;
    bi = n / Math.min(q.bi.size, d.bi.size);
  }
  const score = Math.min(1, cos + 0.08 * bi);
  shared.sort((a, b) => b.weight - a.weight);
  let titleShared = 0;
  const titleConcepts = [];
  if (q.tc && d.tc) for (const [c, n] of q.tc) if (d.tc.has(c)) { titleShared += Math.min(n, d.tc.get(c)); titleConcepts.push(c); }
  return { score, shared, titleShared, broad: broadTitles(index, q, d, titleConcepts, titleShared), ...periodBetween(q, d), cases: casesOf(q.refs, d.refs) };
}

/**
 * Whether two titles name the same case: 'same', 'other' (both name cases, none in common), 'one' (only one names a
 * case: a question about one planning application is not answered by a general one, nor the other way round), or
 * 'none'.
 */
export function casesOf(qRefs = [], dRefs = []) {
  if (!qRefs.length && !dRefs.length) return 'none';
  if (!qRefs.length || !dRefs.length) return 'one';
  return qRefs.some((r) => dRefs.includes(r)) ? 'same' : 'other';
}

/**
 * Whether two titles share enough to call a match "answered before". When we judged real council logs, most wrong
 * matches shared a single title word ("parking", "housing", "pension fund" asked two different ways). So a strong
 * match needs two shared title words (a folded phrase such as "parking fines" counts as two), or titles that are close to identical ("Potholes" and "Pothole information").
 * Anything weaker is shown as related, for the officer to judge. So is a match on one broad topic word with no text.
 */
export const STRONG = { minTitleShared: 2, nearIdentical: 0.85, broadShare: 0.01, minText: 40, minCorpus: 200 };
export function isStrong({ score, titleShared, broad }) {
  if (broad) return false;
  if (titleShared === undefined || score >= STRONG.nearIdentical) return true;
  return titleShared >= STRONG.minTitleShared;
}

/**
 * Titles that name only a broad topic ("Housing information" and "Housing data") look identical but say nothing about
 * what was asked: on Barnet's log, one tower of 148 such requests counted as "answered before". When neither request
 * has its own text to go on, a match on one common title word (in more than 1 in 100 requests of a log of 200 or
 * more) is only related.
 * With the request's text, as in Jira, the text decides.
 */
function broadTitles(index, q, d, titleConcepts, titleShared) {
  // a folded phrase ("parking fines") counts as two words and is specific; a small log can't say what is common
  if (titleConcepts.length !== 1 || titleShared >= STRONG.minTitleShared) return false;
  if (!index?.N || index.N < STRONG.minCorpus || !index.idf) return false;
  const hasText = (r) => String(r.text ?? '').trim().length >= STRONG.minText;
  if (hasText(q) || hasText(d)) return false;
  const df = (index.N + 1) / Math.exp(index.idf(titleConcepts[0]) - 1) - 1;
  return df / index.N > STRONG.broadShare;
}

/** Classify a comparison into what the officer sees. */
export function kindOf(cmp) {
  const { score, period, cases } = cmp;
  // a different planning application or case is at most related, however alike the titles read
  if (cases === 'other' || cases === 'one') return score >= THRESHOLDS.related ? 'related' : null;
  if (score < THRESHOLDS.related) return null;
  if (!isStrong(cmp)) return 'related';
  if (period === 'other') return score >= THRESHOLDS.period ? 'period' : 'related';
  return score >= THRESHOLDS.same ? (period === 'partial' ? 'partial' : 'same') : 'related';
}

const KIND_RANK = { same: 0, partial: 1, period: 2, related: 3 };

/**
 * Earlier requests that look like `query`, best first.
 * @param opts.filter   (item) => boolean, e.g. only answered requests, or only those released before a date
 * @param opts.limit    how many to return
 */
export function findMatches(index, query, { filter = () => true, limit = 5 } = {}) {
  const q = query.tf ? query : prepare(query);
  const out = [];
  for (const d of candidates(index, q)) {
    if (d.key && d.key === q.key) continue;
    if (!filter(d)) continue;
    const cmp = compare(index, q, d);
    let kind = kindOf(cmp);
    if (!kind) continue;
    // Same words and years, but the earlier answer stopped part way ("to date", "Jan–Jun"), or this asks for "the latest"
    // and the earlier figures were sent, not published: partly answered, never "answered before".
    let partPeriod = null;
    let stale = null;
    if (kind === 'same' || kind === 'partial') {
      partPeriod = partPeriodIn(`${d.text ?? ''} ${d.release?.summary ?? ''}`);
      if (!partPeriod && !q.years.length && !d.published) stale = asksLatest(`${q.title} ${q.text}`);
      if ((partPeriod || stale) && kind === 'same') kind = 'partial';
    }
    out.push({ item: d, kind, partPeriod, stale, ...cmp });
  }
  out.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || b.score - a.score || String(b.item.received ?? '').localeCompare(String(a.item.received ?? '')));
  return out.slice(0, limit).map((m) => explain(q, m));
}

/** What the UI and Rovo get for one match: why it matched, in the requests' own words. */
export function explain(q, m) {
  const terms = m.shared.slice(0, 8).map((s) => s.c);
  const words = (item) => [...new Set(terms.flatMap((c) => [...(item.surface.get(c) ?? [])]))];
  return {
    key: m.item.key,
    kind: m.kind,
    label: m.kind === 'period' && m.byMonth ? 'Same question, other months' : KIND_LABEL[m.kind],
    score: Math.round(m.score * 100) / 100,
    period: m.period,
    yearsAsked: m.byMonth ? q.months : q.years,
    yearsAnswered: m.byMonth ? m.item.months : m.item.years,
    yearsCovered: m.covered,
    yearsMissing: m.missing,
    partPeriod: m.partPeriod ?? null,
    stale: m.stale ?? null,
    sharedConcepts: terms,
    wordsInRequest: words(q),
    wordsInMatch: words(m.item),
    title: m.item.title,
    titleMarks: highlight(m.item.title, terms),
    queryTitleMarks: highlight(q.title, terms),
    received: m.item.received ?? null,
    release: m.item.release ?? null,
    published: m.item.published ?? null,
    status: m.item.status ?? null,
    requester: m.item.requester ?? null,
  };
}

/** One sentence on why a match matched, for Rovo and the decision log. */
export function whySentence(m) {
  const words = m.wordsInMatch.slice(0, 5).map((w) => `"${w}"`).join(', ');
  const yrs = formatYears;
  let period = '';
  if (m.period === 'same') period = ` Both ask about ${yrs(m.yearsAsked)}.`;
  else if (m.period === 'partial') period = ` The earlier answer covers ${yrs(m.yearsCovered)}; ${yrs(m.yearsMissing)} ${m.yearsMissing.length > 1 ? 'are' : 'is'} new.`;
  else if (m.period === 'other') period = ` It covered ${yrs(m.yearsAnswered)}; this asks about ${yrs(m.yearsAsked)}.`;
  return `${m.key} shares ${words} (similarity ${Math.round(m.score * 100)}%).${period}`;
}

import { recordsFromRows, guessColumns } from './csv.js';
import { findMatches } from './matcher.js';

// Other councils' published answers. A neighbour's disclosure log (a CSV it already publishes) becomes a set of
// earlier answers that are never this council's own: they show how someone else answered the same question, never a
// draft. Titles, dates, the outcome in the neighbour's words and a link to their published answer: nothing else.

export const MAX_COUNCILS = 6;
export const MAX_PER_COUNCIL = 6000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const OUTCOMES = new Set(['released', 'part-released', 'refused', 'not-held']);

export const councilId = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'council';

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const safeUrl = (u) => {
  const s = String(u ?? '').trim();
  if (s.length > 500) return null;
  try {
    const url = new URL(s);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
};

/** One answer as stored: short fields only, checked, so a crafted file can't put anything else in the app. */
export function cleanAnswer(a) {
  const title = clean(a?.title, 300);
  const answeredAt = ISO.test(String(a?.answeredAt)) ? a.answeredAt : null;
  if (!title || !answeredAt || !OUTCOMES.has(a?.outcome)) return null;
  return {
    ref: clean(a.ref, 60),
    title,
    answeredAt,
    outcome: a.outcome,
    said: clean(a.said, 120),
    url: safeUrl(a.url),
  };
}

/** A neighbour's published log (parsed CSV rows) to answers. A log with only one date uses it as the answer date. */
export function answersFromRows(rows, cols = guessColumns(rows[0] ?? [])) {
  const dated = { ...cols, received: cols.received ?? cols.answered, answered: cols.answered ?? cols.received };
  if (dated.title == null || dated.received == null) throw new Error('Choose the columns with the request title and the date it was answered.');
  const { records, skipped } = recordsFromRows(rows, dated, { max: MAX_PER_COUNCIL });
  const [, ...body] = rows;
  const saidOf = new Map();
  if (cols.outcome != null) body.forEach((r, n) => saidOf.set(cols.ref != null && String(r[cols.ref] ?? '').trim() ? String(r[cols.ref]).trim() : `row ${n + 2}`, r[cols.outcome]));
  const answers = [];
  for (const r of records) {
    if (!r.release) continue;
    const a = cleanAnswer({ ref: r.key.startsWith('row ') ? '' : r.key, title: r.title, answeredAt: r.release.answeredAt, outcome: r.release.outcome, said: saidOf.get(r.key), url: r.published?.url });
    if (a) answers.push(a);
  }
  return { answers, skipped, unanswered: records.length - answers.length };
}

/** Stored answers as matching records, keyed so they never collide with an issue key. */
export function neighbourRecords(councils) {
  const out = [];
  for (const c of councils) {
    c.answers.forEach((a, i) => out.push({
      key: `~${c.id}~${i}`,
      title: a.title,
      text: '',
      received: a.answeredAt,
      open: false,
      council: { id: c.id, name: c.name },
      release: { outcome: a.outcome, answeredAt: a.answeredAt },
      said: a.said,
      url: a.url,
      ref: a.ref,
    }));
  }
  return out;
}

export const isNeighbour = (d) => String(d?.key ?? '').startsWith('~');

/** How other councils answered this request: the closest answer from each, same or partly the same question only. */
export function elsewhere(index, q, { limit = 3 } = {}) {
  const seen = new Set();
  const out = [];
  for (const m of findMatches(index, q, { filter: isNeighbour, limit: 12 })) {
    if (m.kind !== 'same' && m.kind !== 'partial') continue;
    const d = index.byKey.get(m.key);
    if (seen.has(d.council.id)) continue;
    seen.add(d.council.id);
    out.push({ council: d.council.name, title: d.title, titleMarks: m.titleMarks, kind: m.kind, period: m.period, answeredAt: d.release.answeredAt, outcome: d.release.outcome, said: d.said || null, url: d.url || null, ref: d.ref || null });
    if (out.length === limit) break;
  }
  return out;
}

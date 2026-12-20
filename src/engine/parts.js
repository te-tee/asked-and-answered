import { findMatches, prepare } from './matcher.js';
import { yearsIn, concepts } from './text.js';
import { districtOf, OTHER } from './districts.js';

// A request is often several questions. Each one is checked on its own, so "3 of 5 answered before" can be drafted
// from earlier answers and only the new ones go to the team that holds the information. Pure: no Atlassian calls.

// Numbered or lettered items: "1.", "1)", "(1)", "a)", "(a)", at the start or after a space.
const MARKER = /(?:^|\s)(?:\((\d{1,2}|[a-h])\)|(\d{1,2})[.)]|([a-h])\))\s+/gi;
const MAX_PARTS = 8;

const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
const clean = (s) => String(s).replace(/\s+/g, ' ').trim().replace(/[;,:]\s*(and|or)?\s*$/i, '').trim();

/**
 * The separate questions in a request's text: numbered items when there are at least two in order, otherwise
 * sentences ending in "?". One question (or none found) gives [] — the request is matched whole, as before.
 */
export function splitParts(text) {
  const s = String(text ?? '').replace(/\r/g, '');
  const marks = [...s.matchAll(MARKER)].map((m) => ({ at: m.index, end: m.index + m[0].length, id: (m[1] ?? m[2] ?? m[3]).toLowerCase() }));
  // keep the run that counts up from 1 or a: "1. 2. 3." — a stray "5)" in a sentence isn't a list
  const run = [];
  for (const m of marks) {
    const want = run.length ? next(run.at(-1).id) : null;
    if (!run.length ? m.id === '1' || m.id === 'a' : m.id === want) run.push(m);
  }
  let parts = [];
  if (run.length >= 2) {
    parts = run.map((m, i) => clean(s.slice(m.end, run[i + 1]?.at ?? s.length)));
  } else {
    parts = s
      .split(/(?<=\?)\s+/)
      .map(clean)
      .filter((p) => p.endsWith('?'));
  }
  parts = parts.filter((p) => words(p) >= 3).slice(0, MAX_PARTS);
  return parts.length >= 2 ? parts : [];
}

function next(id) {
  return /\d/.test(id) ? String(Number(id) + 1) : String.fromCharCode(id.charCodeAt(0) + 1);
}

// Who usually holds the information, by the topic districts the Repeat City already uses. A suggestion with no setup:
// a council renames nothing and assigns nobody, and "Records team" means the records team finds it themselves.
export const TEAMS = {
  Housing: 'Housing',
  'Planning and building': 'Planning',
  'Social care': 'Social care',
  'Schools and children': "Children's services",
  'Roads and parking': 'Highways',
  'Environment and leisure': 'Environment',
  'Money and contracts': 'Finance',
  'Health and deaths': 'Public health',
  'Council and staff': 'Corporate services',
  'Licensing and trading': 'Licensing',
};
export const RECORDS_TEAM = 'Records team';

export function teamOf(partText, requestTitle = '') {
  // "it" and "data" are district words for IT, but in a question they're mostly "how much did it cost"
  const d = districtOf(String(partText).replace(/\b(it|its|data)\b/gi, ' '));
  if (d !== OTHER) return TEAMS[d] ?? RECORDS_TEAM;
  const t = districtOf(requestTitle);
  return t !== OTHER ? TEAMS[t] ?? RECORDS_TEAM : RECORDS_TEAM;
}

const conceptSet = (t) => new Set(concepts(String(t ?? '')).map((x) => x.c));
const COVERED = 0.6; // share of a question's words the earlier request and its answer must contain

const matchOut = (m) => ({ key: m.key, title: m.title, kind: m.kind, label: m.label, period: m.period, yearsCovered: m.yearsCovered, yearsMissing: m.yearsMissing, partPeriod: m.partPeriod, stale: m.stale, release: m.release, published: m.published });

/**
 * Each question of `request` checked against earlier answers on its own. First against the best earlier answer to
 * the whole request (does its question and answer cover this part's words?), then on its own against every earlier
 * answer. Returns null when a part view adds nothing: one question, or every part covered by the same one answer.
 * @param index    the matcher index of the project's requests
 * @param request  a request { key, title, text, received } (prepared or plain)
 * @param opts.filter  which earlier requests count (answered ones)
 * @returns null, or [{ n, text, status: 'answered'|'partly'|'new', match, team }]
 */
export function partsOf(index, request, { filter = () => true } = {}) {
  const parts = splitParts(request.text);
  if (!parts.length) return null;
  const ok = (d) => d.key !== request.key && filter(d);
  const q = request.tf ? request : prepare(request);
  const [whole] = findMatches(index, q, { filter: ok, limit: 1 });
  const src = whole && (whole.kind === 'same' || whole.kind === 'partial') ? index.byKey.get(whole.key) : null;
  const known = src ? conceptSet(`${src.title} ${src.text} ${src.release?.summary ?? ''}`) : null;
  const years = yearsIn(`${request.title ?? ''} ${request.text ?? ''}`);

  const out = parts.map((text, i) => {
    const asks = conceptSet(text);
    let best = null;
    if (known && asks.size >= 2 && [...asks].filter((c) => known.has(c)).length / asks.size >= COVERED) best = whole;
    else {
      // a part that names no year asks about the years the request names ("in 2025" said once)
      const own = yearsIn(text);
      const pq = prepare({ key: `${request.key}#${i + 1}`, title: text, text: own.length ? '' : years.join(' '), received: request.received });
      const [m] = findMatches(index, pq, { filter: ok, limit: 1 });
      if (m && (m.kind === 'same' || m.kind === 'partial')) best = m;
    }
    const status = !best ? 'new' : best.kind === 'same' ? 'answered' : 'partly';
    return { n: i + 1, text, status, match: best ? matchOut(best) : null, team: status === 'answered' ? null : teamOf(text, request.title) };
  });
  const sources = new Set(out.filter((p) => p.match).map((p) => p.match.key));
  if (!out.some((p) => p.status === 'new') && sources.size <= 1) return null;
  return out;
}

/** Counts for the desk and the verdict: "3 of 5 parts answered before". */
export function partsSummary(parts) {
  if (!parts) return null;
  const answered = parts.filter((p) => p.status === 'answered').length;
  const partly = parts.filter((p) => p.status === 'partly').length;
  const keys = [...new Set(parts.filter((p) => p.match).map((p) => p.match.key))];
  return { total: parts.length, answered, partly, new: parts.length - answered - partly, keys };
}

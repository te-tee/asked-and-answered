import { jiraApp, route } from './data/http.js';
import { getConfig } from './store.js';
import { loadRecords } from './corpus.js';
import { buildIndex, prepare, findMatches } from './engine/matcher.js';
import { splitParts } from './engine/parts.js';
import { computeClock } from './engine/clock.js';
import { lawOf } from './engine/laws.js';
import { formatDate } from './engine/dates.js';
import { today as todayFor } from './now.js';
import { loadIssue } from './service.js';

// What people on the customer portal see. Runs as the app (portal customers have no Jira access), so it only ever
// returns published answers (title, short summary, page link, date) and the clock of the request they're looking at.
// Requester details never leave Jira.

const STATS_PROP = 'asked-answered-portal';
const MIN_RELATED = 0.3; // a portal suggestion has to be close: a weak one wastes the person's time
const longDate = (d) => formatDate(d, { year: true });
const clip = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s ?? '');

/** Published answers that look like what the person is typing. Only on the information request type. */
export async function portalSuggest({ query, typeId }) {
  const config = await getConfig();
  if (!config.projectKey || !config.requestTypeId || String(typeId) !== String(config.requestTypeId)) return { enabled: false, suggestions: [] };
  const q = String(query ?? '').trim().slice(0, 1500);
  if (q.length && q.length < 4) return { enabled: true, suggestions: [] };
  // Word weights come from everything the project has been asked (so common words count for little); only published
  // answers can be suggested, and only their published details leave this function.
  const records = await loadRecords(config.projectKey, config, { client: jiraApp });
  const index = buildIndex(records);
  if (!q) return { enabled: true, suggestions: [], popular: popular(index) };
  const shape = (m) => ({
    pageId: m.published.pageId,
    title: m.title,
    url: m.published.url,
    answered: m.release?.answeredAt ? longDate(m.release.answeredAt) : null,
    summary: clip(m.release?.summary, 220),
    strong: m.kind === 'same' || m.kind === 'partial',
    years: m.yearsAnswered,
    missing: m.period === 'other' ? m.yearsAsked : m.period === 'partial' ? m.yearsMissing : [],
  });
  // Several questions at once ("1. … 2. …"): each is looked up on its own, so the person sees which are already
  // published and sends only the rest. Published answers only, as everywhere on the portal.
  const qs = splitParts(q);
  if (qs.length) {
    const parts = qs.map((text, i) => {
      const [m] = findMatches(index, prepare({ key: `__portal#${i}`, title: text, text: '' }), { filter: (d) => !!d.published?.url, limit: 1 });
      return { n: i + 1, text, answer: m && (m.kind === 'same' || m.kind === 'partial') ? shape(m) : null };
    });
    const suggestions = [...new Map(parts.filter((p) => p.answer).map((p) => [p.answer.pageId, p.answer])).values()];
    return { enabled: true, suggestions, parts };
  }
  const matches = findMatches(index, prepare({ key: '__portal', title: q, text: '' }), {
    filter: (d) => !!d.published?.url,
    limit: 5,
  })
    .filter((m) => m.kind !== 'related' || m.score >= MIN_RELATED)
    .slice(0, 3);
  return {
    enabled: true,
    suggestions: matches.map((m) => ({
      pageId: m.published.pageId,
      title: m.title,
      url: m.published.url,
      answered: m.release?.answeredAt ? longDate(m.release.answeredAt) : null,
      summary: clip(m.release?.summary, 220),
      strong: m.kind === 'same' || m.kind === 'partial',
      years: m.yearsAnswered,
      // when the person named years the answer doesn't cover, say so, so nobody reads last year's figures as this year's
      missing: m.period === 'other' ? m.yearsAsked : m.period === 'partial' ? m.yearsMissing : [],
    })),
  };
}

/**
 * Before anything is typed: the published answers people ask for most, as examples to search for. Only the titles of
 * published answers leave this function.
 */
export function popular(index, n = 3) {
  return index.items
    .filter((d) => d.published?.url)
    .map((d) => ({ title: d.title, asks: 1 + findMatches(index, d, { limit: 40 }).filter((m) => m.kind === 'same' || m.kind === 'partial').length }))
    .filter((p) => p.asks > 1)
    .sort((a, b) => b.asks - a.asks || a.title.localeCompare(b.title))
    .slice(0, n)
    .map((p) => clip(p.title, 48));
}

async function readStats() {
  try {
    // Forge app properties come back with `value` as a JSON string, not an object.
    const v = (await jiraApp.get(route`/rest/forge/1/app/properties/${STATS_PROP}`))?.value;
    return (typeof v === 'string' ? JSON.parse(v) : v) ?? {};
  } catch (e) {
    if (e.status === 404) return {};
    throw e;
  }
}

/**
 * Count what the portal showed, what people opened, and when someone said a published answer was what they needed
 * (so their request was never sent), for the numbers on the desk.
 */
const EVENTS = ['shown', 'opened', 'helped'];
export async function portalTrack({ event, pageIds = [] }) {
  if (!EVENTS.includes(event)) return { ok: false };
  const ids = (Array.isArray(pageIds) ? pageIds : []).map(String).filter((x) => /^\d{1,20}$/.test(x)).slice(0, 3);
  if (!ids.length) return { ok: false };
  const s = await readStats();
  const next = { shown: s.shown ?? 0, opened: s.opened ?? 0, helped: s.helped ?? 0, pages: { ...(s.pages ?? {}) } };
  next[event] += 1;
  for (const id of ids) {
    const p = { shown: 0, opened: 0, helped: 0, ...next.pages[id] };
    p[event] += 1;
    next.pages[id] = p;
  }
  // keep the property small: the 200 most-shown pages
  next.pages = Object.fromEntries(Object.entries(next.pages).sort((a, b) => b[1].shown - a[1].shown).slice(0, 200));
  await jiraApp.put(route`/rest/forge/1/app/properties/${STATS_PROP}`, next);
  return { ok: true };
}

export async function portalStats() {
  const s = await readStats();
  return { shown: s.shown ?? 0, opened: s.opened ?? 0, helped: s.helped ?? 0, pages: s.pages ?? {} };
}

/** The request's own clock, in words for the requester: when to expect a reply. */
export async function portalStatus({ issueKey }) {
  const config = await getConfig();
  const issue = await loadIssue(issueKey, config);
  if (!config.projectKey || issue.projectKey !== config.projectKey) return { enabled: false };
  const L = lawOf(issue.doc.law);
  if (issue.doc.release) {
    return {
      enabled: true,
      state: 'answered',
      text: `We answered on ${longDate(issue.doc.release.answeredAt)}.`,
      received: longDate(issue.doc.received),
      answered: longDate(issue.doc.release.answeredAt),
      published: issue.doc.published?.url ? { url: issue.doc.published.url, title: issue.doc.published.title } : null,
    };
  }
  const c = computeClock({ law: issue.doc.law, received: issue.doc.received, events: issue.doc.events, today: todayFor(config.timeZone), closures: config.closures });
  const text =
    c.state === 'paused'
      ? 'We are waiting for something from you before we can go on (for example a clarification). The time limit restarts when we hear back.'
      : c.state === 'overdue'
        ? `Our reply was due on ${longDate(c.dueDate)}. We are sorry it is late; you can ask us for an update in a comment here.`
        : `We aim to reply by ${longDate(c.dueDate)}, the time limit under the ${L.name}.`;
  return { enabled: true, state: c.state, text, received: longDate(issue.doc.received), due: c.dueDate ? longDate(c.dueDate) : null, daysLeft: c.state === 'running' || c.state === 'due-today' ? c.daysLeft : null, law: L.name };
}

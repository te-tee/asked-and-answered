import { getConfig } from './store.js';
import { loadCorpus, assertProjectKey } from './corpus.js';
import { assertIssueKey, loadIssue, publicConfig } from './service.js';
import { whySentence, prepare } from './engine/matcher.js';
import { findWithSecondLook, secondLookNote } from './engine/secondlook.js';
import { formatYears } from './engine/text.js';
import { askedCount, publishCandidates } from './engine/groups.js';
import { computeClock } from './engine/clock.js';
import { addDays } from './engine/dates.js';
import { today as todayFor } from './now.js';
import { portalStats } from './portal.js';
import { withNeighbours } from './neighbours.js';
import { elsewhere } from './engine/neighbours.js';
import { likelySoon } from './engine/seasons.js';
import { officerSaid, officerTally } from './engine/request.js';

// The two read models the officer works from: "Asked before" on one request, and the records desk for the project.

const answered = (r) => !r.open && !!r.release;

/** One line on the years, when they differ: what the earlier answer covers and what is new. */
export function periodNote(m) {
  if (m.partPeriod) return `The earlier answer covers only part of the period ("${m.partPeriod}"). Add the rest before sending.`;
  if (m.stale) return `This asks for the ${m.stale} figures, and the earlier answer gave figures as they were then. Check they are still current.`;
  if (m.period === 'partial') return `Covers ${formatYears(m.yearsCovered)}. ${formatYears(m.yearsMissing)} ${m.yearsMissing.length > 1 ? 'are' : 'is'} new.`;
  if (m.period === 'other') return `Answered for ${formatYears(m.yearsAnswered)}. This asks about ${formatYears(m.yearsAsked)}.`;
  return null;
}

/** Why a match matched, and which everyday words were read as official ones when only the second look found it. */
export const whyOf = (m) => [secondLookNote(m.secondLook), whySentence(m)].filter(Boolean).join(' ');

/** Strip what the UI doesn't need from a record (matching vectors, raw doc). */
function slim(r, extra = {}) {
  return {
    key: r.key,
    title: r.title,
    received: r.received,
    status: r.status,
    open: r.open,
    requester: r.requester,
    law: r.law,
    release: r.release,
    published: r.published,
    group: r.group,
    assignee: r.assignee,
    ...extra,
  };
}

/** "Asked before" for one request: earlier answers, open look-alikes, and how often the subject has been asked. */
export async function askedBefore(issueKey) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const corpus = await loadCorpus(issue.projectKey, config);
  const q = corpus.index.byKey.get(issue.key);
  if (!q) return { matches: [], roundRobin: null, asked: { count: 1 }, publish: null, corpusSize: corpus.records.length, notIndexed: true };

  // Requests answered together (an earlier round-robin) show once, as the one they were answered from.
  const seen = new Map();
  const matches = [];
  // the request's own round-robin isn't "asked before": those are the same request, answered together
  const own = q.group ?? null;
  for (const m of findWithSecondLook(corpus.index, q, { filter: (d) => answered(d) && !(own && d.group === own), limit: 15 })) {
    const g = corpus.index.byKey.get(m.key)?.group;
    if (g && seen.has(g)) {
      seen.get(g).answeredWith.push(m.key);
      continue;
    }
    const said = officerSaid(issue.doc, m.key);
    const out = {
      ...m,
      why: whyOf(m),
      answeredWith: [],
      periodNote: periodNote(m),
      officer: said === true ? 'confirmed' : said === false ? 'not-same' : null,
      // an officer said it isn't the same question: it stays visible, but only as related, and nothing drafts from it
      ...(said === false ? { kind: 'related', label: 'Not the same: an officer checked', matchedAs: m.kind } : {}),
    };
    if (g) seen.set(g, out);
    matches.push(out);
    if (matches.length === 5) break;
  }
  // what an officer turned down goes after everything else
  matches.sort((a, b) => (a.officer === 'not-same') - (b.officer === 'not-same'));
  const rr = corpus.rr.find((g) => g.members.some((m) => m.key === issue.key)) ?? null;
  const { count, cluster } = askedCount(corpus.clusters, issue.key, { rr: corpus.rr, byKey: corpus.index.byKey });
  const candidate = cluster && publishCandidates([cluster], config.ruleOfThree).length ? cluster : null;
  const nb = await withNeighbours(corpus);
  return {
    matches,
    elsewhere: nb ? elsewhere(nb.index, nb.index.byKey.get(issue.key)) : [],
    neighbours: nb?.councils ?? [],
    roundRobin: rr && { ...rr, isLead: rr.lead === issue.key },
    asked: { count, total: cluster?.count ?? 1, keys: cluster?.keys ?? [issue.key], published: cluster?.published ?? null, source: cluster?.source ?? null },
    publish: candidate && { threshold: config.ruleOfThree, count: candidate.count, source: candidate.source, title: candidate.title, keys: candidate.keys },
    corpusSize: corpus.records.length,
  };
}

/** The records desk: open requests by deadline, with what's been asked before, groups and publish candidates. */
export async function desk(projectKey) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const corpus = await loadCorpus(key, config);
  const today = todayFor(config.timeZone);
  const weekEnd = addDays(today, 7);
  const rrOf = new Map();
  for (const g of corpus.rr) for (const m of g.members) rrOf.set(m.key, g);
  const nb = await withNeighbours(corpus);

  const open = corpus.records
    .filter((r) => r.open)
    .map((r) => {
      const clock = computeClock({ law: r.law, received: r.received, events: r.events, today, closures: config.closures });
      const q = corpus.index.byKey.get(r.key);
      const [best] = findWithSecondLook(corpus.index, q, { filter: (d) => answered(d) && officerSaid(r.doc, d.key) !== false, limit: 1 });
      const g = rrOf.get(r.key);
      return slim(r, {
        clock: { state: clock.state, dueDate: clock.dueDate, daysLeft: clock.daysLeft, badge: clock.badge, lawShort: clock.lawShort },
        best: best ? { key: best.key, kind: best.kind, label: best.label, score: best.score, title: best.title, published: best.published, answeredAt: best.release?.answeredAt ?? null, outcome: best.release?.outcome ?? null, periodNote: periodNote(best) } : null,
        roundRobin: g ? { lead: g.lead, size: g.size, isLead: g.lead === r.key } : null,
        elsewhere: nb ? elsewhere(nb.index, nb.index.byKey.get(r.key)).map(({ council, outcome, answeredAt }) => ({ council, outcome, answeredAt })) : [],
        drafted: (r.doc?.log ?? []).some((l) => l.what === 'draft-note'),
        isNew: r.received === today,
      });
    })
    .sort((a, b) => {
      const da = a.clock.state === 'paused' ? '9999' : a.clock.dueDate ?? '9999';
      const db = b.clock.state === 'paused' ? '9999' : b.clock.dueDate ?? '9999';
      return da < db ? -1 : da > db ? 1 : a.received < b.received ? -1 : 1;
    });

  const live = open.filter((o) => o.clock.state !== 'paused');
  const stats = {
    open: open.length,
    overdue: live.filter((o) => o.clock.state === 'overdue').length,
    dueThisWeek: live.filter((o) => o.clock.state !== 'overdue' && o.clock.dueDate && o.clock.dueDate <= weekEnd).length,
    paused: open.length - live.length,
    // a round-robin counts once here, as on the desk's table
    askedBefore: open.filter((o) => o.best && (o.best.kind === 'same' || o.best.kind === 'partial') && (!o.roundRobin || o.roundRobin.isLead)).length,
    inRoundRobin: open.filter((o) => o.roundRobin).length,
    // nothing of our own covers these, but another council has answered the same question
    answeredElsewhere: open.filter((o) => o.elsewhere.length && !(o.best && (o.best.kind === 'same' || o.best.kind === 'partial'))).length,
    answered: corpus.records.filter(answered).length,
    answeredToday: corpus.records.filter((r) => r.release?.answeredAt === today).length,
    // how officers judged the app's suggestions: marked the same, used to answer, or marked not the same
    officers: officerTally(corpus.records.map((r) => r.doc)),
  };
  const candidates = publishCandidates(corpus.clusters, config.ruleOfThree).map((c) => ({ ...c, sourceTitle: corpus.index.byKey.get(c.source)?.title ?? c.title }));
  const portal = await portalStats().catch(() => ({ shown: 0, opened: 0, helped: 0 }));
  const published = corpus.records.filter((r) => r.published?.url);
  return {
    projectKey: key,
    today,
    disclosure: {
      spaceKey: config.spaceKey,
      published: published.length,
      recent: published.sort((a, b) => String(b.published.at).localeCompare(String(a.published.at))).slice(0, 5).map((r) => ({ key: r.key, title: r.title, url: r.published.url, at: r.published.at })),
      portal: { shown: portal.shown, opened: portal.opened, helped: portal.helped ?? 0 },
    },
    config: publicConfig(config),
    stats,
    open,
    roundRobins: corpus.rr.map((g) => ({ ...g, open: g.members.length })),
    publishCandidates: candidates,
    repeats: corpus.clusters.filter((c) => c.count >= 2).slice(0, 12),
    // subjects asked around this date in each of the last two years and not yet this year
    likelySoon: likelySoon(corpus.index, { today, limit: 3 }),
  };
}


/** "Has anyone asked about …?": answered requests in the project that look like some words. Read as the user. */
export async function searchAnswers(projectKey, query) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const q = String(query ?? '').trim().slice(0, 500);
  if (q.length < 3) throw Object.assign(new Error('Say a few words about the information, for example "consultant contracts 2025".'), { user: true });
  const corpus = await loadCorpus(key, config);
  const matches = findWithSecondLook(corpus.index, prepare({ key: '__search', title: q, text: '' }), { filter: answered, limit: 8 });
  return { projectKey: key, query: q, corpusSize: corpus.records.length, matches: matches.map((m) => ({ ...m, why: whyOf(m) })) };
}

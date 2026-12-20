import { getConfig } from './store.js';
import { loadCorpus, assertProjectKey } from './corpus.js';
import { assertIssueKey, loadIssue, publicConfig } from './service.js';
import { findMatches, whySentence, prepare } from './engine/matcher.js';
import { formatYears } from './engine/text.js';
import { askedCount, publishCandidates } from './engine/groups.js';
import { computeClock } from './engine/clock.js';
import { addDays } from './engine/dates.js';
import { today as todayFor } from './now.js';
import { portalStats } from './portal.js';
import { withNeighbours } from './neighbours.js';
import { elsewhere } from './engine/neighbours.js';
import { partsOf, partsSummary } from './engine/parts.js';
import { asksOf } from './parts.js';
import { rejectedFor, confirmedFor, officerChecks } from './verdict.js';

/**
 * The verdict for a request of several questions: never "answered before" while a question is new, and "partly"
 * when a question was answered before even if the request as a whole matches nothing.
 */
export function withParts(best, parts) {
  const sum = partsSummary(parts);
  if (!sum) return best;
  const note = `${sum.answered + sum.partly} of ${sum.total} questions answered before${sum.new ? `; ${sum.new} new` : ''}.`;
  const first = parts.find((p) => p.match)?.match;
  if (!first) return best;
  if (best && best.kind === 'partial' && !sum.new) return { ...best, periodNote: note };
  if (best && (best.kind === 'same' || best.kind === 'partial')) return { ...best, kind: 'partial', label: 'Partly answered', periodNote: note };
  return { ...first, kind: 'partial', label: 'Partly answered', periodNote: note };
}

import { likelySoon } from './engine/seasons.js';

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
  const rejected = rejectedFor(q.doc);
  const confirmed = confirmedFor(q.doc);
  const usable = (d) => answered(d) && !rejected.has(d.key);
  let parts = q.open ? partsOf(corpus.index, q, { filter: usable }) : null;
  if (parts) {
    const asks = await asksOf(issue.doc);
    parts = parts.map((p) => ({ ...p, ask: asks.find((a) => a.n === p.n) ?? null }));
  }
  for (const m of findMatches(corpus.index, q, { filter: (d) => usable(d) && !(own && d.group === own), limit: 15 })) {
    const g = corpus.index.byKey.get(m.key)?.group;
    if (g && seen.has(g)) {
      seen.get(g).answeredWith.push(m.key);
      continue;
    }
    const out = { ...m, why: whySentence(m), answeredWith: [], periodNote: periodNote(m), confirmed: confirmed.has(m.key) };
    if (g) seen.set(g, out);
    matches.push(out);
    if (matches.length === 5) break;
  }
  if (parts) {
    const lead = withParts(matches[0] ?? null, parts);
    // wholeKind keeps how the request as a whole matched (the consistency check compares whole answers)
    if (lead && matches[0]?.key === lead.key) matches[0] = { ...matches[0], ...lead, wholeKind: matches[0].kind };
    else if (lead) matches.unshift({ ...lead, why: `Answers ${parts.filter((p) => p.match?.key === lead.key).map((p) => `question ${p.n}`).join(' and ')} of this request.`, answeredWith: [], sharedConcepts: [], wordsInMatch: [], wordsInRequest: [], titleMarks: [{ t: lead.title, hit: false }] });
  }
  const rr = corpus.rr.find((g) => g.members.some((m) => m.key === issue.key)) ?? null;
  const { count, cluster } = askedCount(corpus.clusters, issue.key, { rr: corpus.rr, byKey: corpus.index.byKey });
  const candidate = cluster && publishCandidates([cluster], config.ruleOfThree).length ? cluster : null;
  const nb = await withNeighbours(corpus);
  return {
    matches,
    parts,
    partsSummary: partsSummary(parts),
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
      const rejected = rejectedFor(r.doc);
      const usable = (d) => answered(d) && !rejected.has(d.key);
      const [whole] = findMatches(corpus.index, q, { filter: usable, limit: 1 });
      const parts = partsOf(corpus.index, q, { filter: usable });
      const best = withParts(whole ?? null, parts);
      const g = rrOf.get(r.key);
      return slim(r, {
        clock: { state: clock.state, dueDate: clock.dueDate, daysLeft: clock.daysLeft, badge: clock.badge, lawShort: clock.lawShort },
        best: best ? { key: best.key, kind: best.kind, label: best.label, score: best.score, title: best.title, published: best.published, answeredAt: best.release?.answeredAt ?? null, outcome: best.release?.outcome ?? null, periodNote: best.periodNote ?? periodNote(best) } : null,
        parts: partsSummary(parts),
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
    // suggestions the officers checked, by confirming them, answering from them or saying "not the same"
    officerChecks: officerChecks(corpus.records),
    answeredToday: corpus.records.filter((r) => r.release?.answeredAt === today).length,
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
  const matches = findMatches(corpus.index, prepare({ key: '__search', title: q, text: '' }), { filter: answered, limit: 8 });
  return { projectKey: key, query: q, corpusSize: corpus.records.length, matches: matches.map((m) => ({ ...m, why: whySentence(m) })) };
}

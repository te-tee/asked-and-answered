import { runAsApp, runAsUser, jiraApp, route } from './data/http.js';
import { textToAdf } from './data/adf.js';
import { getConfig, readRequestProp, writeRequestProp } from './store.js';
import { getRequest } from './service.js';
import { askedBefore } from './desk.js';
import { requestDoc } from './engine/request.js';
import { formatDate } from './engine/dates.js';
import { seedLoading } from './seed/seed.js';

// The moment a request arrives, Jira fires avi:jira:created:issue. Asked & Answered matches it against every earlier
// answer and leaves the result where the team already looks: Jira's Due date, a label the queue can filter on, and
// one internal note naming the earlier answer. Nothing goes to the requester. A request nothing covers gets its due
// date and no note, so the queue stays quiet.

export const ARRIVAL_LABELS = { same: 'answered-before', partial: 'partly-answered', rr: 'round-robin' };

const OUTCOME_TEXT = {
  released: 'released in full',
  'part-released': 'released in part',
  refused: 'refused',
  'not-held': 'answered as not held',
  'already-published': 'pointed to a published answer',
};

/** The best earlier answer this request can reuse, if any. */
export function reusable(asked) {
  return asked?.matches?.find((m) => m.release && (m.kind === 'same' || m.kind === 'partial')) ?? null;
}

/** The internal note left on arrival, or null when there's nothing to say beyond the due date. Exported for tests. */
export function arrivalNote({ clock, best, roundRobin, parts = null }) {
  const lines = [];
  if (best) {
    const when = best.release.answeredAt ? ` on ${formatDate(best.release.answeredAt, { year: true })}` : '';
    const what = OUTCOME_TEXT[best.release.outcome] ?? 'answered';
    lines.push(best.kind === 'same' ? `Answered before: ${best.key} "${best.title}" was ${what}${when}.` : `Partly answered before: ${best.key} "${best.title}" was ${what}${when}.${best.periodNote ? ` ${best.periodNote}` : ''}`);
    if (best.published?.url) lines.push(`On the disclosure log: ${best.published.url}`);
    const fresh = (parts ?? []).filter((p) => p.status !== 'answered' && p.team);
    if (fresh.length) lines.push(`New: ${fresh.map((p) => `question ${p.n} (${p.team})`).join(', ')}. Send each to its team from the panel.`);
  }
  if (roundRobin && roundRobin.size > 1) lines.push(`One of ${roundRobin.size} near-identical requests: one answer can go to all of them.`);
  if (!lines.length) return null;
  if (clock?.dueDate && clock.state !== 'paused') lines.push(`Due ${formatDate(clock.dueDate, { weekday: true, year: true })} (${clock.lawShort ?? clock.lawLabel}).`);
  lines.push(best ? `Open the Asked & Answered panel to draft the reply from ${best.key}. Matches are suggestions: check the earlier answer first.` : 'Open the Asked & Answered panel to answer them together.');
  return lines.join('\n'); // the app is the note's author, so the note needs no heading
}

/** An internal note, written by the app: never shown to the requester. */
async function postInternalNote(issueKey, body) {
  try {
    await jiraApp.post(route`/rest/servicedeskapi/request/${issueKey}/comment`, { body, public: false });
  } catch (e) {
    if (![400, 404].includes(e.status)) throw e;
    await jiraApp.post(route`/rest/api/3/issue/${issueKey}/comment`, { body: textToAdf(body), properties: [{ key: 'sd.public.comment', value: { internal: true } }] });
  }
}

/**
 * Match a new request on arrival. Safe to run twice: the request record remembers that it ran.
 * The demo loader calls it for its open requests (with the project it is building and the day each arrived).
 */
export async function matchOnArrival(issueKey, { retryMs = 3000, projectKey, at } = {}) {
  const config = await getConfig();
  const req = await getRequest(issueKey);
  const { issue, clock } = req;
  const project = projectKey ?? config.projectKey;
  if (!project || issue.projectKey !== project) return { skipped: 'not the records project' };
  if (issue.doc.arrival) return { skipped: 'already matched' };
  if (issue.statusCategory === 'done' || issue.doc.release) return { skipped: 'already answered' };

  let asked = await askedBefore(issueKey).catch(() => null);
  // Jira's search can take a moment to see a brand-new issue: look once more before deciding nothing matches.
  if (asked?.notIndexed && retryMs > 0) {
    await new Promise((r) => setTimeout(r, retryMs));
    asked = await askedBefore(issueKey).catch(() => asked);
  }
  const best = reusable(asked);
  const rr = asked?.roundRobin ?? null;
  const labels = [best && ARRIVAL_LABELS[best.kind], rr && ARRIVAL_LABELS.rr].filter(Boolean);

  const fields = {};
  const update = {};
  if (clock.dueDate && clock.state !== 'paused' && issue.dueDate !== clock.dueDate) fields.duedate = clock.dueDate;
  if (labels.length) update.labels = labels.map((add) => ({ add }));
  if (Object.keys(fields).length || labels.length) {
    await jiraApp.put(route`/rest/api/3/issue/${issueKey}`, { ...(Object.keys(fields).length ? { fields } : {}), ...(labels.length ? { update } : {}) }).catch((e) => console.warn('arrival update', issueKey, e.status ?? e.message));
  }
  const note = arrivalNote({ clock, best, roundRobin: rr, parts: asked?.parts ?? null });
  if (note) await postInternalNote(issueKey, note);

  // Re-read just before writing, so a record written since (the demo's test request, a portal form) is kept.
  const fresh = await readRequestProp(issueKey);
  const base = fresh ? requestDoc(fresh, { defaultLaw: config.law, created: issue.doc.received }) : issue.doc;
  const arrival = { at: at ?? new Date().toISOString(), matched: best?.key ?? null, kind: best?.kind ?? null, roundRobin: rr?.size ?? null };
  await writeRequestProp(issueKey, { ...base, arrival });
  return { issueKey, dueDate: fields.duedate ?? issue.dueDate, labels, note: !!note, matched: arrival.matched };
}

/** Forge trigger handler for avi:jira:created:issue. There is no user here, so it reads and writes as the app. */
export async function onRequestCreated(event) {
  runAsApp();
  try {
    const key = event?.issue?.key;
    if (!key) return { skipped: 'no issue' };
    // a question sent to a team (a sub-task of a request) isn't a new request
    if (event?.issue?.fields?.parent || event?.issue?.fields?.issuetype?.subtask) return { skipped: 'sub-task' };
    // The demo loader creates a year of history at once: that isn't requests arriving.
    if (await seedLoading().catch(() => false)) return { skipped: 'demo loading' };
    return await matchOnArrival(key);
  } catch (e) {
    console.warn('arrival', e.status ?? e.message);
    return { error: e.message };
  } finally {
    runAsUser();
  }
}

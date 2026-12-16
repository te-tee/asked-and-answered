import { jira, route, runAsApp, runAsUser } from './data/http.js';
import { assertIssueKey, getRequest, recordEvent } from './service.js';
import { askedBefore, desk, searchAnswers } from './desk.js';
import { draftFrom, sendAnswer } from './answer.js';
import { addDays } from './engine/dates.js';
import { EVENT_TYPES } from './engine/clock.js';

// Rovo agent actions, also served as MCP tools (rovo:mcp lists the same action modules).
//
// What the Records Officer may do: read deadlines, earlier answers and the desk, and draft. It never sends a letter to
// a requester and never publishes: those stay with the officer, on the buttons in the request panel. The two UPDATE
// actions only add an internal note or a date on the clock, and the agent asks before it calls them.
//
// Access: tools run asUser, so Jira permissions apply to whoever asks. When the platform can't act as the user yet
// (an external MCP client before consent), we retry asApp, but only for an issue that Jira confirms the calling
// account (from the platform context, never from tool input) can browse. Desk-wide reads have no such fallback.

const accountIdOf = (payload, context) =>
  context?.principal?.accountId ?? context?.accountId ?? payload?.context?.principal?.accountId ?? payload?.context?.accountId ?? null;

const issueKeyOf = (payload, name = 'issueKey') => {
  const raw = payload?.[name] || (name === 'issueKey' ? payload?.context?.jira?.issueKey : null);
  if (!raw) throw Object.assign(new Error(`Which request? Pass ${name}, for example FOI-42.`), { user: true });
  return assertIssueKey(String(raw).trim().toUpperCase());
};

const projectKeyOf = (payload) => {
  const raw = payload?.projectKey || payload?.context?.jira?.projectKey || null;
  return raw ? String(raw).trim().toUpperCase() : undefined;
};

const needsAuth = (e) => e?.status === 401 || /NEEDS_AUTHENTICATION|Authentication Required/i.test(e?.message ?? '');

async function canBrowse(accountId, issueKey) {
  const issue = await jira.get(route`/rest/api/3/issue/${issueKey}?fields=project`);
  const res = await jira.post(route`/rest/api/3/permissions/check`, {
    accountId,
    projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [Number(issue.id)] }],
  });
  return (res.projectPermissions ?? []).some((p) => p.permission === 'BROWSE_PROJECTS' && (p.issues ?? []).map(String).includes(String(issue.id)));
}

/** Run fn as the user; on the consent gap, retry as the app after checking the caller can see the issue. */
async function withAccess(payload, context, issueKey, fn) {
  runAsUser();
  try {
    return await fn();
  } catch (e) {
    if (!needsAuth(e) || !issueKey) throw e;
    const accountId = accountIdOf(payload, context);
    if (!accountId) return { error: 'Asked & Answered could not tell who is asking, so it will not read this request on their behalf.' };
    runAsApp();
    if (!(await canBrowse(accountId, issueKey))) return { error: `You don't have permission to see ${issueKey}.` };
    console.log('rovo tool: asUser unavailable, used asApp after permission check');
    return await fn();
  } finally {
    runAsUser();
  }
}

/** Never throw at the agent: return a readable error instead. */
const tool = (name, fn) => async (payload, context) => {
  try {
    console.log(`rovo tool ${name}`, { inputs: Object.keys(payload ?? {}), hasAccount: !!accountIdOf(payload, context) });
    return await fn(payload ?? {}, context);
  } catch (e) {
    console.error(`rovo tool ${name} failed`, e);
    return { error: e.message ?? String(e) };
  }
};

const NOT_ADVICE = 'Dates are operational deadlines worked out from the law the team chose, not legal advice.';
const SUGGEST_ONLY = 'Matches are suggestions: the officer checks the earlier answer before reusing it.';

// Requester names stay out of what the agent sees: it has no need for them and they are personal data.
const releaseOut = (r) => (r ? { outcome: r.outcome, summary: r.summary ?? null, answeredAt: r.answeredAt ?? null, documents: (r.documents ?? []).map((d) => d.title) } : null);
const publishedOut = (p) => (p?.url ? { url: p.url, title: p.title ?? null } : null);

function matchOut(m) {
  return {
    key: m.key,
    title: m.title,
    match: m.label,
    kind: m.kind,
    similarity: m.score,
    why: m.why,
    years: m.periodNote ?? null,
    received: m.received,
    answer: releaseOut(m.release),
    published: publishedOut(m.published),
    ...(m.answeredWith?.length ? { answeredTogetherWith: m.answeredWith } : {}),
  };
}

// ---- GET actions ----------------------------------------------------------------------------------------------------

export const findAskedBeforeTool = tool('find-asked-before', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => {
    const a = await askedBefore(key);
    return {
      issueKey: key,
      matches: a.matches.map(matchOut),
      askedTimes: a.asked.count,
      roundRobin: a.roundRobin ? { lead: a.roundRobin.lead, size: a.roundRobin.size, thisIsTheLead: a.roundRobin.isLead } : null,
      publishSuggested: a.publish ? { reason: `Asked ${a.publish.count} times (rule of ${a.publish.threshold})`, answerToPublish: a.publish.source } : null,
      searched: a.corpusSize,
      note: a.matches.length ? SUGGEST_ONLY : 'Nothing answered before looks close enough. Treat it as a new request.',
    };
  });
});

export const searchAnswersTool = tool('search-answers', async (payload, context) => {
  const query = String(payload.query ?? payload.text ?? '').trim();
  return withAccess(payload, context, null, async () => {
    const r = await searchAnswers(projectKeyOf(payload), query);
    // a few words score lower than a whole request does, so say how strong each hit is in plain words instead
    const strength = (x) => (x >= 0.5 ? 'Strong match' : x >= 0.3 ? 'Likely match' : 'Possible match');
    return {
      projectKey: r.projectKey,
      query: r.query,
      matches: r.matches.map((m) => ({ ...matchOut(m), match: strength(m.score) })),
      searched: r.corpusSize,
      note: r.matches.length ? SUGGEST_ONLY : 'No answered request looks like this. Try other words or fewer of them.',
    };
  });
});

export const deskSummaryTool = tool('desk-summary', async (payload, context) => {
  const days = Math.min(Math.max(parseInt(payload.days ?? 7, 10) || 7, 1), 60);
  return withAccess(payload, context, null, async () => {
    const d = await desk(projectKeyOf(payload));
    const until = addDays(d.today, days);
    const due = d.open.filter((o) => o.clock.state === 'overdue' || o.clock.state === 'due-today' || (o.clock.state === 'running' && o.clock.dueDate <= until));
    // a round-robin shows once, as its lead
    const shown = due.filter((o) => !o.roundRobin || o.roundRobin.isLead);
    const item = (o) => ({
      key: o.key,
      title: o.title,
      deadline: o.clock.badge.text,
      dueDate: o.clock.dueDate,
      state: o.clock.state,
      assignee: o.assignee?.displayName ?? o.assignee ?? null,
      askedBefore: o.best && ['same', 'partial'].includes(o.best.kind) ? { key: o.best.key, match: o.best.label, published: publishedOut(o.best.published) } : null,
      ...(o.roundRobin ? { roundRobin: `${o.roundRobin.size} near-identical requests, answered together from ${o.roundRobin.lead}` } : {}),
    });
    return {
      projectKey: d.projectKey,
      today: d.today,
      window: `${d.today} to ${until}`,
      counts: { open: d.stats.open, overdue: d.stats.overdue, dueInWindow: due.length, paused: d.stats.paused, askedBefore: d.stats.askedBefore },
      due: shown.slice(0, 15).map(item),
      more: Math.max(0, shown.length - 15),
      // open requests that an earlier answer already covers, whenever they are due: the quickest ones to answer
      askedBefore: d.open
        .filter((o) => o.best && ['same', 'partial'].includes(o.best.kind) && (!o.roundRobin || o.roundRobin.isLead))
        .slice(0, 10)
        .map((o) => ({ key: o.key, title: o.title, deadline: o.clock.badge.text, answeredBefore: o.best.key, earlierTitle: o.best.title, match: o.best.label, published: publishedOut(o.best.published) })),
      roundRobins: d.roundRobins.map((g) => ({ lead: g.lead, size: g.size, title: d.open.find((o) => o.key === g.lead)?.title ?? null })),
      publishNext: d.publishCandidates.slice(0, 5).map((c) => ({ answer: c.source, title: c.sourceTitle, askedTimes: c.count })),
      disclosureLog: { published: d.disclosure.published, portalSuggestionsShown: d.disclosure.portal.shown, portalSuggestionsOpened: d.disclosure.portal.opened },
      note: NOT_ADVICE,
    };
  });
});

export const requestClockTool = tool('request-clock', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => {
    const { issue, clock } = await getRequest(key);
    return {
      issueKey: key,
      title: issue.summary,
      law: clock.lawLabel,
      received: clock.received,
      deadline: clock.badge.text,
      state: clock.state,
      dueDate: clock.dueDate,
      workingDaysLeft: clock.daysLeft ?? null,
      why: clock.lines.map((l) => ({ date: l.date, what: l.text, ...(l.cite ? { cite: l.cite } : {}) })),
      extensionsAvailable: (clock.availableExtensions ?? []).map((x) => ({ kind: x.kind, label: x.label, cite: x.cite })),
      events: (issue.doc.events ?? []).map((e) => ({ type: e.type, date: e.at, ...(e.kind ? { kind: e.kind } : {}) })),
      note: NOT_ADVICE,
    };
  });
});

export const draftResponseTool = tool('draft-response', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => {
    let sourceKey = payload.sourceKey ? issueKeyOf(payload, 'sourceKey') : null;
    let picked = null;
    if (!sourceKey) {
      const a = await askedBefore(key);
      picked = a.matches.find((m) => m.kind === 'same' || m.kind === 'partial') ?? null;
      if (!picked) return { issueKey: key, draft: null, note: 'No earlier answer is close enough to draft from. Name one with sourceKey if you know it.' };
      sourceKey = picked.key;
    }
    const { draft, source, match } = await draftFrom(key, sourceKey);
    // the letter greets the requester by name; the agent gets a placeholder (the panel's own draft keeps the name)
    const { issue } = await getRequest(key);
    const name = String(issue.doc.requester?.name ?? '').trim();
    const letter = name.length > 1 ? draft.body.split(name).join('[requester name]') : draft.body;
    return {
      issueKey: key,
      from: { key: source.key, title: source.title, published: publishedOut(source.published) },
      match: match ? { kind: match.label, why: match.why } : null,
      draftKind: draft.kind,
      cite: draft.cite ?? null,
      needsEdit: !!draft.needsEdit,
      subject: draft.subject,
      letter,
      note: `Nothing has been sent. ${draft.needsEdit ? 'The part in square brackets needs the new information first. ' : ''}The officer reviews and sends it from the Asked & Answered panel on ${key}.`,
    };
  });
});

// ---- UPDATE actions (the agent asks the user first) -----------------------------------------------------------------

export const saveDraftNoteTool = tool('save-draft-note', async (payload, context) => {
  const key = issueKeyOf(payload);
  const letter = String(payload.letter ?? payload.body ?? '').trim();
  if (letter.length < 20) return { error: 'Pass the letter to save as "letter".' };
  const sourceKey = payload.sourceKey ? issueKeyOf(payload, 'sourceKey') : null;
  return withAccess(payload, context, key, async () => {
    await sendAnswer(key, { mode: 'note', body: letter, sourceKey }, accountIdOf(payload, context));
    return { issueKey: key, saved: 'internal note', visibleToRequester: false, note: `The draft is an internal note on ${key}. Nothing went to the requester.` };
  });
});

export const recordClockEventTool = tool('record-clock-event', async (payload, context) => {
  const key = issueKeyOf(payload);
  const type = String(payload.type ?? '').trim();
  if (!EVENT_TYPES.includes(type) || type === 'answered') {
    return { error: `type must be one of ${EVENT_TYPES.filter((t) => t !== 'answered').join(', ')}. Answers are recorded from the panel.` };
  }
  const event = { type, at: String(payload.date ?? '').trim(), ...(payload.kind ? { kind: String(payload.kind) } : {}), ...(payload.note ? { note: String(payload.note) } : {}) };
  return withAccess(payload, context, key, async () => {
    const r = await recordEvent(key, event, accountIdOf(payload, context));
    return { issueKey: key, recorded: { type, date: event.at, ...(event.kind ? { kind: event.kind } : {}) }, deadline: r.clock.badge.text, dueDate: r.clock.dueDate, state: r.clock.state, note: NOT_ADVICE };
  });
});

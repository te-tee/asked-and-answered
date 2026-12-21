import { jira, route, runAsApp, runAsUser } from './data/http.js';
import { assertIssueKey, getRequest, recordEvent } from './service.js';
import { askedBefore, desk, searchAnswers } from './desk.js';
import { draftFrom, sendAnswer } from './answer.js';
import { addDays } from './engine/dates.js';
import { EVENT_TYPES } from './engine/clock.js';
import { complianceFor } from './compliance.js';
import { privacyCheckText } from './privacy.js';
import { readyRequests, saveReadyDrafts, MAX_BATCH } from './batch.js';
import { acceptFindings, describe, findPersonal, mergeFindings, redact } from './engine/privacy.js';
import { aiPersonal } from './ai.js';
import { getConfig } from './store.js';
import { consistencyOf } from './engine/consistency.js';
import { OUTCOMES } from './engine/request.js';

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
const pct = (r) => (r == null ? null : `${Math.round(r * 1000) / 10}%`);
const BAND = { good: 'Good', adequate: 'Adequate', unsatisfactory: 'Unsatisfactory' };
const scenarioOut = (x) => (x ? { rate: pct(x.rate), band: BAND[x.band] ?? null } : null);
const SUGGEST_ONLY = 'Matches are suggestions: the officer checks the earlier answer before reusing it.';

// Tool output can leave Atlassian: rovo:mcp serves these tools to outside AI clients. So personal details a pattern can
// find (emails, phone numbers, addresses, ID and bank numbers...) are taken out of earlier answers' summaries and draft
// letters before they go, e.g. a staff contact line in an old answer. Officers still see the full text in Jira.
export const shield = (text) => {
  if (!text) return text ?? null;
  const found = findPersonal(text);
  return found.length ? redact(text, found) : text;
};

// Patterns can't find a name. When AI is on, one check over all the texts a tool returns finds the people named in them
// (a contract manager, a caseworker) and every text has them taken out. Long batches go in parts, checked side by side.
// ai is true only if every part was checked. Without AI this is shield().
const AI_CHUNK = 12000;
const PLACEHOLDER = /^\[[^\]]*\]$/;
async function personalCheck(texts) {
  const uniq = [...new Set(texts.filter(Boolean))];
  const allow = uniq.length ? [(await getConfig()).orgName].filter(Boolean) : [];
  const parts = [];
  for (const t of uniq) {
    const piece = t.slice(0, AI_CHUNK);
    if (parts.length && parts.at(-1).length + piece.length + 2 <= AI_CHUNK) parts[parts.length - 1] += `\n\n${piece}`;
    else parts.push(piece);
  }
  const results = await Promise.all(parts.map((x) => aiPersonal(x, allow).catch(() => null)));
  const ai = results.length > 0 && results.every(Boolean);
  const items = results.flatMap((r) => r?.items ?? []);
  const find = (text) => (text ? mergeFindings(findPersonal(text, { allow }), acceptFindings(text, items, { allow })).filter((f) => !PLACEHOLDER.test(f.text)) : []);
  const sh = (text) => {
    if (!text) return text ?? null;
    const f = find(text);
    return f.length ? redact(text, f) : text;
  };
  return { ai, find, sh };
}
const shieldAll = async (texts) => (await personalCheck(texts)).sh;
const summariesOf = (matches) => matches.map((m) => m.release?.summary);

// Requester names stay out of what the agent sees: it has no need for them and they are personal data.
const releaseOut = (r, sh = shield) => (r ? { outcome: r.outcome, summary: sh(r.summary), answeredAt: r.answeredAt ?? null, documents: (r.documents ?? []).map((d) => d.title) } : null);
const publishedOut = (p) => (p?.url ? { url: p.url, title: p.title ?? null } : null);

function matchOut(m, sh = shield) {
  return {
    key: m.key,
    title: m.title,
    match: m.label,
    kind: m.kind,
    similarity: m.score,
    why: m.why,
    years: m.periodNote ?? null,
    received: m.received,
    answer: releaseOut(m.release, sh),
    published: publishedOut(m.published),
    ...(m.answeredWith?.length ? { answeredTogetherWith: m.answeredWith } : {}),
  };
}

// ---- GET actions ----------------------------------------------------------------------------------------------------

export const findAskedBeforeTool = tool('find-asked-before', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => {
    const a = await askedBefore(key);
    const sh = await shieldAll([...summariesOf(a.matches), ...a.elsewhere.map((e) => e.said)]);
    return {
      issueKey: key,
      matches: a.matches.map((m) => matchOut(m, sh)),
      // how other councils answered the same question: guidance on what others released, never this council's answer
      otherCouncils: a.elsewhere.map((e) => ({ council: e.council, title: e.title, answered: e.answeredAt, outcome: e.outcome, inTheirWords: sh(e.said) })),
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
    const sh = await shieldAll(summariesOf(r.matches));
    return {
      projectKey: r.projectKey,
      query: r.query,
      matches: r.matches.map((m) => ({ ...matchOut(m, sh), match: strength(m.score) })),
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
      // asked around this date in each of the last two years and not yet this year
      likelySoon: (d.likelySoon ?? []).map((s) => ({ subject: s.title, expected: s.expected, askedOn: s.asked, lastAnswer: s.source?.key ?? null, lastAnswerPublished: !!s.source?.published })),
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
    // a request that already has its answer gets the answer, not a second letter
    const { issue: target } = await getRequest(key);
    const done = answeredOut(target);
    if (done) return done;
    let sourceKey = payload.sourceKey ? issueKeyOf(payload, 'sourceKey') : null;
    let picked = null;
    if (!sourceKey) {
      const a = await askedBefore(key);
      picked = a.matches.find((m) => m.kind === 'same' || m.kind === 'partial') ?? null;
      if (!picked) return { issueKey: key, draft: null, note: 'No earlier answer is close enough to draft from. Name one with sourceKey if you know it.' };
      sourceKey = picked.key;
    }
    const { draft, source, match, text } = await draftForAgent(key, sourceKey);
    const { letter, privacy } = screened(await personalCheck([text]), text);
    return {
      issueKey: key,
      from: { key: source.key, title: source.title, published: publishedOut(source.published) },
      match: match ? { kind: match.label, why: match.why } : null,
      draftKind: draft.kind,
      cite: draft.cite ?? null,
      needsEdit: !!draft.needsEdit,
      ...checksOut(draft, privacy),
      ...(draft.newParts?.length ? { newParts: draft.newParts } : {}),
      subject: draft.subject,
      letter,
      ...privacyOut(privacy),
      note: `Nothing has been sent. ${draft.needsEdit ? 'The part in square brackets needs the new information first. ' : ''}The officer reviews and sends it from the Asked & Answered panel on ${key}.`,
    };
  });
});

export const deadlineForecastTool = tool('deadline-forecast', async (payload, context) => {
  return withAccess(payload, context, null, async () => {
    const c = await complianceFor(projectKeyOf(payload));
    const line = (o) => ({ key: o.key, title: o.title, dueDate: o.dueDate, workingDaysLeft: o.daysLeft });
    const g = c.forecast.group;
    return {
      projectKey: c.projectKey,
      today: c.today,
      lastTwelveMonths: { from: c.window.from, to: c.window.to, answered: c.answered, onTime: c.onTime, late: c.late, rate: pct(c.rate), band: BAND[c.band] ?? null, usualWorkingDays: c.medianWorkingDays },
      bands: { rule: 'Good: 95% or more answered within the deadline. Adequate: 90% to 95%. Unsatisfactory: fewer than 90%.', source: c.bandSource.label, url: c.bandSource.url },
      thisWeek: {
        overdue: c.open.filter((o) => o.forecast === 'late').map(line),
        atRisk: c.open.filter((o) => o.forecast === 'at-risk').map(line),
        atRiskMeans: `${c.atRiskDays} working days or fewer left and no earlier answer to start from`,
        ifAllOnTime: scenarioOut(c.forecast.allOnTime),
        ifAtRiskGoLate: scenarioOut(c.forecast.riskLate),
      },
      readyFromEarlierAnswers: c.counts.ready,
      roundRobin: g ? { lead: g.lead, requests: g.size, firstDue: g.firstDue, lastDue: g.lastDue, earlierAnswer: g.source, ifTheyAllWentLate: scenarioOut(g.ifLate) } : null,
      recentLateAnswers: c.lateAnswers.map((l) => ({ key: l.key, title: l.title, answered: l.answeredAt, workingDaysLate: l.lateBy })),
      note: `${NOT_ADVICE} The bands are the ICO's self-assessment bands; this is the team's own count, not a regulator's finding.`,
    };
  });
});

/** A request that is already answered: when, how, and where it's published, so the agent doesn't draft it again. */
function answeredOut(issue) {
  const r = issue.doc.release;
  if (!r) return null;
  const when = r.answeredAt ? ` on ${r.answeredAt}` : '';
  const page = publishedOut(issue.doc.published);
  return {
    issueKey: issue.key,
    alreadyAnswered: true,
    answeredAt: r.answeredAt ?? null,
    outcome: OUTCOMES[r.outcome] ?? r.outcome ?? null,
    published: page,
    draft: null,
    note: `${issue.key} was already answered${when}, so nothing was drafted.${page ? ` The answer is on the disclosure log: ${page.url}` : ''}`,
  };
}

/** The letter for the agent: the requester's name becomes a placeholder (the panel keeps it). */
async function draftForAgent(key, sourceKey) {
  const { draft, source, match } = await draftFrom(key, sourceKey);
  const { issue } = await getRequest(key);
  const name = String(issue.doc.requester?.name ?? '').trim();
  return { draft, source, match, issue, text: name.length > 1 ? draft.body.split(name).join('[requester name]') : draft.body };
}

/**
 * Tool output can leave Atlassian, so a letter gets the same personal-details check the officer runs before sending:
 * patterns for contact details and, when AI is on, names. An earlier answer can name a member of staff.
 */
function screened(check, text) {
  const findings = check.find(text);
  return { letter: findings.length ? redact(text, findings) : text, privacy: { findings, ai: check.ai } };
}

const privacyOut = (p) => ({
  personalDetailsRemoved: p.findings.length ? describe(p.findings) : 'none found',
  privacyCheck: p.ai ? 'patterns and AI' : 'patterns only: names were not checked',
});

// what the officer checks before sending, plus a line when this copy differs from the panel's or names weren't checked
function checksOut(draft, p) {
  const lines = [...(draft.notes ?? [])];
  if (p.findings.length) lines.push(`This copy has ${describe(p.findings)} taken out. The draft in the panel still has them: its privacy check offers to remove them before sending.`);
  if (!p.ai) lines.push('Names were not checked here because the AI check is off. Read the letter for staff or other people named before sending.');
  return lines.length ? { checkBeforeSending: lines } : {};
}

export const readyDraftsTool = tool('ready-drafts', async (payload, context) => {
  const limit = Math.min(Math.max(parseInt(payload.limit ?? 6, 10) || 6, 1), MAX_BATCH);
  return withAccess(payload, context, null, async () => {
    const ready = await readyRequests(projectKeyOf(payload));
    const built = [];
    for (const o of ready.slice(0, limit)) built.push({ o, ...(await draftForAgent(o.key, o.best.key)) });
    const check = await personalCheck(built.map((x) => x.text));
    const drafts = built.map(({ o, draft, source, match, issue, text }) => {
      const { letter, privacy } = screened(check, text);
      return {
        issueKey: o.key,
        title: o.title,
        deadline: o.clock.badge.text,
        from: { key: source.key, title: source.title, published: publishedOut(source.published) },
        match: match ? match.label : o.best.label,
        ...(o.roundRobin ? { roundRobin: `answers all ${o.roundRobin.size} requests in the round-robin` } : {}),
        draftKind: draft.kind,
        needsEdit: !!draft.needsEdit,
        ...checksOut(draft, privacy),
        ...(draft.newParts?.length ? { newParts: draft.newParts } : {}),
        hasDraftNote: (issue.doc.log ?? []).some((l) => l.what === 'draft-note'),
        letter,
        ...privacyOut(privacy),
      };
    });
    return {
      ready: ready.length,
      shown: drafts.length,
      drafts,
      note: `Nothing has been sent or saved. ${SUGGEST_ONLY} save-ready-drafts can add these as internal notes once the user says yes.`,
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

export const saveReadyDraftsTool = tool('save-ready-drafts', async (payload, context) => {
  const keys = [...new Set(String(payload.issueKeys ?? '').toUpperCase().split(/[\s,;]+/).filter(Boolean))];
  if (!keys.length) return { error: 'Pass the request keys to save drafts on as "issueKeys", for example "FOI-61, FOI-64".' };
  if (keys.length > MAX_BATCH) return { error: `At most ${MAX_BATCH} requests at a time.` };
  keys.forEach((k) => assertIssueKey(k));
  return withAccess(payload, context, null, async () => {
    const { saved, skipped } = await saveReadyDrafts(keys, accountIdOf(payload, context), projectKeyOf(payload));
    return {
      saved,
      skipped,
      visibleToRequester: false,
      note: `Drafts were added as internal notes. Nothing went to any requester.${saved.some((x) => x.needsEdit) ? ' Drafts with needsEdit have a part in square brackets for the new years.' : ''}`,
    };
  });
});

export const privacyCheckTool = tool('privacy-check', async (payload, context) => {
  const text = String(payload.text ?? '').trim();
  if (text.length < 10) return { error: 'Pass the letter or text to check as "text".' };
  const issueKey = payload.issueKey ? issueKeyOf(payload) : null;
  return withAccess(payload, context, issueKey, async () => {
    const r = await privacyCheckText(text, { issueKey });
    return {
      found: r.findings.length,
      summary: r.findings.length ? `${describe(r.findings)} about someone other than the requester` : r.ai ? 'No personal details found.' : 'No emails, phone numbers or addresses found. Names were not checked: the AI check is off, so read the text for names.',
      findings: r.findings.map((f) => ({ kind: f.label, text: f.text, foundBy: f.by === 'ai' ? 'AI check' : 'pattern', ...(f.why ? { why: f.why } : {}) })),
      withTheseRemoved: r.findings.length ? redact(text, r.findings) : null,
      aiCheck: r.ai ? 'ran' : 'off or unavailable: patterns only',
      note: 'A check, not a guarantee: the officer reads the letter before sending. Changes nothing.',
    };
  });
});

// Refusing what was released before is the answer a complaint to the regulator would test first. With a request and a
// planned outcome, check that plan; with neither, list answers already sent in the last 12 months that disagree.
export const checkConsistencyTool = tool('check-consistency', async (payload, context) => {
  const outcome = payload.outcome ? String(payload.outcome).trim().toLowerCase() : null;
  if (outcome && !OUTCOMES[outcome]) return { error: `outcome must be one of ${Object.keys(OUTCOMES).join(', ')}.` };
  const exemptions = String(payload.exemptions ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  if (outcome) {
    const key = issueKeyOf(payload);
    return withAccess(payload, context, key, async () => {
      const a = await askedBefore(key);
      const c = consistencyOf({ outcome, exemptions }, a.matches);
      const compared = a.matches.filter((m) => m.kind === 'same' || m.kind === 'partial');
      const sh = await shieldAll(summariesOf(compared));
      return {
        issueKey: key,
        planned: { outcome, exemptions },
        consistent: !c,
        ...(c ? { severity: c.tone === 'danger' ? 'hard to defend' : 'check', earlier: c.key, earlierAnsweredAt: c.answeredAt, finding: `${c.title}. ${c.text}`, principle: c.cite } : {}),
        comparedWith: compared.map((m) => ({ key: m.key, match: m.label, answer: releaseOut(m.release, sh) })),
        note: 'A check against earlier answers, not legal advice: the officer decides. Changes nothing.',
      };
    });
  }
  return withAccess(payload, context, null, async () => {
    const c = await complianceFor(projectKeyOf(payload));
    return {
      projectKey: c.projectKey,
      disagreeing: c.consistency.count,
      answers: c.consistency.items.map((x) => ({ key: x.key, title: x.title, answeredAt: x.answeredAt, outcome: x.outcome, exemptions: x.exemptions, earlier: x.check.key, finding: `${x.check.title}. ${x.check.text}` })),
      note: c.consistency.count ? 'Answers in the last 12 months that disagree with an earlier answer to the same question. Changes nothing.' : 'No answer in the last 12 months disagrees with an earlier one. Changes nothing.',
    };
  });
});

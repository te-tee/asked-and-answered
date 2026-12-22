import { jira, route } from './data/http.js';
import { textToAdf } from './data/adf.js';
import { getConfig, writeRequestProp } from './store.js';
import { assertIssueKey, loadIssue, clockOf, publicConfig } from './service.js';
import { loadCorpus } from './corpus.js';
import { findWithSecondLook } from './engine/secondlook.js';
import { cachedAiMatch } from './secondLook.js';
import { whyOf } from './desk.js';
import { cleanRelease } from './engine/request.js';
import { cleanFiles, withFiles } from './engine/filecheck.js';
import { draftFromEarlier, draftForGroupMember } from './engine/draft.js';
import { newPartsOf, withNewParts, partsLine, GAP } from './engine/parts.js';
import { checkMatch, cachedCheck } from './ai.js';
import { openParts } from './validator.js';
import { lawOf } from './engine/laws.js';
import { resolveIssue } from './workflow.js';
import { today as todayFor } from './now.js';
import { receiptFor, receiptLine } from './receipts.js';

// Answering a request: from an earlier answer (draft, officer edits, send), by hand (record what was released), and for
// a whole round-robin (the same letter to every member). Nothing is sent without the officer pressing Send in the UI or
// approving the Rovo action; the record keeps who decided what, and from which earlier answer.

const MODES = ['reply', 'note', 'record'];
const user = (m) => Object.assign(new Error(m), { user: true });
const isOpen = (issue) => issue.statusCategory !== 'done';

/** The match between two requests, as "Asked before" showed it (or a plain one if it no longer shows). */
async function matchBetween(issue, sourceKey, config) {
  const corpus = await loadCorpus(issue.projectKey, config);
  const q = corpus.index.byKey.get(issue.key);
  const m = q && (findWithSecondLook(corpus.index, q, { filter: (d) => d.key === sourceKey, limit: 1 })[0] ?? (await cachedAiMatch(issue, corpus, sourceKey)));
  return { match: m ?? null, corpus };
}

/**
 * A draft response to `issueKey` from the earlier answer on `sourceKey`. Read-only.
 * check: 'run' asks the AI which parts the earlier answer covers (the request panel), 'cached' uses a check already
 * stored (batches and agents, so they never wait on the model). New parts get a gap each in the letter.
 */
export async function draftFrom(issueKey, sourceKey, { check = 'cached' } = {}) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const source = await loadIssue(assertIssueKey(sourceKey), config);
  if (!source.doc.release) throw user(`${source.key} has no recorded answer to draft from.`);
  const { match } = await matchBetween(issue, source.key, config);
  // an earlier answer in a group is published (or not) on its lead
  const published = source.doc.published ?? (source.doc.group?.lead && source.doc.group.lead !== source.key ? (await loadIssue(source.doc.group.lead, config)).doc.published : null);
  const draft = draftFromEarlier({
    law: issue.doc.law,
    request: { key: issue.key, title: issue.summary, received: issue.doc.received, requester: issue.doc.requester },
    source: { key: source.key, title: source.summary, received: source.doc.received, release: source.doc.release, published },
    match: match ?? {},
    org: config.orgName,
    logPublic: config.logPublic === true,
  });
  const ai = config.aiEnabled === false ? null : check === 'run' ? await checkMatch(issue.key, source.key).catch(() => null) : await cachedCheck(issue, source);
  const parts = newPartsOf(ai);
  const out = withNewParts(draft, parts, lawOf(issue.doc.law).reviewRights);
  return {
    draft: out,
    parts: parts.length ? { line: partsLine(ai), new: parts, asked: (issue.doc.parts ?? []).filter((p) => parts.includes(p.text)) } : null,
    source: { key: source.key, title: source.summary, release: source.doc.release, published },
    match: match && { kind: match.kind, label: match.label, score: match.score, why: whyOf(match) },
  };
}

/** What the officer did with the privacy check before sending: counts only, never the details themselves. */
function privacyNote(p) {
  if (!p || typeof p !== 'object') return {};
  const n = (x) => Math.max(0, Math.min(99, Math.floor(Number(x) || 0)));
  const found = n(p.found);
  // ai: whether the AI check for names ran. Patterns alone find emails, phone numbers and the like, never names.
  return { privacy: { found, removed: Math.min(found, n(p.removed)), ...(typeof p.ai === 'boolean' ? { ai: p.ai } : {}) } };
}

function logEntry(what, account, extra = {}) {
  return { what, at: new Date().toISOString(), by: account ?? null, ...extra };
}

/**
 * Post the letter: a public reply on the portal request, or an internal note. Falls back to a plain Jira comment.
 * Files uploaded to the service desk go out in the same comment as the letter, so neither arrives without the other.
 * On a work item that isn't a portal request the UI has already attached them.
 */
async function postComment(issueKey, body, mode, files = []) {
  const temps = files.map((f) => f.temp).filter(Boolean);
  if (temps.length) {
    await jira.post(route`/rest/servicedeskapi/request/${issueKey}/attachment`, { temporaryAttachmentIds: temps, public: mode === 'reply', additionalComment: { body } });
    return 'portal';
  }
  try {
    await jira.post(route`/rest/servicedeskapi/request/${issueKey}/comment`, { body, public: mode === 'reply' });
    return 'portal';
  } catch (e) {
    if (![400, 404].includes(e.status)) throw e;
    await jira.post(route`/rest/api/3/issue/${issueKey}/comment`, { body: textToAdf(body) });
    return 'jira';
  }
}

/** The letter as it goes out: the files named at the end, then the fingerprint. */
const withAttached = (text, files) => (files.length ? `${text}\n\nAttached: ${files.map((f) => f.name).join(', ')}` : text);
const fileNote = (files) => (files.length ? { files: files.map((f) => ({ name: f.name, sha256: f.sha256 })) } : {});

/**
 * Answer a request.
 *   mode 'reply'   send the letter to the requester and record the answer (closes the request when resolve is set)
 *   mode 'note'    add the draft as an internal note only (nothing recorded as answered)
 *   mode 'record'  record what was released without posting anything (answered by email or post)
 * @param opts.sourceKey  the earlier request it was answered from, if any
 * @param opts.files      files checked and uploaded by the UI: [{ name, sha256, blocked, temp }], see engine/filecheck.js
 * @param opts.group      stamp the round-robin this request leads, so the same answer can go to the others
 */
export async function sendAnswer(issueKey, opts = {}, account) {
  const { sourceKey = null, body = '', release, mode = 'reply', resolve = true, group = false, privacy = null } = opts;
  const files = mode === 'reply' ? cleanFiles(opts.files) : [];
  if (!MODES.includes(mode)) throw user('Unknown way to answer');
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  if (sourceKey) assertIssueKey(sourceKey);
  const text = String(body ?? '').trim();
  if (mode !== 'record' && text.length < 20) throw user('The letter is empty.');
  if (text.length > 8000) throw user('The letter is longer than 8,000 characters. Attach the rest as a document.');
  if (text.includes(GAP) && mode === 'reply') throw user('Fill in the parts in square brackets before sending.');

  const today = todayFor(config.timeZone);
  const doc = { ...issue.doc, log: [...(issue.doc.log ?? [])] };

  if (mode === 'note') {
    await postComment(issue.key, text, 'note');
    doc.log.push(logEntry('draft-note', account, sourceKey ? { source: sourceKey } : {}));
    await writeRequestProp(issue.key, doc);
    return { key: issue.key, mode, posted: true, resolved: false };
  }

  if (!isOpen(issue) && issue.doc.release) throw user(`${issue.key} is already answered.`);
  const clean = { ...cleanRelease(files.length ? { ...release, documents: withFiles(release?.documents, files) } : release), answeredAt: today };
  // the fingerprint of what was released goes into the release log now, and into the reply, before anything is published
  const receipt = await receiptFor({ key: issue.key, text: clean.summary, answeredAt: today, at: today, config, when: 'sent' });
  let posted = null;
  if (mode === 'reply') posted = await postComment(issue.key, receipt?.log ? `${withAttached(text, files)}\n\n${receiptLine(receipt)}` : withAttached(text, files), 'reply', files);

  doc.release = clean;
  if (receipt) doc.receipt = receipt;
  else delete doc.receipt;
  doc.events = [...doc.events.filter((e) => e.type !== 'answered'), { type: 'answered', at: today, by: account ?? null }];
  if (mode === 'reply') doc.reply = { body: text, at: today, by: account ?? null };
  if (sourceKey) {
    const { match } = await matchBetween(issue, sourceKey, config).catch(() => ({ match: null }));
    doc.answeredFrom = { key: sourceKey, kind: match?.kind ?? null, score: match?.score ?? null, why: match ? whyOf(match) : null, by: account ?? null, at: today };
  }
  if (group) {
    const corpus = await loadCorpus(issue.projectKey, config);
    const rr = corpus.rr.find((g) => g.members.some((m) => m.key === issue.key));
    if (rr) doc.group = { lead: issue.key, members: rr.members.map((m) => m.key).filter((k) => k !== issue.key) };
  }
  doc.log.push(logEntry(mode === 'reply' ? 'answered' : 'recorded', account, { outcome: clean.outcome, ...(sourceKey ? { source: sourceKey } : {}), ...(doc.group?.lead === issue.key ? { group: doc.group.members.length } : {}), ...(mode === 'reply' ? privacyNote(privacy) : {}), ...fileNote(files) }));
  await writeRequestProp(issue.key, doc);

  let resolved = false;
  // a request whose parts are still with their teams stays open: the workflow check would refuse it anyway
  const leftOpen = resolve && doc.parts?.length ? await openParts(issue.key).catch(() => []) : [];
  if (resolve && !leftOpen.length) resolved = await resolveIssue(issue.key).catch((e) => (console.warn('not resolved', issue.key, e.message), false));
  const next = { ...issue, doc };
  return {
    key: issue.key,
    mode,
    posted,
    resolved,
    ...(leftOpen.length ? { leftOpen } : {}),
    clock: clockOf(next, config, today),
    group: doc.group?.lead === issue.key ? doc.group : null,
    config: publicConfig(config),
  };
}

/** Send the lead's letter to one more member of its round-robin (the UI goes through them one by one). */
export async function answerMember(leadKey, memberKey, account, sentFiles) {
  const files = cleanFiles(sentFiles);
  const config = await getConfig();
  const lead = await loadIssue(assertIssueKey(leadKey), config);
  const g = lead.doc.group;
  if (!g || g.lead !== lead.key || !g.members?.includes(memberKey)) throw user(`${memberKey} isn't in the round-robin answered on ${lead.key}.`);
  if (!lead.doc.release || !lead.doc.reply) throw user(`Answer ${lead.key} first, then send the same answer to the others.`);
  const member = await loadIssue(assertIssueKey(memberKey), config);
  if (member.doc.release) return { key: member.key, skipped: 'already answered' };
  const draft = draftForGroupMember({
    request: { key: member.key, title: member.summary, received: member.doc.received, requester: member.doc.requester },
    lead: { key: lead.key, reply: lead.doc.reply, release: lead.doc.release },
  });
  const today = todayFor(config.timeZone);
  await postComment(member.key, withAttached(draft.body, files), 'reply', files);
  const doc = {
    ...member.doc,
    release: { ...cleanRelease(draft.release), answeredAt: today },
    events: [...member.doc.events, { type: 'answered', at: today, by: account ?? null }],
    reply: { body: draft.body, at: today, by: account ?? null },
    answeredFrom: { key: lead.key, kind: 'round-robin', why: `Round-robin: the same request reached us from several people. Answered together with ${lead.key}.`, by: account ?? null, at: today },
    group: { lead: lead.key },
    log: [...(member.doc.log ?? []), logEntry('answered', account, { source: lead.key, roundRobin: true, ...fileNote(files) })],
  };
  await writeRequestProp(member.key, doc);
  const resolved = await resolveIssue(member.key).catch(() => false);
  return { key: member.key, resolved };
}

/** Exemption checklist for the "Record the answer" form. */
export function exemptionsFor(law) {
  const L = lawOf(law);
  return { law: L.id, label: L.label, exemptions: L.exemptions, alreadyPublished: `${L.alreadyPublished.cite} ${L.alreadyPublished.label}` };
}

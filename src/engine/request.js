import { isIsoDate } from './dates.js';
import { LAWS } from './laws.js';
import { EVENT_TYPES } from './clock.js';

// The record Asked & Answered keeps on each information request (Jira issue property `aa.request`).
//   law, received        which clock runs, from when
//   events               what happened since (clarification, fees, extensions, answered)
//   requester            name, organisation, kind (as entered by the officer or the seeder)
//   release              what was released when it was answered: outcome, documents, exemptions, summary
//   answeredFrom         the earlier request this one was answered from, and why it matched
//   group                round-robin group: the lead request and the others
//   published            disclosure log page for this answer
//   log, reply           what the officer decided and sent
//   receipt              fingerprint of what was released, with every piece and salt, and its release log entry
//   arrival              matched the moment it arrived: when, which earlier answer, which kind
//   demo                 1 when the demo loader made the request
export const REQUEST_PROP = 'aa.request';
export const OUTCOMES = {
  released: 'Released in full',
  'part-released': 'Released in part',
  refused: 'Refused',
  'not-held': 'Information not held',
  'already-published': 'Pointed to a published answer',
  answered: 'Answered (reply on record)',
};

const bad = (m) => {
  throw Object.assign(new Error(m), { user: true });
};

/** A request record with defaults, for an issue that may not have one yet. */
export function requestDoc(stored, { defaultLaw, created }) {
  const doc = stored && typeof stored === 'object' ? stored : {};
  return {
    v: 1,
    law: LAWS[doc.law] ? doc.law : defaultLaw,
    received: isIsoDate(doc.received) ? doc.received : created,
    events: Array.isArray(doc.events) ? doc.events : [],
    requester: doc.requester ?? null,
    release: doc.release ?? null,
    answeredFrom: doc.answeredFrom ?? null,
    group: doc.group ?? null,
    published: doc.published ?? null,
    pub: doc.published?.url ? 1 : 0, // indexed for JQL: issue.property[aa.request].pub = 1
    log: Array.isArray(doc.log) ? doc.log.slice(-50) : [], // decisions: answered from, published, sent to a group
    reply: doc.reply ?? null, // the letter that was sent, so a round-robin can send the same answer
    ...(doc.note ? { note: doc.note } : {}),
    ...(doc.publishPlanned ? { publishPlanned: 1 } : {}),
    ...(doc.termsBy ? { termsBy: doc.termsBy } : {}),
    ...(isIsoDate(doc.termsAt) ? { termsAt: doc.termsAt } : {}),
    ...(Array.isArray(doc.parts) && doc.parts.length ? { parts: doc.parts.slice(0, 16) } : {}),
    ...(doc.checked && typeof doc.checked === 'object' ? { checked: doc.checked } : {}), // officers' word on suggested matches: { [key]: { same, by, at } } // new parts sent to teams as sub-tasks
    ...(doc.arrival ? { arrival: doc.arrival } : {}), // matched when it arrived: when, against which earlier answer
    ...(doc.history ? { history: doc.history } : {}), // past reply read on setup: when, and whether one was found
    ...(doc.receipt?.root && Array.isArray(doc.receipt.leaves) ? { receipt: doc.receipt } : {}), // proof of release: see engine/receipt.js
    ...(doc.demo ? { demo: 1 } : {}), // made by the demo loader; only these are removed by a demo reset
  };
}

/** Validate one clock event coming from the UI or Rovo. */
export function cleanEvent(e, { law, today }) {
  if (!e || !EVENT_TYPES.includes(e.type)) bad('Unknown event');
  if (!isIsoDate(e.at)) bad('Date must be YYYY-MM-DD');
  if (e.at > today) bad('That date is in the future');
  const out = { type: e.type, at: e.at };
  if (e.type === 'extension') {
    const ext = LAWS[law].extensions.find((x) => x.kind === e.kind);
    if (!ext) bad(`${LAWS[law].label} has no such extension`);
    out.kind = ext.kind;
  }
  if (e.note) out.note = String(e.note).slice(0, 300);
  return out;
}

/** Validate what was released, from the "Record the answer" form. */
export function cleanRelease(r = {}) {
  if (!OUTCOMES[r.outcome]) bad('Pick an outcome');
  const documents = (Array.isArray(r.documents) ? r.documents : [])
    .map((d) => (typeof d === 'string' ? { title: d } : d))
    .filter((d) => d?.title && String(d.title).trim())
    .slice(0, 20)
    .map((d) => {
      const url = d.url && /^https:\/\/\S+$/.test(String(d.url)) ? String(d.url) : null;
      return { title: String(d.title).trim().slice(0, 140), ...(url ? { url } : {}) };
    });
  const exemptions = (Array.isArray(r.exemptions) ? r.exemptions : []).map((x) => String(x).slice(0, 80)).slice(0, 10);
  const summary = String(r.summary ?? '').trim().slice(0, 2000);
  if (r.outcome !== 'not-held' && r.outcome !== 'refused' && !summary && !documents.length) bad('Say what was released, or list a document');
  return { outcome: r.outcome, documents, exemptions, summary };
}

/** An officer's word on one suggested match: true (the same question), false (not the same) or null (not said). */
export const officerSaid = (doc, key) => (typeof doc?.checked?.[key]?.same === 'boolean' ? doc.checked[key].same : null);

/**
 * How officers have judged the app's suggestions across a project: a request counts as confirmed when an officer
 * marked a match the same question or answered from it, and as not the same when they marked one so.
 */
export function officerTally(docs) {
  let confirmed = 0;
  let notSame = 0;
  for (const d of docs) {
    const said = Object.values(d?.checked ?? {}).map((c) => c?.same);
    const used = d?.answeredFrom?.key && d.answeredFrom.kind !== 'round-robin';
    if (said.includes(true) || used) confirmed++;
    else if (said.includes(false)) notSame++;
  }
  return { confirmed, notSame, checked: confirmed + notSame };
}

// Other councils' published answers as Teamwork Graph documents, so Rovo Search and Rovo Chat can find how anyone
// answered a question, from anywhere on the site. Only what the councils published goes in: the title, the date,
// the outcome in their words and the link to their answer. Every object is readable by everyone in the workspace,
// because the answers are public already.

export const OBJECT_TYPE = 'atlassian:document';
export const BATCH = 100; // the most objects one setObjects call takes

const OUTCOME = {
  released: 'Released in full',
  'part-released': 'Part released',
  refused: 'Refused',
  'not-held': 'Information not held',
};

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** A stable id for one answer: the council's own reference if it has one, else a hash of its title and date. */
export function answerId(councilId, a) {
  const ref = clip(a.ref, 60).replace(/[^A-Za-z0-9._-]+/g, '-');
  if (ref) return `${councilId}--${ref}`;
  let h = 2166136261;
  for (const ch of `${a.title}|${a.answeredAt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return `${councilId}--${h.toString(36)}`;
}

/**
 * Where a result opens: the council's published answer when the log gave one; otherwise this site's own requests
 * on the same subject, where the request panel shows how other councils answered.
 */
export function answerUrl(a, baseUrl) {
  if (a.url && /^https?:\/\//i.test(a.url)) return a.url;
  const words = clip(a.title, 120).replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
  const base = String(baseUrl ?? '').replace(/\/+$/, '');
  return `${base}/issues/?jql=${encodeURIComponent(`text ~ "${words}" ORDER BY created DESC`)}`;
}

/** The text Rovo reads and searches: who answered what, when, and how. */
export function answerText(council, a) {
  const how = OUTCOME[a.outcome] ?? a.outcome;
  const said = a.said && a.said.toLowerCase() !== how.toLowerCase() ? ` In their words: ${a.said}.` : '';
  const ref = a.ref ? ` Their reference: ${a.ref}.` : '';
  return `${council.name} answered the freedom of information request "${a.title}" on ${a.answeredAt}. Outcome: ${how}.${said}${ref} Published in ${council.name}'s disclosure log.`;
}

/** One answer as a Teamwork Graph document. `seq` must grow each time the same answer is sent again. */
export function answerObject(council, a, { baseUrl, seq }) {
  const at = `${a.answeredAt}T00:00:00.000Z`;
  return {
    schemaVersion: '1.0',
    id: answerId(council.id, a),
    updateSequenceNumber: seq,
    displayName: clip(`${council.name}: ${a.title}`, 255),
    description: clip(`${OUTCOME[a.outcome] ?? a.outcome}, ${a.answeredAt}`, 255),
    url: answerUrl(a, baseUrl),
    createdAt: at,
    lastUpdatedAt: at,
    // a connector without end-user sign-in must scope objects to the workspace; search skips 'EVERYONE' (not a documented principal)
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    [OBJECT_TYPE]: {
      // DOCUMENT, as Atlassian's own connector example and every working connector we compared use. 'web-page' was
      // accepted and stored but never reached the search index; 'WEB_PAGE' is refused outright.
      type: { category: 'DOCUMENT', mimeType: 'text/plain' },
      content: { mimeType: 'text/plain', text: answerText(council, a) },
      labels: ['freedom-of-information', 'disclosure-log', council.id],
    },
  };
}

/** A council's answers in batches of at most BATCH objects, each batch tagged with the council so it can be removed. */
export function councilBatches(council, { baseUrl, seq }) {
  const seen = new Set();
  const objects = [];
  for (const a of council.answers) {
    const o = answerObject(council, a, { baseUrl, seq });
    if (seen.has(o.id)) continue; // two rows with one reference: the first wins
    seen.add(o.id);
    objects.push(o);
  }
  const batches = [];
  for (let i = 0; i < objects.length; i += BATCH) batches.push(objects.slice(i, i + BATCH));
  return batches;
}

/** A fingerprint of what was imported for a council, so an unchanged council isn't sent again. */
export const councilStamp = (c) => `${c.count ?? c.answers?.length ?? 0}|${c.importedAt ?? ''}|${c.newest ?? ''}`;

/**
 * What one run of the sync should do, given the councils as imported and what was sent before: councils to send
 * (new or changed, carrying on from where an unfinished one stopped) and councils to remove (no longer imported).
 */
export function syncPlan(list, synced = {}) {
  const send = [];
  for (const c of list) {
    const was = synced[c.id];
    const stamp = councilStamp(c);
    if (!was || was.stamp !== stamp) send.push({ id: c.id, stamp, from: 0 });
    else if (was.next != null) send.push({ id: c.id, stamp, from: was.next });
  }
  const remove = Object.keys(synced).filter((id) => !list.some((c) => c.id === id));
  return { send, remove };
}

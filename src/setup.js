import { jira, confluence, route } from './data/http.js';
import { adfToText } from './data/adf.js';
import { getConfig, setConfig, writeRequestProp } from './store.js';
import { loadRecords } from './corpus.js';
import { aiStatus } from './ai.js';

// Setting the app up on a team's own site: pick the records project, its portal request type and the disclosure log
// space, see at a glance what works, and turn the replies the team already sent into answers the app can reuse.

const user = (m) => Object.assign(new Error(m), { user: true });
const HISTORY_BATCH = 20;

async function all(get, pick = (p) => p.values ?? []) {
  const out = [];
  let start = 0;
  for (let i = 0; i < 10; i++) {
    const page = await get(start);
    const vals = pick(page);
    out.push(...vals);
    if (page.isLastPage !== false || !vals.length) break;
    start += vals.length;
  }
  return out;
}

/** The service projects and Confluence spaces this person can pick from. */
export async function setupOptions() {
  const desks = await all((start) => jira.get(route`/rest/servicedeskapi/servicedesk?start=${start}&limit=50`));
  const withNames = await Promise.all(
    desks.map(async (d) => {
      let name = d.projectName;
      if (!name) name = (await jira.get(route`/rest/api/3/project/${d.projectKey}`).catch(() => null))?.name ?? d.projectKey;
      return { id: String(d.id), projectKey: d.projectKey, projectName: name };
    }),
  );
  let spaces = [];
  try {
    spaces = ((await confluence.get(route`/wiki/api/v2/spaces?limit=100&sort=name`)).results ?? []).map((s) => ({ key: s.key, name: s.name ?? s.key }));
  } catch (e) {
    console.warn('No Confluence spaces:', e.message);
  }
  return { desks: withNames, spaces };
}

/** The request types of one service project, for the portal's suggestions. */
export async function requestTypesOf(serviceDeskId) {
  if (!/^\d+$/.test(String(serviceDeskId ?? ''))) throw user('Pick a service project first');
  const types = await all((start) => jira.get(route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype?start=${start}&limit=50`));
  return types.map((t) => ({ id: String(t.id), name: t.name }));
}

/** Save the project, request type and space, after checking they belong together. */
export async function saveSetup({ serviceDeskId, requestTypeId, spaceKey }) {
  const { desks, spaces } = await setupOptions();
  const desk = desks.find((d) => d.id === String(serviceDeskId));
  if (!desk) throw user('Pick a service project you can see');
  let type = null;
  if (requestTypeId) {
    type = (await requestTypesOf(desk.id)).find((t) => t.id === String(requestTypeId));
    if (!type) throw user('That request type is not in this project');
  }
  if (spaceKey && !spaces.some((s) => s.key === spaceKey)) throw user(`The space ${spaceKey} doesn't exist, or you can't see it`);
  await setConfig({ projectKey: desk.projectKey, serviceDeskId: desk.id, requestTypeId: type?.id ?? null, spaceKey: spaceKey || null });
  return setupCheck();
}

const pastReply = (r) => !r.open && !r.doc.release && !r.doc.history;

/**
 * What works and what's left, one line each. `state` is ok, todo (something to do) or off (optional and not set).
 * Read with the admin's own access, so the counts are what they can see.
 */
export async function setupCheck() {
  const config = await getConfig();
  const checks = [];
  let records = null;
  if (!config.projectKey) {
    checks.push({ id: 'project', state: 'todo', title: 'Pick the project your requests arrive in' });
  } else {
    try {
      records = await loadRecords(config.projectKey, config);
      const open = records.filter((r) => r.open).length;
      checks.push({ id: 'project', state: 'ok', title: `Requests from ${config.projectKey}`, detail: `${records.length} requests, ${open} open` });
    } catch (e) {
      checks.push({ id: 'project', state: 'todo', title: `Can't read ${config.projectKey}`, detail: e.message });
    }
  }
  if (records) {
    const closed = records.filter((r) => !r.open);
    const answered = closed.filter((r) => r.release).length;
    const toRead = records.filter(pastReply).length;
    checks.push(
      toRead
        ? { id: 'history', state: 'todo', title: `${toRead} closed ${toRead === 1 ? 'request has' : 'requests have'} no answer on record yet`, detail: 'Read the replies you sent, so they can be reused', toRead }
        : { id: 'history', state: 'ok', title: `${answered} past ${answered === 1 ? 'answer' : 'answers'} ready to reuse`, detail: closed.length > answered ? `${closed.length - answered} closed without a reply to reuse` : undefined },
    );
    const arrived = records.filter((r) => r.doc.arrival).sort((a, b) => (a.received < b.received ? 1 : -1))[0];
    checks.push(
      arrived
        ? { id: 'arrival', state: 'ok', title: 'New requests are checked as they arrive', detail: `Latest: ${arrived.key}` }
        : { id: 'arrival', state: 'off', title: 'New requests will be checked as they arrive', detail: 'None has arrived since the app was installed' },
    );
  }
  checks.push(
    config.requestTypeId
      ? { id: 'portal', state: 'ok', title: 'Published answers show on the portal', detail: 'While people type a request' }
      : { id: 'portal', state: 'off', title: 'Portal suggestions are off', detail: 'Pick the request type people use to ask' },
  );
  checks.push(
    config.spaceKey
      ? { id: 'space', state: 'ok', title: `Disclosure log in the ${config.spaceKey} space` }
      : { id: 'space', state: 'off', title: 'No disclosure log space yet', detail: 'Pick a Confluence space to publish answers to' },
  );
  const ai = await aiStatus({ fresh: false }).catch(() => ({ available: false }));
  checks.push(
    ai.available
      ? { id: 'ai', state: 'ok', title: 'AI checks are on' }
      : { id: 'ai', state: 'off', title: ai.enabled === false ? 'AI checks are off' : 'AI checks are not available yet', detail: ai.enabled === false ? undefined : 'Everything else works without them' },
  );
  return {
    config: { projectKey: config.projectKey, serviceDeskId: config.serviceDeskId, requestTypeId: config.requestTypeId, spaceKey: config.spaceKey },
    checks,
    ready: checks.every((c) => c.state !== 'todo'),
  };
}

/** A sent reply as plain text, without its greeting and sign-off. */
export function replyText(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n');
  while (lines.length && (!lines[0].trim() || /^(dear|hi|hello)\b/i.test(lines[0].trim()))) lines.shift();
  const end = lines.findIndex((l) => /^(yours (sincerely|faithfully)|kind regards|best regards|many thanks|regards|thank you)[,.]?\s*$/i.test(l.trim()));
  if (end >= 0) lines.length = end;
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const bodyText = (b) => (typeof b === 'string' ? b : adfToText(b));

/** The last reply the requester could see, or null. Agent replies on a customer request are public comments. */
async function lastPublicReply(issueKey) {
  const res = await jira.get(route`/rest/api/3/issue/${issueKey}/comment?orderBy=-created&maxResults=20&expand=properties`);
  const comments = [...(res.comments ?? [])].reverse();
  const visible = (c) => c.jsdPublic !== false && c.public !== false && !(c.properties ?? []).some((p) => p.key === 'sd.public.comment' && p.value?.internal);
  const c = comments.find((x) => visible(x) && bodyText(x.body).trim());
  return c ? replyText(bodyText(c.body)) : null;
}

/**
 * Turn the next batch of closed requests with no recorded answer into answers, from the last reply each requester was
 * sent. Requests closed without a reply are marked as read, so they aren't read again, and never become answers.
 * Call again until `remaining` is 0.
 */
export async function readPastReplies() {
  const config = await getConfig();
  if (!config.projectKey) throw user('Pick the project your requests arrive in first');
  const records = await loadRecords(config.projectKey, config);
  const todo = records.filter(pastReply);
  const batch = todo.slice(0, HISTORY_BATCH);
  const today = new Date().toISOString().slice(0, 10);
  let recorded = 0;
  for (const r of batch) {
    const text = await lastPublicReply(r.key).catch(() => null);
    const doc = { ...r.doc, history: { read: today, found: !!text } };
    if (text) {
      doc.release = { outcome: 'answered', summary: text.slice(0, 2000), documents: [], exemptions: [], answeredAt: r.resolved ?? r.received, from: 'past-reply' };
      recorded++;
    }
    await writeRequestProp(r.key, doc);
  }
  return { read: batch.length, recorded, remaining: todo.length - batch.length };
}

import { jira, route } from './data/http.js';
import { adfToText } from './data/adf.js';
import { requestDoc, REQUEST_PROP } from './engine/request.js';
import { todayIn } from './engine/dates.js';
import { buildIndex } from './engine/matcher.js';
import { roundRobinGroups, repeatClusters } from './engine/groups.js';

// Everything a project has been asked, as matching sees it. Read from Jira with the reader's own access (officers) or
// as the app (the portal, which only ever gets published answers out of it). One search call per 100 requests.

export const CORPUS_FIELDS = 'summary,description,created,status,resolutiondate,duedate,assignee,reporter,issuetype,parent';
export const CORPUS_MAX = 2000;
const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}$/;

export function assertProjectKey(key) {
  if (key == null) throw Object.assign(new Error('No requests project is set yet. Load the demo from the Asked & Answered settings page, or open the desk from your service project.'), { user: true });
  if (typeof key !== 'string' || !PROJECT_KEY_RE.test(key)) throw Object.assign(new Error('Invalid project key'), { user: true });
  return key;
}

/** One Jira issue (search result shape) as a matching record. */
export function recordOf(issue, config) {
  const f = issue.fields ?? {};
  const created = todayIn(config.timeZone, new Date(f.created ?? Date.now()));
  const doc = requestDoc(issue.properties?.[REQUEST_PROP], { defaultLaw: config.law, created });
  const done = f.status?.statusCategory?.key === 'done';
  return {
    key: issue.key,
    id: issue.id,
    title: f.summary ?? '',
    text: adfToText(f.description).trim(),
    received: doc.received,
    open: !done,
    status: f.status?.name ?? '',
    dueDate: f.duedate ?? null,
    assignee: f.assignee?.displayName ?? null,
    requester: doc.requester ?? (f.reporter?.displayName ? { name: f.reporter.displayName } : null),
    law: doc.law,
    events: doc.events,
    release: doc.release,
    answeredFrom: doc.answeredFrom,
    group: doc.group?.lead ?? null,
    groupLead: doc.group?.lead === issue.key,
    published: doc.published,
    resolved: f.resolutiondate ? todayIn(config.timeZone, new Date(f.resolutiondate)) : null,
    doc,
  };
}

/** All requests in a project, oldest first. `client` is jira (as the user) or jiraApp. */
export async function loadRecords(projectKey, config, { client = jira, jql: extra = '' } = {}) {
  const jql = `project = "${assertProjectKey(projectKey)}"${extra ? ` AND ${extra}` : ''} ORDER BY created ASC`;
  const out = [];
  let token;
  do {
    const page = await client.get(
      token
        ? route`/rest/api/3/search/jql?jql=${jql}&fields=${CORPUS_FIELDS}&properties=${REQUEST_PROP}&maxResults=100&nextPageToken=${token}`
        : route`/rest/api/3/search/jql?jql=${jql}&fields=${CORPUS_FIELDS}&properties=${REQUEST_PROP}&maxResults=100`,
    );
    // a team's sub-task for one question of a request is part of that request, not a request of its own
    for (const i of page.issues ?? []) if (!i.fields?.parent && !i.fields?.issuetype?.subtask) out.push(recordOf(i, config));
    token = page.isLast === false || page.nextPageToken ? page.nextPageToken : undefined;
  } while (token && out.length < CORPUS_MAX);
  return out.sort((a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : Number(a.id) - Number(b.id)));
}

/** Records, the matching index, round-robin groups and repeat clusters in one go. */
export async function loadCorpus(projectKey, config, opts) {
  const records = await loadRecords(projectKey, config, opts);
  const index = buildIndex(records);
  const rr = roundRobinGroups(index, { days: config.roundRobinDays });
  const clusters = repeatClusters(index, { rr });
  return { records, index, rr, clusters };
}

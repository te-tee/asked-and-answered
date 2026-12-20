import { jira, route } from './data/http.js';
import { adfToText } from './data/adf.js';
import { getConfig, readRequestProp, writeRequestProp } from './store.js';
import { computeClock } from './engine/clock.js';
import { requestDoc, cleanEvent } from './engine/request.js';
import { todayIn, assertDate } from './engine/dates.js';
import { today as todayFor } from './now.js';
import { lawOf } from './engine/laws.js';

export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}-[1-9][0-9]{0,8}$/;
export function assertIssueKey(key) {
  if (typeof key !== 'string' || !ISSUE_KEY_RE.test(key)) throw Object.assign(new Error('Invalid issue key'), { user: true });
  return key;
}

const ISSUE_FIELDS = 'summary,description,created,status,duedate,resolutiondate,reporter,assignee,project,issuetype,parent';

/** The issue as Asked & Answered sees it (read as the current user, so access is checked by Jira). */
export async function loadIssue(issueKey, config) {
  const issue = await jira.get(route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS}&properties=aa.request`);
  const f = issue.fields ?? {};
  const created = todayIn(config.timeZone, new Date(f.created ?? Date.now()));
  const stored = issue.properties?.['aa.request'] ?? (await readRequestProp(issueKey));
  return {
    key: issue.key,
    id: issue.id,
    projectKey: f.project?.key,
    summary: f.summary ?? '',
    text: adfToText(f.description).trim(),
    status: f.status?.name ?? '',
    statusCategory: f.status?.statusCategory?.key ?? 'new',
    dueDate: f.duedate ?? null,
    resolved: f.resolutiondate ? todayIn(config.timeZone, new Date(f.resolutiondate)) : null,
    assignee: f.assignee?.displayName ?? null,
    // a part sent to a team (a sub-task) is not a request of its own
    subtask: f.issuetype?.subtask === true,
    parentKey: f.parent?.key ?? null,
    doc: requestDoc(stored, { defaultLaw: config.law, created }),
  };
}

export function clockOf(issue, config, today = todayFor(config.timeZone)) {
  return computeClock({ law: issue.doc.law, received: issue.doc.received, events: issue.doc.events, today, closures: config.closures });
}

/** Keep Jira's own Due date field in step with the legal clock, so queues, filters and SLAs see it. */
async function syncDueDate(issue, clock) {
  const want = clock.state === 'paused' ? null : clock.dueDate;
  if (want === issue.dueDate) return true;
  try {
    await jira.put(route`/rest/api/3/issue/${issue.key}`, { fields: { duedate: want } });
    return true;
  } catch (e) {
    console.warn('due date not synced', issue.key, e.status ?? e.message);
    return false;
  }
}

export async function getRequest(issueKey) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const clock = clockOf(issue, config);
  return { issue, clock, config: publicConfig(config) };
}

export function publicConfig(c) {
  return { law: c.law, timeZone: c.timeZone, orgName: c.orgName, ruleOfThree: c.ruleOfThree, hoursPerRequest: c.hoursPerRequest, projectKey: c.projectKey, spaceKey: c.spaceKey };
}

/** Record a clock event (clarification, fees, extension) and re-time the request. */
export async function recordEvent(issueKey, event, account) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const today = todayFor(config.timeZone);
  const ev = cleanEvent(event, { law: issue.doc.law, today });
  const doc = { ...issue.doc, events: [...issue.doc.events, { ...ev, by: account ?? null }] };
  await writeRequestProp(issue.key, doc);
  const next = { ...issue, doc };
  const clock = clockOf(next, config, today);
  await syncDueDate(issue, clock);
  return { issue: next, clock, config: publicConfig(config) };
}

/** Change the law or received date (e.g. the request was received by post a few days before it was logged). */
export async function setTerms(issueKey, { law, received }, account) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const doc = { ...issue.doc };
  if (law) doc.law = lawOf(law).id;
  if (received) {
    doc.received = assertDate(received, 'received date');
    if (doc.received > todayFor(config.timeZone)) throw Object.assign(new Error('Received date is in the future'), { user: true });
  }
  doc.termsBy = account ?? null;
  doc.termsAt = todayFor(config.timeZone);
  await writeRequestProp(issue.key, doc);
  const next = { ...issue, doc };
  const clock = clockOf(next, config);
  await syncDueDate(issue, clock);
  return { issue: next, clock, config: publicConfig(config) };
}

const ACCOUNT_RE = /^[A-Za-z0-9:_-]{1,128}$/;
/** Display names for the people a request's history names, as the viewer's own Jira shows them. At most 8. */
export async function peopleNames(ids) {
  const want = [...new Set((Array.isArray(ids) ? ids : []).map(String).filter((id) => ACCOUNT_RE.test(id)))].slice(0, 8);
  const out = {};
  await Promise.all(
    want.map(async (id) => {
      const u = await jira.get(route`/rest/api/3/user?accountId=${id}`).catch(() => null);
      if (u?.displayName) out[id] = u.displayName;
    }),
  );
  return out;
}

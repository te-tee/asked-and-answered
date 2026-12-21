import { jira, route } from './data/http.js';
import { textToAdf } from './data/adf.js';
import { getConfig, readRequestProp, writeRequestProp } from './store.js';
import { assertIssueKey, loadIssue, clockOf } from './service.js';
import { checkMatch } from './ai.js';
import { askedBefore } from './desk.js';
import { requestDoc } from './engine/request.js';
import { lawOf } from './engine/laws.js';
import { workingDayTest } from './engine/holidays.js';
import { formatDate } from './engine/dates.js';
import { newPartsOf, routePart, internalDue, PART_LABEL, MAX_PARTS } from './engine/parts.js';
import { today as todayFor } from './now.js';

// New parts of a request, sent to the teams that hold the information as Jira sub-tasks of the request. Each one goes
// to the team (component) whose words it shares, or waits unassigned when no team fits, with a date worked back from
// the legal deadline. The request's own panel lists them and their status.

const user = (m) => Object.assign(new Error(m), { user: true });

async function subtaskType(projectKey) {
  const res = await jira.get(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes?maxResults=50`);
  const types = res?.issueTypes ?? res?.values ?? [];
  return types.find((t) => t.subtask === true) ?? null;
}

async function teamsOf(projectKey) {
  const res = await jira.get(route`/rest/api/3/project/${projectKey}/components`).catch(() => []);
  return (Array.isArray(res) ? res : res?.values ?? []).map((c) => ({ id: String(c.id), name: c.name, description: c.description ?? '' }));
}

function describePart({ issue, text, due, legalDue, team, whole }) {
  return [
    whole ? `New request ${issue.key}: "${issue.summary}". Nothing answered before covers it.` : `Part of ${issue.key}: "${issue.summary}".`,
    '',
    whole ? `The request: ${issue.text || issue.summary}` : `The requester asks for: ${text}`,
    '',
    legalDue && legalDue < due
      ? `The legal deadline for the whole request was ${formatDate(legalDue, { weekday: true })} and has passed, so please reply here with the information by ${formatDate(due, { weekday: true })}.`
      : `Please reply here with the information by ${formatDate(due, { weekday: true })}${legalDue ? `. The legal deadline for the whole request is ${formatDate(legalDue, { weekday: true })}` : ''}.`,
    `This is part of ${issue.key}, not a new request: the requester sees nothing until the records team replies.`,
    team ? `Sent to ${team} by Asked & Answered.` : 'No team matched this part, so it is unassigned: pick the team that holds the information.',
    'The records team adds your answer to the letter and sends it.',
  ].join('\n');
}

/**
 * Create a sub-task for each new part not sent yet. With no earlier answer (sourceKey null) the whole request is new:
 * it goes as one sub-task to the team whose words it shares. Returns the parts and their status.
 */
export async function askTeams(issueKey, sourceKey, account) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  if (sourceKey != null) assertIssueKey(sourceKey);
  if (issue.subtask) throw user('This is already a part sent to a team.');
  if (issue.statusCategory === 'done' || issue.doc.release) throw user(`${issue.key} is already answered.`);
  // a round-robin is answered once, at its lead, so the teams are asked once too
  const rr = (await askedBefore(issue.key).catch(() => null))?.roundRobin;
  if (rr && !rr.isLead) throw user(`Ask the teams from ${rr.lead}, which answers this round-robin.`);
  const whole = sourceKey == null;
  let parts;
  if (whole) parts = [issue.summary.trim() || issue.key];
  else {
    const check = await checkMatch(issue.key, sourceKey);
    parts = newPartsOf(check);
    if (!parts.length) throw user(check?.available ? 'The earlier answer covers everything asked, so there is nothing new to send.' : 'The AI check is not available, so the new parts are not known. Ask the teams yourself.');
  }
  const sent = new Set((issue.doc.parts ?? []).map((p) => p.text));
  const todo = parts.filter((p) => !sent.has(p)).slice(0, MAX_PARTS);
  if (!todo.length) return partsStatus(issue.key);

  const type = await subtaskType(issue.projectKey);
  if (!type) throw user('This project has no sub-task type, so the parts can\'t be sent as sub-tasks. Add one in the project\'s work types, or ask the teams yourself.');
  const teams = await teamsOf(issue.projectKey);
  const today = todayFor(config.timeZone);
  const clock = clockOf(issue, config, today);
  const legalDue = clock.state === 'paused' ? null : clock.dueDate;
  const due = internalDue({ legalDue, today, isWorking: workingDayTest(lawOf(issue.doc.law).calendar, config.closures) });

  const made = [];
  for (const text of todo) {
    const team = routePart(whole ? `${issue.summary} ${issue.text}` : text, teams);
    const fields = {
      project: { key: issue.projectKey },
      parent: { key: issue.key },
      issuetype: { id: String(type.id) },
      summary: (whole ? `Team part of ${issue.key} (the whole request): ${text}` : `Team part of ${issue.key}: ${text}`).slice(0, 250),
      description: textToAdf(describePart({ issue, text, due, legalDue, team: team?.name, whole })),
      labels: [PART_LABEL],
      duedate: due,
      ...(team ? { components: [{ id: team.id }] } : {}),
    };
    let created;
    try {
      created = await jira.post(route`/rest/api/3/issue`, { fields });
    } catch (e) {
      if (e.status !== 400) throw e;
      // some sites leave the due date or components off the sub-task screen: create it without them
      const { duedate, components, labels, ...rest } = fields;
      created = await jira.post(route`/rest/api/3/issue`, { fields: rest });
    }
    made.push({ text, ...(whole ? { whole: true } : {}), key: created.key, team: team?.name ?? null, due, at: new Date().toISOString(), by: account ?? null });
  }

  // re-read just before writing, so nothing written since is lost
  const fresh = await readRequestProp(issue.key);
  const base = fresh ? requestDoc(fresh, { defaultLaw: config.law, created: issue.doc.received }) : issue.doc;
  await writeRequestProp(issue.key, {
    ...base,
    parts: [...(base.parts ?? []), ...made].slice(0, MAX_PARTS * 2),
    log: [...(base.log ?? []), { what: 'parts-asked', at: new Date().toISOString(), by: account ?? null, count: made.length, ...(whole ? { whole: true } : {}), teams: [...new Set(made.map((m) => m.team).filter(Boolean))] }],
  });
  return partsStatus(issue.key);
}

/** The parts sent to teams and where each stands, read from Jira with the viewer's own access. */
export async function partsStatus(issueKey) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const parts = await Promise.all(
    (issue.doc.parts ?? []).slice(0, MAX_PARTS * 2).map(async (p) => {
      const t = await jira.get(route`/rest/api/3/issue/${p.key}?fields=status,assignee,duedate`).catch(() => null);
      if (!t) return { ...p, gone: true, done: false };
      const f = t.fields ?? {};
      return { ...p, status: f.status?.name ?? '', done: f.status?.statusCategory?.key === 'done', due: f.duedate ?? p.due, assignee: f.assignee?.displayName ?? null };
    }),
  );
  return { issueKey: issue.key, parts, open: parts.filter((p) => !p.done && !p.gone).length };
}

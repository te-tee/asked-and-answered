import { jira, route } from './data/http.js';
import { textToAdf } from './data/adf.js';
import { getConfig, writeRequestProp } from './store.js';
import { assertIssueKey, loadIssue, clockOf } from './service.js';
import { loadCorpus } from './corpus.js';
import { partsOf } from './engine/parts.js';
import { lawOf } from './engine/laws.js';
import { workingDayTest } from './engine/holidays.js';
import { addDays, formatDate, maxDate } from './engine/dates.js';
import { today as todayFor } from './now.js';

// The new questions of a request go to the team that holds the information, as Jira sub-tasks on the request itself:
// the question only (never who asked), an internal due date worked back from the legal deadline, nobody assigned
// unless the team picks it up. When a sub-task is done, the question shows "back" and the officer fills its gap.

const user = (m) => Object.assign(new Error(m), { user: true });
const answered = (r) => !r.open && !!r.release;
const LEAD_DAYS = 5; // working days kept back for the records team to write the reply

/** The working day `n` working days before `date`. */
export function workingDaysBefore(date, n, isWorking) {
  let d = date;
  for (let left = n; left > 0; ) {
    d = addDays(d, -1);
    if (isWorking(d)) left--;
  }
  return d;
}

/** The request's questions, each with what was asked of a team and whether it came back. Read-only. */
export async function asksOf(doc) {
  const asks = Array.isArray(doc?.asks) ? doc.asks : [];
  return Promise.all(
    asks.map(async (a) => {
      if (!a.task) return { ...a, back: false };
      const t = await jira.get(route`/rest/api/3/issue/${a.task}?fields=status`).catch(() => null);
      return { ...a, back: t?.fields?.status?.statusCategory?.key === 'done', status: t?.fields?.status?.name ?? null };
    }),
  );
}

/** Ask the team that holds it for question `n` of `issueKey`: a sub-task, or an internal note where sub-tasks are off. */
export async function askTeam(issueKey, n, account) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config); // as the user: proves they can see the request
  if (issue.statusCategory === 'done' || issue.doc.release) throw user(`${issue.key} is already answered.`);
  const corpus = await loadCorpus(issue.projectKey, config);
  const q = corpus.index.byKey.get(issue.key);
  const part = (q && partsOf(corpus.index, q, { filter: answered }))?.find((p) => p.n === Number(n));
  if (!part) throw user(`${issue.key} has no question ${n}.`);
  if (part.status === 'answered') throw user(`Question ${part.n} was answered before: draft it from ${part.match.key} instead.`);
  const asks = Array.isArray(issue.doc.asks) ? issue.doc.asks : [];
  const done = asks.find((a) => a.n === part.n);
  if (done) return { already: true, ask: done };

  const today = todayFor(config.timeZone);
  const clock = clockOf(issue, config, today);
  const isWorking = workingDayTest(lawOf(issue.doc.law).calendar, config.closures);
  const due = clock.dueDate ? maxDate(today, workingDaysBefore(clock.dueDate, LEAD_DAYS, isWorking)) : null;
  const text = [
    `Question ${part.n} of ${issue.key}, a freedom of information request:`,
    '',
    part.text,
    '',
    `The records team needs this to answer it.${due ? ` Please reply here by ${formatDate(due, { year: true })}` : ''}${clock.dueDate ? `; the legal deadline is ${formatDate(clock.dueDate, { year: true })}.` : '.'}`,
    'Mark this done when you have answered. Who asked is not shared: requests are answered the same whoever asks.',
  ].join('\n');

  const meta = await jira.get(route`/rest/api/3/issue/createmeta/${issue.projectKey}/issuetypes`).catch(() => null);
  const sub = (meta?.issueTypes ?? meta?.values ?? []).find((t) => t.subtask);
  let task = null;
  if (sub) {
    const created = await jira.post(route`/rest/api/3/issue`, {
      fields: {
        project: { key: issue.projectKey },
        parent: { key: issue.key },
        issuetype: { id: sub.id },
        summary: `${part.team}: question ${part.n} of ${issue.key}`.slice(0, 250),
        description: textToAdf(text),
        ...(due ? { duedate: due } : {}),
        labels: ['foi-question'],
      },
    });
    task = created.key;
  } else {
    // no sub-task type in this project: the ask is an internal note on the request, tracked the same way
    await jira.post(route`/rest/servicedeskapi/request/${issue.key}/comment`, { body: `Asked ${part.team}:\n\n${text}`, public: false });
  }
  const ask = { n: part.n, team: part.team, task, due, at: today, by: account ?? null };
  await writeRequestProp(issue.key, { ...issue.doc, asks: [...asks, ask].slice(0, 20) });
  return { ask };
}

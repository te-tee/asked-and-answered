import { jiraApp, route } from './data/http.js';
import { getConfig, writeRequestProp } from './store.js';
import { assertIssueKey, loadIssue } from './service.js';
import { today as todayFor } from './now.js';

// The officer's word on a suggestion: "same question" or "not the same". A rejected earlier answer is never suggested
// for this request again and its label comes off Jira's queue; confirmations and rejections add up to the desk's
// "officers confirmed N of M", a measure of the matcher on this council's own requests.

const user = (m) => Object.assign(new Error(m), { user: true });
const ARRIVAL_LABELS = ['answered-before', 'partly-answered'];

export async function judgeMatch(issueKey, matchKey, says, account) {
  if (!['same', 'not'].includes(says)) throw user('Say whether it is the same question ("same") or not ("not").');
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config); // as the user: they can see both requests
  const other = await loadIssue(assertIssueKey(matchKey), config);
  if (other.key === issue.key) throw user('A request cannot match itself.');
  const verdicts = (issue.doc.verdicts ?? []).filter((v) => v.key !== other.key);
  verdicts.push({ key: other.key, says, by: account ?? null, at: todayFor(config.timeZone) });
  await writeRequestProp(issue.key, { ...issue.doc, verdicts: verdicts.slice(-30) });
  if (says === 'not' && issue.doc.arrival?.matched === other.key) {
    await jiraApp.put(route`/rest/api/3/issue/${issue.key}`, { update: { labels: ARRIVAL_LABELS.map((remove) => ({ remove })) } }).catch((e) => console.warn('verdict label', e.status ?? e.message));
  }
  return { verdicts };
}

/** Keys the officer said are not the same as this request: never suggested for it again. */
export const rejectedFor = (doc) => new Set((doc?.verdicts ?? []).filter((v) => v.says === 'not').map((v) => v.key));
export const confirmedFor = (doc) => new Set((doc?.verdicts ?? []).filter((v) => v.says === 'same').map((v) => v.key));

/** Across the project: suggestions officers checked, by saying so or by answering from them. */
export function officerChecks(records) {
  let confirmed = 0;
  let rejected = 0;
  for (const r of records) {
    const said = new Map((r.doc?.verdicts ?? []).map((v) => [v.key, v.says]));
    const from = r.doc?.answeredFrom;
    if (from?.key && ['same', 'partial'].includes(from.kind) && !said.has(from.key)) said.set(from.key, 'same');
    for (const s of said.values()) s === 'same' ? confirmed++ : rejected++;
  }
  return { confirmed, rejected, checked: confirmed + rejected };
}

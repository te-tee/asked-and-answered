import { getConfig, readRequestProp, writeRequestProp } from './store.js';
import { jiraApp, route } from './data/http.js';
import { assertIssueKey, loadIssue } from './service.js';
import { requestDoc } from './engine/request.js';
import { askedBefore } from './desk.js';

// An officer's word on a suggested match: "the same question" or "not the same". The app only suggests; this is the
// officer deciding, kept on the request so the desk can say how often officers agreed with the app.

/** same: true, false, or null to take back what was said. Returns "Asked before" as it now reads. */
export async function judgeMatch(issueKey, sourceKey, same, account) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config); // the officer can see the request
  assertIssueKey(sourceKey);
  if (sourceKey === issue.key) throw Object.assign(new Error('A request can\'t match itself.'), { user: true });
  if (![true, false, null].includes(same)) throw Object.assign(new Error('Say whether it is the same question.'), { user: true });
  await loadIssue(sourceKey, config); // and the earlier answer
  // re-read just before writing, so nothing written since is lost
  const fresh = await readRequestProp(issue.key);
  const base = fresh ? requestDoc(fresh, { defaultLaw: config.law, created: issue.doc.received }) : issue.doc;
  const checked = { ...(base.checked ?? {}) };
  if (same === null) delete checked[sourceKey];
  else checked[sourceKey] = { same, by: account ?? null, at: new Date().toISOString() };
  // keep it small: a request is rarely judged against more than a few earlier answers
  const keep = Object.fromEntries(Object.entries(checked).sort((a, b) => (a[1].at < b[1].at ? 1 : -1)).slice(0, 8));
  const log = same === null ? base.log : [...(base.log ?? []), { what: 'match-checked', at: new Date().toISOString(), by: account ?? null, source: sourceKey, same }];
  await writeRequestProp(issue.key, { ...base, checked: keep, log });
  // the label the arrival trigger put on Jira's queue goes when the officer says the match it named is not the same
  if (same === false && base.arrival?.matched === sourceKey) {
    await jiraApp.put(route`/rest/api/3/issue/${issue.key}`, { update: { labels: ['answered-before', 'partly-answered'].map((remove) => ({ remove })) } }).catch((e) => console.warn('match label', e.status ?? e.message));
  }
  return askedBefore(issue.key);
}

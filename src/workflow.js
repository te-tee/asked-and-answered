import { jira, route } from './data/http.js';
import { pickDoneTransition } from './seed/transitions.js';

/** Close a request properly (not "Canceled"): up to 3 steps through the workflow. Returns whether it got there. */
export async function resolveIssue(issueKey) {
  for (let hop = 0; hop < 3; hop++) {
    const { transitions } = await jira.get(route`/rest/api/3/issue/${issueKey}/transitions`);
    const pick = pickDoneTransition(transitions);
    if (!pick) return false;
    const body = { transition: { id: pick.transition.id } };
    if (pick.final) {
      await jira
        .post(route`/rest/api/3/issue/${issueKey}/transitions`, { ...body, fields: { resolution: { name: 'Done' } } })
        .catch(() => jira.post(route`/rest/api/3/issue/${issueKey}/transitions`, body));
      return true;
    }
    await jira.post(route`/rest/api/3/issue/${issueKey}/transitions`, body);
  }
  return false;
}

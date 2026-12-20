import { jiraApp, route, runAsApp, runAsUser } from './data/http.js';
import { readRequestProp } from './store.js';

// A Jira workflow validator: a request can't be resolved while a part sent to a team is still open, so a request
// asked in parts isn't closed with half its answer missing. Add it to the Resolve transition of the requests
// workflow (Project settings > Workflows > Resolve > Validators > "Parts sent to teams are answered").

const MAX = 16;

/** The parts of a request still open, read as the app. */
export async function openParts(issueKey) {
  const doc = await readRequestProp(issueKey, jiraApp);
  const parts = Array.isArray(doc?.parts) ? doc.parts.slice(0, MAX) : [];
  const open = [];
  for (const p of parts) {
    const t = await jiraApp.get(route`/rest/api/3/issue/${p.key}?fields=status`).catch((e) => (e?.status === 404 ? 'gone' : null));
    if (t === 'gone') continue; // a sub-task someone deleted no longer holds the request up
    if (t === null || t?.fields?.status?.statusCategory?.key !== 'done') open.push(p.key);
  }
  return open;
}

/** Forge jira:workflowValidator handler: { result: true } lets the transition through. */
export async function partsValidator(event) {
  runAsApp();
  try {
    const key = event?.issue?.key;
    if (!key) return { result: true };
    const open = await openParts(key);
    if (!open.length) return { result: true };
    return {
      result: false,
      errorMessage: `${open.length === 1 ? 'A part sent to a team is' : `${open.length} parts sent to teams are`} still open (${open.join(', ')}). Put the team's answer in the letter, close the ${open.length === 1 ? 'sub-task' : 'sub-tasks'}, then resolve.`,
    };
  } catch (e) {
    // a check that can't run shouldn't stop the team working: let it through and say why in the logs
    console.warn('parts validator', e?.status ?? e?.message);
    return { result: true };
  } finally {
    runAsUser();
  }
}

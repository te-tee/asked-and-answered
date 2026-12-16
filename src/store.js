import { DEFAULT_CONFIG } from './engine/config.js';
import { REQUEST_PROP } from './engine/request.js';
import { jira, jiraApp, route } from './data/http.js';

// Shared state lives in Jira, so every entry point reads the same thing:
//   Forge app property  asked-answered-config  -> team settings (law, time zone, closures, project, space, …)
//   issue property      aa.request             -> the request record (clock events, release, match, group, publish)
// Reads keep the invocation's identity (asUser in the panel and desk), so people only see requests they can browse.
// Writes to Asked & Answered's own properties go asApp, after an asUser read proved access.

const CONFIG_PROP = 'asked-answered-config';
const notFound = (e) => e?.status === 404;

async function readAppConfig() {
  try {
    const res = await jiraApp.get(route`/rest/forge/1/app/properties/${CONFIG_PROP}`);
    const v = res?.value;
    return (typeof v === 'string' ? JSON.parse(v) : v) ?? {};
  } catch (e) {
    if (notFound(e)) return {};
    throw e;
  }
}

export async function getConfig() {
  return { ...DEFAULT_CONFIG, ...(await readAppConfig()) };
}

export async function setConfig(patch) {
  const next = { ...(await readAppConfig()), ...patch };
  await jiraApp.put(route`/rest/forge/1/app/properties/${CONFIG_PROP}`, next);
  return { ...DEFAULT_CONFIG, ...next };
}

export async function readRequestProp(issueKey, client = jira) {
  try {
    return (await client.get(route`/rest/api/3/issue/${issueKey}/properties/${REQUEST_PROP}`))?.value ?? null;
  } catch (e) {
    if (notFound(e)) return null;
    throw e;
  }
}

export const writeRequestProp = (issueKey, doc) => jiraApp.put(route`/rest/api/3/issue/${issueKey}/properties/${REQUEST_PROP}`, doc);

import { asUser, asApp, route, assumeTrustedRoute } from '@forge/api';

// Thin wrappers that throw readable errors. Product reads run asUser() by default so Jira/Confluence
// permissions apply to whoever is looking. Contexts without a user (portal, triggers) switch to asApp.

const path = (r) => r?.value ?? String(r); // Route objects stringify as [object Object]

// An HTML error page (a proxy's 503) is cut down to its title, so an admin never sees markup.
const readable = (text) => {
  if (!/^\s*<(!doctype|html)/i.test(text)) return text.slice(0, 300);
  const title = text.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
  return title ? `${title.slice(0, 200)} (the service was briefly unavailable; try again)` : 'the service was briefly unavailable; try again';
};

async function handle(res, what) {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`${what} failed (${res.status}): ${readable(text)}`);
    err.status = res.status;
    throw err;
  }
  return text ? JSON.parse(text) : null;
}

// A brief outage (a proxy 503, a rate limit) is tried again for reads, updates and deletes. A create is never
// repeated: it could file the same thing twice.
const BRIEF = new Set([429, 502, 503, 504]);
let pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const __setPauseForTests = (fn) => (pause = fn ?? ((ms) => new Promise((r) => setTimeout(r, ms))));
async function again(make, method) {
  if (method === 'POST') return make();
  let res;
  for (let i = 0; i < 3; i++) {
    res = await make();
    if (!BRIEF.has(res?.status)) return res;
    if (i < 2) await pause(400 * (i + 1));
  }
  return res;
}

const json = (body, headers = {}) => ({
  headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

// Default is asUser. Contexts without a user (portal panel, triggers) switch to asApp for the invocation.
// Forge runs one invocation per runtime at a time, so a module-level flag is safe.
let mode = 'user';
export const runAsApp = () => (mode = 'app');
export const runAsUser = () => (mode = 'user');
// Tests swap in a fake Jira/Confluence (test/fakeAtlassian.js); production uses @forge/api.
let forge = { asUser, asApp };
export const __setForgeForTests = (impl) => (forge = impl ?? { asUser, asApp });
const who = () => (mode === 'app' ? forge.asApp() : forge.asUser());

export const jira = {
  get: async (r) => handle(await again(() => who().requestJira(r, { headers: { Accept: 'application/json' } })), `GET ${path(r)}`),
  post: async (r, body, headers) => handle(await who().requestJira(r, { method: 'POST', ...json(body, headers) }), `POST ${path(r)}`),
  put: async (r, body) => handle(await again(() => who().requestJira(r, { method: 'PUT', ...json(body) })), `PUT ${path(r)}`),
  del: async (r) => handle(await again(() => who().requestJira(r, { method: 'DELETE' })), `DELETE ${path(r)}`),
};

// Always asApp: writes to Asked & Answered's own Jira properties (request record, settings). Callers check access first.
export const jiraApp = {
  get: async (r) => handle(await again(() => forge.asApp().requestJira(r, { headers: { Accept: 'application/json' } })), `GET ${path(r)}`),
  post: async (r, body) => handle(await forge.asApp().requestJira(r, { method: 'POST', ...json(body) }), `POST ${path(r)}`),
  put: async (r, body) => handle(await again(() => forge.asApp().requestJira(r, { method: 'PUT', ...json(body) })), `PUT ${path(r)}`),
  del: async (r) => handle(await again(() => forge.asApp().requestJira(r, { method: 'DELETE' })), `DELETE ${path(r)}`),
};

// Forge throws some errors (e.g. NEEDS_AUTHENTICATION_ERR) before any HTTP response; name the call so logs say which.
const tag = (what) => (e) => {
  e.message = `${what}: ${e.message}`;
  throw e;
};
const send = (r, opts) => again(() => who().requestConfluence(r, opts), opts?.method ?? 'GET').catch(tag(`${opts?.method ?? 'GET'} ${path(r)}`));

export const confluence = {
  get: async (r) => handle(await send(r, { headers: { Accept: 'application/json' } }), `GET ${path(r)}`),
  post: async (r, body) => handle(await send(r, { method: 'POST', ...json(body) }), `POST ${path(r)}`),
  put: async (r, body) => handle(await send(r, { method: 'PUT', ...json(body) }), `PUT ${path(r)}`),
  del: async (r) => handle(await send(r, { method: 'DELETE' }), `DELETE ${path(r)}`),
};

export { route, assumeTrustedRoute };

// Stand-in for @forge/bridge (aliased in vite.sandbox.config.js). invoke() runs the app's real resolver functions
// against the in-memory site; router.navigate moves between sandbox pages.
import { site } from './site.js';
import { nav } from './nav.js';

const WRITES = new Set(['sendAnswer', 'answerMember', 'publish', 'recordEvent', 'setTerms']);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function invoke(name, payload = {}) {
  await pause(120); // a short beat so loading states render as they do in Jira
  const fn = site.resolvers[name];
  if (!fn) return { ok: false, error: `"${name}" isn't available in the sandbox.`, user: true };
  const res = await fn({ payload, context: { accountId: 'acc-sandbox', extension: nav.extension() } });
  // a write changes what the mock Jira page around the app shows (status, due date): redraw it
  if (WRITES.has(name)) setTimeout(() => nav.changed(), 0);
  return JSON.parse(JSON.stringify(res));
}

export const view = {
  theme: { enable: async () => {} },
  getContext: async () => ({ accountId: 'acc-sandbox', extension: nav.extension() }),
  refresh: async () => nav.changed(),
  submit: async () => {},
  close: async () => {},
};
export const router = {
  navigate: async (p) => nav.go(p),
  open: async (p) => nav.go(p),
};
export const events = { on: async () => ({ unsubscribe() {} }), emit: async () => {} };
export const rovo = { isEnabled: async () => false, open: async () => {} };
export const requestJira = async () => {
  throw new Error('Not in the sandbox');
};

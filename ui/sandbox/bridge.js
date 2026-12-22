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
  // Jira reloads the issue view; the sandbox redraws its page. Counted so the tour-paths check can see it was asked for.
  refresh: async () => {
    window.__viewRefreshes = (window.__viewRefreshes ?? 0) + 1;
    nav.changed();
  },
  submit: async () => {},
  close: async (payload) => nav.closeModal(payload),
};
export const router = {
  navigate: async (p) => nav.go(p),
  open: async (p) => nav.go(p),
};
// Forge's events: one app's views on the same page tell each other when something changed.
const subs = new Map();
export const events = {
  on: async (name, fn) => {
    if (!subs.has(name)) subs.set(name, new Set());
    subs.get(name).add(fn);
    return { unsubscribe: () => subs.get(name)?.delete(fn) };
  },
  emit: async (name, payload) => {
    for (const fn of [...(subs.get(name) ?? [])]) setTimeout(() => fn(payload), 0);
  },
};
export const rovo = { isEnabled: async () => false, open: async () => {} };
// The app calls Jira straight from the browser only to upload files.
export const requestJira = async (path, opts) => site.fake.userApi.requestJira(path, opts);

// Forge's Modal: the sandbox draws the same app bundle in an overlay, with the modal's context, as Jira does.
export class Modal {
  constructor(opts) {
    this.opts = opts;
  }
  async open() {
    nav.openModal(this.opts);
  }
}

import Resolver from '@forge/resolver';
import { runAsUser } from './data/http.js';
import { assertIssueKey, getRequest, recordEvent, setTerms } from './service.js';
import { getConfig, setConfig } from './store.js';
import { cleanConfig, DEFAULT_CONFIG } from './engine/config.js';
import { LAWS } from './engine/laws.js';
import { askedBefore, desk } from './desk.js';
import { runNextStep, seedStatus } from './seed/seed.js';

// Resolver functions called from the Custom UI via @forge/bridge invoke().
const resolver = new Resolver();

/** Issue key from the module context (issue panel), or from the payload on project and admin pages. */
const issueKeyOf = (req) => assertIssueKey(req.context?.extension?.issue?.key ?? req.payload?.issueKey);

// The UI always receives { ok, data | error } instead of opaque bridge errors.
const safe = (fn) => async (req) => {
  runAsUser();
  try {
    return { ok: true, data: await fn(req) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: e.message ?? String(e), ...(e.user ? { user: true } : {}) };
  }
};

const adminOnly = (fn) => async (req) => {
  if (req.context?.extension?.type !== 'jira:adminPage') throw Object.assign(new Error('Settings can only be changed from the Asked & Answered admin page'), { user: true });
  return fn(req);
};

resolver.define('getRequest', safe(async (req) => getRequest(issueKeyOf(req))));
resolver.define('recordEvent', safe(async (req) => recordEvent(issueKeyOf(req), req.payload?.event, req.context.accountId)));
resolver.define('setTerms', safe(async (req) => setTerms(issueKeyOf(req), req.payload ?? {}, req.context.accountId)));
resolver.define('askedBefore', safe(async (req) => askedBefore(issueKeyOf(req))));
resolver.define('desk', safe(async (req) => desk(req.context?.extension?.project?.key ?? req.payload?.projectKey)));
resolver.define('seedStatus', safe(adminOnly(async () => seedStatus())));
resolver.define('seedNext', safe(adminOnly(async (req) => runNextStep({ restart: !!req.payload?.restart }))));
resolver.define('laws', safe(async () => Object.values(LAWS).map(({ id, label, name, base, extensions }) => ({ id, label, name, base, extensions }))));
resolver.define('getSettings', safe(adminOnly(async () => ({ settings: await getConfig(), defaults: DEFAULT_CONFIG }))));
resolver.define('saveSettings', safe(adminOnly(async (req) => setConfig(cleanConfig(req.payload?.settings ?? {})))));

export const handler = resolver.getDefinitions();

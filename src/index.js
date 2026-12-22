import ResolverModule from '@forge/resolver';
import { runAsUser, runAsApp } from './data/http.js';
import { assertIssueKey, getRequest, recordEvent, setTerms, peopleNames } from './service.js';
import { getConfig, setConfig } from './store.js';
import { askTeams, partsStatus } from './parts.js';
import { judgeMatch } from './checked.js';
import { recheckStatus, recheckNext, recheckExport } from './recheck.js';
import { cleanConfig, DEFAULT_CONFIG } from './engine/config.js';
import { LAWS } from './engine/laws.js';
import { askedBefore, desk } from './desk.js';
import { runNextStep, seedStatus, sendTestRequest } from './seed/seed.js';
import { draftFrom, sendAnswer, answerMember, exemptionsFor } from './answer.js';
import { publishPreview, publishAnswer } from './publish.js';
import { portalSuggest, portalTrack, portalStatus } from './portal.js';
import { proof } from './proof.js';
import { repeatMapFor } from './map.js';
import { complianceFor } from './compliance.js';
import { readyPreview, saveReadyDrafts } from './batch.js';
import { aiStatus, checkMatch, polishLetter } from './ai.js';
import { aiSecondLook } from './secondLook.js';
import { privacyCheck } from './privacy.js';
import { setupOptions, requestTypesOf, saveSetup, setupCheck, readPastReplies } from './setup.js';
import { listNeighbours, saveNeighbour, removeNeighbour } from './neighbours.js';
import { connectInSandbox, graphStatus, resendGraph, syncAfterChange } from './graph.js';
import { siteCheckStatus, siteCheckNext } from './sitecheck.js';

// @forge/resolver is CommonJS; with "type": "module" the Forge bundler hands back module.exports, so unwrap .default.
const Resolver = ResolverModule.default ?? ResolverModule;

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

// Portal modules: customers have no Jira access, so these run as the app and only return published answers and the
// clock of the request being viewed. Each only answers the module it was built for.
const PORTAL_CREATE = 'jiraServiceManagement:portalRequestCreatePropertyPanel';
const PORTAL_DETAIL = 'jiraServiceManagement:portalRequestDetail';
const portal = (type, fn) => async (req) => {
  runAsApp();
  try {
    if (req.context?.extension?.type !== type) return { ok: false, error: 'Not available here' };
    return { ok: true, data: await fn(req) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: 'Something went wrong' };
  } finally {
    runAsUser();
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
resolver.define('readyPreview', safe(async (req) => readyPreview(req.context?.extension?.project?.key ?? req.payload?.projectKey)));
resolver.define('saveReadyDrafts', safe(async (req) => {
  const keys = Array.isArray(req.payload?.keys) ? req.payload.keys.map((k) => assertIssueKey(String(k))) : [];
  if (!keys.length) throw Object.assign(new Error('Pick at least one request.'), { user: true });
  return saveReadyDrafts(keys, req.context.accountId, req.context?.extension?.project?.key ?? req.payload?.projectKey);
}));
resolver.define('seedStatus', safe(adminOnly(async () => seedStatus())));
resolver.define('seedNext', safe(adminOnly(async (req) => runNextStep({ restart: !!req.payload?.restart }))));
resolver.define('seedTestRequest', safe(adminOnly(async () => sendTestRequest())));
resolver.define('peopleNames', safe(async (req) => peopleNames(req.payload?.ids)));
resolver.define('siteCheckStatus', safe(adminOnly(async () => siteCheckStatus())));
resolver.define('siteCheckNext', safe(adminOnly(async (req) => siteCheckNext({ restart: !!req.payload?.restart }))));
resolver.define('draftAnswer', safe(async (req) => draftFrom(issueKeyOf(req), assertIssueKey(req.payload?.sourceKey), { check: 'run' })));
resolver.define('askTeams', safe(async (req) => askTeams(issueKeyOf(req), req.payload?.sourceKey ? assertIssueKey(req.payload.sourceKey) : null, req.context.accountId)));
resolver.define('judgeMatch', safe(async (req) => judgeMatch(issueKeyOf(req), assertIssueKey(req.payload?.sourceKey), req.payload?.same ?? null, req.context.accountId)));
resolver.define('partsStatus', safe(async (req) => partsStatus(issueKeyOf(req))));
resolver.define('sendAnswer', safe(async (req) => sendAnswer(issueKeyOf(req), req.payload ?? {}, req.context.accountId)));
resolver.define('answerMember', safe(async (req) => answerMember(issueKeyOf(req), assertIssueKey(req.payload?.memberKey), req.context.accountId, req.payload?.files)));
resolver.define('exemptions', safe(async (req) => exemptionsFor(req.payload?.law)));
resolver.define('publishPreview', safe(async (req) => publishPreview(assertIssueKey(req.payload?.sourceKey))));
resolver.define('publish', safe(async (req) => publishAnswer(assertIssueKey(req.payload?.sourceKey), req.context.accountId, { remove: req.payload?.remove })));
resolver.define('portalSuggest', portal(PORTAL_CREATE, async (req) => portalSuggest({ query: req.payload?.query, typeId: req.context.extension.request?.typeId, portalId: req.context.extension.portal?.id })));
resolver.define('portalTrack', portal(PORTAL_CREATE, async (req) => portalTrack(req.payload ?? {})));
resolver.define('portalStatus', portal(PORTAL_DETAIL, async (req) => portalStatus({ issueKey: assertIssueKey(req.context.extension.request?.key) })));
resolver.define('repeatMap', safe(async (req) => repeatMapFor(req.context?.extension?.project?.key ?? req.payload?.projectKey)));
resolver.define('compliance', safe(async (req) => complianceFor(req.context?.extension?.project?.key ?? req.payload?.projectKey)));
resolver.define('proof', safe(async (req) => proof(req.context?.extension?.project?.key ?? req.payload?.projectKey)));
resolver.define('aiStatus', safe(async (req) => aiStatus({ fresh: !!req.payload?.fresh })));
resolver.define('aiCheck', safe(async (req) => checkMatch(issueKeyOf(req), assertIssueKey(req.payload?.sourceKey))));
resolver.define('aiSecondLook', safe(async (req) => aiSecondLook(issueKeyOf(req))));
resolver.define('aiPolish', safe(async (req) => polishLetter(issueKeyOf(req), req.payload?.letter)));
resolver.define('privacyCheck', safe(async (req) => privacyCheck(issueKeyOf(req), req.payload?.texts)));
resolver.define('laws', safe(async () => Object.values(LAWS).map(({ id, label, name, base, extensions }) => ({ id, label, name, base, extensions }))));
resolver.define('getSettings', safe(adminOnly(async () => ({ settings: await getConfig(), defaults: DEFAULT_CONFIG }))));
resolver.define('saveSettings', safe(adminOnly(async (req) => setConfig(cleanConfig(req.payload?.settings ?? {})))));
resolver.define('setupOptions', safe(adminOnly(async () => setupOptions())));
resolver.define('requestTypes', safe(adminOnly(async (req) => requestTypesOf(req.payload?.serviceDeskId))));
resolver.define('saveSetup', safe(adminOnly(async (req) => saveSetup(req.payload ?? {}))));
resolver.define('setupCheck', safe(adminOnly(async () => setupCheck())));
resolver.define('readPastReplies', safe(adminOnly(async () => readPastReplies())));
resolver.define('neighbours', safe(adminOnly(async () => ({ councils: await listNeighbours() }))));
resolver.define('saveNeighbour', safe(adminOnly(async (req) => {
  const out = await saveNeighbour({ name: req.payload?.name, answers: req.payload?.answers });
  return { ...out, graph: await syncAfterChange() };
})));
resolver.define('removeNeighbour', safe(adminOnly(async (req) => {
  const out = await removeNeighbour(String(req.payload?.id ?? ''));
  return { ...out, graph: await syncAfterChange() };
})));
resolver.define('recheckStatus', safe(adminOnly(async () => recheckStatus())));
resolver.define('recheckNext', safe(adminOnly(async (req) => recheckNext({ restart: !!req.payload?.restart }))));
resolver.define('recheckExport', safe(adminOnly(async () => recheckExport())));
resolver.define('graphStatus', safe(adminOnly(async () => graphStatus())));
resolver.define('resendGraph', safe(adminOnly(async () => resendGraph())));
resolver.define('connectGraph', safe(adminOnly(async () => connectInSandbox())));

export const handler = resolver.getDefinitions();

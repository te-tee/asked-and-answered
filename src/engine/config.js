import { LAWS, DEFAULT_LAW } from './laws.js';
import { isIsoDate } from './dates.js';

// Team settings. Stored as one Forge app property in Jira so every entry point (issue panel, desk, portal, Rovo,
// MCP, triggers) reads the same values.
export const DEFAULT_CONFIG = {
  law: DEFAULT_LAW, // default law for new requests; each request can override it
  timeZone: 'Europe/London',
  closures: [], // extra non-working days: [{ date, name }]
  projectKey: null, // the JSM project that holds information requests
  serviceDeskId: null, // that project's service desk id (portal)
  requestTypeId: null, // the portal request type "Information request"
  spaceKey: null, // Confluence space of the disclosure log
  // anyone can open the disclosure log without signing in. Only then may a letter point to it instead of sending the
  // information (FOIA s.21 and the like): a page the requester can't open isn't "reasonably accessible" to them.
  logPublic: false,
  orgName: 'Records team',
  ruleOfThree: 3, // ask to publish once the same records were asked for this many times
  roundRobinDays: 21, // near-identical requests within this window are offered as one group
  // officer time one request takes, for the repeat map's estimate. Default: 5 h 21 min, the average for public
  // authorities outside central government in Ipsos MORI's study for the Ministry of Justice (2012).
  hoursPerRequest: 5.35,
  // AI checks and letter polish with Claude through Forge LLMs (runs on Atlassian). Off: the app works without it.
  aiEnabled: true,
};

const TZ_RE = /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$|^UTC$/;

/** Validate and clean a settings patch from the admin page. Throws readable errors. */
export function cleanConfig(patch = {}) {
  const out = {};
  const bad = (m) => {
    throw Object.assign(new Error(m), { user: true });
  };
  if ('law' in patch) {
    if (!LAWS[patch.law]) bad('Pick a law from the list');
    out.law = patch.law;
  }
  if ('timeZone' in patch) {
    if (typeof patch.timeZone !== 'string' || !TZ_RE.test(patch.timeZone)) bad('Time zone must look like Europe/London');
    try {
      new Intl.DateTimeFormat('en', { timeZone: patch.timeZone });
    } catch {
      bad(`Unknown time zone ${patch.timeZone}`);
    }
    out.timeZone = patch.timeZone;
  }
  if ('closures' in patch) {
    if (!Array.isArray(patch.closures) || patch.closures.length > 60) bad('Closures must be a list of up to 60 dates');
    out.closures = patch.closures.map((c) => {
      const date = typeof c === 'string' ? c : c?.date;
      if (!isIsoDate(date)) bad(`Closure date must be YYYY-MM-DD, got ${date}`);
      return { date, name: String((typeof c === 'object' && c.name) || 'Office closure').slice(0, 60) };
    });
  }
  for (const k of ['projectKey', 'spaceKey']) {
    if (k in patch) {
      if (patch[k] !== null && !/^[A-Z][A-Z0-9_]{0,254}$/i.test(String(patch[k]))) bad(`${k} looks wrong`);
      out[k] = patch[k] === null ? null : String(patch[k]);
    }
  }
  if ('requestTypeId' in patch) out.requestTypeId = patch.requestTypeId === null ? null : String(Number(patch.requestTypeId));
  if ('orgName' in patch) out.orgName = String(patch.orgName ?? '').trim().slice(0, 80) || DEFAULT_CONFIG.orgName;
  if ('ruleOfThree' in patch) {
    const n = Number(patch.ruleOfThree);
    if (!Number.isInteger(n) || n < 2 || n > 10) bad('Publish prompt must be between 2 and 10 requests');
    out.ruleOfThree = n;
  }
  if ('roundRobinDays' in patch) {
    const n = Number(patch.roundRobinDays);
    if (!Number.isInteger(n) || n < 1 || n > 90) bad('Round-robin window must be 1 to 90 days');
    out.roundRobinDays = n;
  }
  if ('hoursPerRequest' in patch) {
    const n = Number(patch.hoursPerRequest);
    if (!Number.isFinite(n) || n < 0.25 || n > 100) bad('Hours per request must be between 0.25 and 100');
    out.hoursPerRequest = Math.round(n * 100) / 100;
  }
  if ('logPublic' in patch) out.logPublic = patch.logPublic === true || patch.logPublic === 'true';
  if ('aiEnabled' in patch) out.aiEnabled = patch.aiEnabled === true || patch.aiEnabled === 'true';
  return out;
}

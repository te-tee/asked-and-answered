import { jira, jiraApp, confluence, route, runAsApp, runAsUser } from './data/http.js';
import { getConfig, readRequestProp } from './store.js';
import { seedStatus, sendTestRequest } from './seed/seed.js';
import { askedBefore, desk } from './desk.js';
import { reusable } from './arrival.js';
import { draftFrom } from './answer.js';
import { portalSuggest } from './portal.js';
import { aiStatus } from './ai.js';
import { findPersonal } from './engine/privacy.js';
import { LAWS } from './engine/laws.js';

const lawShort = (id) => LAWS[id]?.short ?? 'the law';

// "Check this site": after the demo is loaded, run the judge's path on the real site and show a tick for each part.
// It files one new request and waits for Jira's own trigger to match it, so it proves the live trigger, not a replay.
// Like the demo loader, the admin page calls it one step at a time, so each call stays well inside the resolver limit.
// Results live in a Forge app property, so the last run (and when it ran) shows the next time anyone opens the page.
// Everything it reads or files is in the demo project; the one request it files is marked demo and goes with the demo.

export const CHECKS = [
  { id: 'demo', label: 'Demo loaded' },
  { id: 'arrival', label: 'New request matched as it lands' },
  { id: 'match', label: 'Earlier answers found' },
  { id: 'draft', label: 'Reply drafted from an earlier answer' },
  { id: 'clock', label: 'Legal due dates agree' },
  { id: 'group', label: 'Near-identical requests grouped' },
  { id: 'privacy', label: 'Personal details caught' },
  { id: 'disclosure', label: 'Disclosure log pages open' },
  { id: 'portal', label: 'Portal suggests published answers' },
  { id: 'ai', label: 'Atlassian AI on' },
];

const PROP = 'asked-answered-sitecheck';
const WAIT_MS = 90_000; // Forge triggers normally fire within seconds; a minute and a half covers a slow site
let pollMs = 2500;
let pollBudgetMs = 12_000;

async function getRun() {
  try {
    const v = (await jiraApp.get(route`/rest/forge/1/app/properties/${PROP}`))?.value;
    return (typeof v === 'string' ? JSON.parse(v) : v) ?? null;
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
const setRun = (r) => jiraApp.put(route`/rest/forge/1/app/properties/${PROP}`, r);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pass = (detail) => ({ state: 'pass', detail });
const fail = (detail) => ({ state: 'fail', detail });
const skip = (detail) => ({ state: 'skip', detail });
const PENDING = { state: 'pending' };

async function openDueDates(projectKey) {
  const out = new Map();
  let token;
  do {
    const page = await jira.get(route`/rest/api/3/search/jql?jql=${`project = ${projectKey} AND statusCategory != Done`}&fields=duedate,issuetype&maxResults=100${token ? `&nextPageToken=${token}` : ''}`);
    // a part sent to a team carries its own, earlier date on purpose
    for (const i of page.issues ?? []) if (i.fields?.issuetype?.subtask !== true) out.set(i.key, i.fields?.duedate ?? null);
    token = page.nextPageToken;
  } while (token);
  return out;
}

// One function per check. Each returns pass, fail, skip or PENDING (call again: the arrival check waits for the trigger).
const checks = {
  async demo(run, ctx) {
    if (!ctx.seed?.done) return fail('Load the demo first, then run the check.');
    const n = ctx.config.demo?.keys?.length ?? 0;
    if (ctx.config.projectKey !== ctx.seed.projectKey) return fail(`Settings point at ${ctx.config.projectKey}, not the demo project ${ctx.seed.projectKey}. Load the demo again.`);
    return pass(`${n} requests in ${ctx.seed.projectKey}`);
  },

  async arrival(run) {
    if (!run.arrival) {
      const { key } = await sendTestRequest({ pick: 0 });
      run.arrival = { key, filedAt: Date.now() };
      return PENDING;
    }
    const until = Date.now() + pollBudgetMs;
    for (;;) {
      const doc = await readRequestProp(run.arrival.key, jiraApp).catch(() => null);
      if (doc?.arrival) {
        const secs = Math.max(1, Math.round((Date.parse(doc.arrival.at) - run.arrival.filedAt) / 1000));
        const when = Number.isFinite(secs) && secs < 600 ? ` in ${secs} s` : '';
        return doc.arrival.matched
          ? pass(`${run.arrival.key} matched to ${doc.arrival.matched}${when}, with a label and an internal note`)
          : fail(`${run.arrival.key} arrived but found no earlier answer. The demo's answers may not be indexed yet: try again in a minute.`);
      }
      if (Date.now() - run.arrival.filedAt > WAIT_MS) {
        return fail(`${run.arrival.key} wasn't matched within ${WAIT_MS / 1000} s. The app's trigger may not be installed: run forge install --upgrade.`);
      }
      if (Date.now() + pollMs > until) return PENDING;
      await sleep(pollMs);
    }
  },

  async match(run, ctx) {
    const key = ctx.seed.hero?.potholes;
    if (!key) return fail('The demo has no pothole request. Load the demo again.');
    const asked = await askedBefore(key);
    const strong = (asked.matches ?? []).filter((m) => m.release && (m.kind === 'same' || m.kind === 'partial'));
    if (strong.length < 2) return fail(`${key} found ${strong.length} earlier ${strong.length === 1 ? 'answer' : 'answers'}, expected 2.`);
    return pass(`${key} found ${strong.length} earlier answers`);
  },

  async draft(run, ctx) {
    const key = ctx.seed.hero?.consultants;
    const best = key && reusable(await askedBefore(key));
    if (!best) return fail(`${key ?? 'The consultants request'} found no earlier answer to draft from.`);
    const { draft } = await draftFrom(key, best.key);
    const letter = String(draft?.body ?? '');
    if (letter.length < 80) return fail(`The draft for ${key} came back empty.`);
    return pass(`${key} drafted from ${best.key}, ${letter.split(/\s+/).length} words`);
  },

  async clock(run, ctx) {
    const d = await desk(ctx.seed.projectKey);
    const jiraDue = await openDueDates(ctx.seed.projectKey);
    const live = d.open.filter((o) => o.clock.state !== 'paused' && o.clock.dueDate && !(run.arrival && o.key === run.arrival.key));
    const off = live.filter((o) => jiraDue.has(o.key) && jiraDue.get(o.key) !== o.clock.dueDate);
    if (off.length) return fail(`${off.length} of ${live.length} due dates differ from ${lawShort(ctx.config.law)}, for example ${off[0].key}.`);
    return pass(`${live.length} of ${live.length} Jira due dates match the law`);
  },

  async group(run, ctx) {
    const d = await desk(ctx.seed.projectKey);
    const biggest = [...(d.roundRobins ?? [])].sort((a, b) => b.size - a.size)[0];
    if (!biggest || biggest.size < 2) return fail('No near-identical requests were grouped.');
    return pass(`${biggest.size} requests share one answer, led by ${biggest.lead}`);
  },

  async privacy(run, ctx) {
    const org = ctx.config.orgName || 'the council';
    const sample = `Dear Mr Patel, ${org} paid £4,200 to Dr Helen Marsh. Call her on 07700 900123 or write to helen.marsh@example.com.`;
    const found = findPersonal(sample, { allow: ['Mr Patel', org] });
    const kinds = [...new Set(found.map((f) => f.kind))];
    if (!['email', 'phone'].every((k) => kinds.includes(k)) || found.some((f) => f.text.includes(org))) return fail(`Found ${found.map((f) => f.label).join(', ') || 'nothing'} in a test letter.`);
    return pass(`${found.length} details found in a test letter: ${[...new Set(found.map((f) => f.label.toLowerCase()))].join(', ')}`);
  },

  async disclosure(run, ctx) {
    const ids = ctx.config.demo?.pageIds ?? [];
    if (!ctx.config.spaceKey || !ids.length) return skip('No disclosure log space. Everything else works without Confluence.');
    let open = 0;
    for (const id of ids.slice(0, 6)) {
      const p = await confluence.get(route`/wiki/api/v2/pages/${id}`).catch(() => null);
      if (p?.id) open += 1;
    }
    const tried = Math.min(ids.length, 6);
    return open === tried ? pass(`${open} pages open in the ${ctx.config.spaceKey} space`) : fail(`${tried - open} of ${tried} disclosure log pages didn't open.`);
  },

  async portal(run, ctx) {
    runAsApp(); // as the portal runs: customers have no Jira access
    try {
      const r = await portalSuggest({ query: 'parking fines issued by street', typeId: ctx.config.requestTypeId });
      if (!r.enabled) return fail('The portal panel is off: the request type in settings is not the demo\'s.');
      if (!r.suggestions.length) return fail('Typing "parking fines" on the portal suggested no published answer.');
      return pass(`"parking fines" suggests ${r.suggestions.length} published ${r.suggestions.length === 1 ? 'answer' : 'answers'}`);
    } finally {
      runAsUser();
    }
  },

  async ai() {
    const s = await aiStatus({ fresh: true }).catch(() => ({ available: false }));
    if (s.available) return pass(s.model === 'sandbox-simulated' ? 'Simulated in the sandbox' : `Using ${s.model}`);
    return skip(s.enabled === false ? 'Off in settings. Everything else works without it.' : 'Not enabled on this site yet. Everything else works without it.');
  },
};

function summary(run) {
  const rs = run.results ?? [];
  return {
    checks: CHECKS,
    run: run.startedAt
      ? {
          startedAt: run.startedAt,
          finishedAt: run.finishedAt ?? null,
          done: !!run.done,
          next: run.next,
          results: rs,
          passed: rs.filter((r) => r.state === 'pass').length,
          failed: rs.filter((r) => r.state === 'fail').length,
          skipped: rs.filter((r) => r.state === 'skip').length,
        }
      : null,
  };
}

export async function siteCheckStatus() {
  return summary((await getRun()) ?? {});
}

/** Run the next check (or keep waiting on the arrival trigger). Call until run.done. */
export async function siteCheckNext({ restart = false } = {}) {
  let run = await getRun();
  if (restart || !run || run.done) run = { startedAt: new Date().toISOString(), next: 0, results: [] };
  const check = CHECKS[run.next];
  if (!check) return summary(run);
  const ctx = { seed: (await seedStatus()).state, config: await getConfig() };
  let out;
  const t0 = Date.now();
  try {
    out = await checks[check.id](run, ctx);
  } catch (e) {
    console.error(`site check ${check.id} failed`, e);
    out = fail(String(e.message ?? e).slice(0, 200));
  }
  if (out.state !== 'pending') {
    run.results = [...run.results.filter((r) => r.id !== check.id), { id: check.id, ...out, ms: Date.now() - t0 }];
    run.next += 1;
    // Without the demo the rest can't run: stop here rather than fill the list with the same failure.
    if (check.id === 'demo' && out.state === 'fail') run.next = CHECKS.length;
    if (run.next >= CHECKS.length) {
      run.done = true;
      run.finishedAt = new Date().toISOString();
    }
  }
  await setRun(run);
  return summary(run);
}

/** For tests: no real waiting. */
export const __setPollForTests = (ms, budgetMs) => {
  pollMs = ms ?? 2500;
  pollBudgetMs = budgetMs ?? 12_000;
};

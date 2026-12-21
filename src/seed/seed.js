import { jira, jiraApp, confluence, route } from '../data/http.js';
import { textToAdf } from '../data/adf.js';
import { getConfig, setConfig, writeRequestProp } from '../store.js';
import { cleanRelease } from '../engine/request.js';
import { today as todayFor } from '../now.js';
import { resolveIssue } from '../workflow.js';
import { computeClock } from '../engine/clock.js';
import { ORG, PROJECT, SPACE, REQUEST_TYPE, SYNTH_NOTE, TEAMS, scenarioRequests } from './scenario.js';
import { spaceIdOf, publishAnswer } from '../publish.js';
import { matchOnArrival } from '../arrival.js';
import { saveNeighbour, removeDemoNeighbours } from '../neighbours.js';
import { demoNeighbours } from './neighbours.js';

// "Load the demo": a sequence of small steps the admin page calls one by one, so each stays well inside the resolver
// time limit and the admin sees progress. Progress lives in a Forge app property. Everything runs as the admin who
// pressed the button, so the demo can only be loaded into a site they administer. Every request it makes is marked
// demo: 1 in its record, and only those are removed by the next load.
//
// Gotchas found on real sites (Dec 2026), keep in mind before changing this file:
// - Forge app properties (/rest/forge/1/app/properties) return `value` as a JSON *string*. Reading `.value.next`
//   without JSON.parse gave undefined, runNextStep found no step and the UI called it forever ("Starting…", no logs).
//   test/fakeAtlassian.js returns strings too, so the seed tests catch this.
// - Service-project template keys change with site age. New sites reject simplified-general-service-desk and
//   simplified-it-service-management; see SERVICE_TEMPLATES. List a site's keys (logged in, in the browser) at
//   /rest/simplified/latest/project-templates?product=jira-servicedesk.
// - Creating a request type is an "experimental" JSM API: without the header X-ExperimentalApi: opt-in it fails (412)
//   and the demo falls back to the closest existing type.
// - A request is only recorded in state.keys when its batch is saved. If the function dies mid-batch (forge tunnel
//   reloading on a file save, or a crash), the next call files those requests again, and the duplicates have no
//   aa.request record, so a later reset won't remove them. Don't edit code while a load runs through the tunnel.
// - A brand-new site can answer app-property calls with 403 "Tenant is restricted: migration" for a while. That's
//   Atlassian's, not ours: reinstalling the app or waiting cleared it.

export const STEPS = [
  { id: 'reset', label: 'Clearing the previous demo' },
  { id: 'project', label: 'Creating the Wrenmouth service project' },
  { id: 'request-type', label: 'Adding the "Information request" request type' },
  { id: 'requests', label: 'Filing 82 requests' },
  { id: 'records', label: 'Recording dates, requesters and answers' },
  { id: 'close', label: 'Closing the answered requests' },
  { id: 'clocks', label: 'Setting due dates on the open requests' },
  { id: 'disclosure', label: 'Publishing earlier answers to the disclosure log' },
  { id: 'arrive', label: 'Matching the open requests as they arrived' },
  { id: 'neighbours', label: 'Adding two neighbouring councils\' published answers' },
  { id: 'finish', label: 'Pointing Asked & Answered at the demo' },
];

const SEED_PROP = 'asked-answered-seed';
// Service project templates, tried in order (first one the site knows wins).
const SERVICE_TEMPLATES = [
  'company-managed-general-service-project',
  'simplified-general-service-desk',
  'simplified-it-service-management-basic',
  'simplified-it-service-management',
];
const BUDGET_MS = 15000;
let deadline = Infinity;
let budget = BUDGET_MS;
class Yield extends Error {}
const checkTime = () => {
  if (Date.now() > deadline) throw new Yield('time budget used, resuming');
};

async function getSeed() {
  try {
    // Forge app properties come back with `value` as a JSON string, not an object.
    const v = (await jiraApp.get(route`/rest/forge/1/app/properties/${SEED_PROP}`))?.value;
    return (typeof v === 'string' ? JSON.parse(v) : v) ?? null;
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
/** True while the demo loader is part-way through: its requests are history arriving at once, not new requests. */
export async function seedLoading() {
  const s = await getSeed();
  return !!s && !s.done && !s.error && s.next > 0;
}
const setSeed = (s) => jiraApp.put(route`/rest/forge/1/app/properties/${SEED_PROP}`, s);

async function once(state, name, fn) {
  state.cursor ??= {};
  if (state.cursor[name]) return;
  checkTime();
  await fn();
  state.cursor[name] = 1;
}
async function eachOnce(state, name, items, fn) {
  state.cursor ??= {};
  for (let i = state.cursor[name] ?? 0; i < items.length; i++) {
    checkTime();
    await fn(items[i], i);
    state.cursor[name] = i + 1;
  }
}

async function exists(r) {
  try {
    await jira.get(r);
    return true;
  } catch (e) {
    if (e.status === 404) return false;
    throw e;
  }
}

async function findProjectByName(name) {
  const res = await jira.get(route`/rest/api/3/project/search?query=${name}&maxResults=50`);
  return (res.values ?? []).find((p) => p.name === name) ?? null;
}

async function pickProjectKey(base) {
  for (const k of [base, `${base}W`, `${base}X`, `${base}Z`]) if (!(await exists(route`/rest/api/3/project/${k}`))) return k;
  throw new Error(`Project keys ${base}… are all taken`);
}

/** Delete a demo request; where deleting isn't allowed, take it out of matching instead. */
async function retireIssue(key) {
  try {
    await jira.del(route`/rest/api/3/issue/${key}?deleteSubtasks=true`); // "Ask the teams" adds sub-tasks
  } catch (e) {
    if (e.status === 404) return;
    if (e.status !== 403) throw e;
    await jira.del(route`/rest/api/3/issue/${key}/properties/aa.request`).catch(() => {});
    const { fields } = await jira.get(route`/rest/api/3/issue/${key}?fields=summary`);
    if (!fields.summary.startsWith('[old demo]')) await jira.put(route`/rest/api/3/issue/${key}`, { fields: { summary: `[old demo] ${fields.summary}`.slice(0, 255) } });
    await resolveIssue(key).catch(() => {});
  }
}

/**
 * Delete a previous demo's disclosure-log page (it goes to the space trash). Confluence keeps a trashed page's title
 * reserved in the space, which broke Flashback's reload; here titles start with the request key ("FOI-8: ..."), and a
 * reload files new keys, so they never clash. Keep the key in the title. v2 DELETE (delete:page:confluence): the v1
 * /wiki/rest/api/content/{id} DELETE answers 410 Gone to apps.
 */
async function removeOldPage(id) {
  await confluence.del(route`/wiki/api/v2/pages/${id}`).catch((e) => {
    if (e.status !== 404) throw e; // 404: already gone
  });
}

// The request text only: the requester lives in the record (the portal reporter is the admin who loaded the demo).
const describe = (r) => r.text;

const steps = {
  async reset(state) {
    await once(state, 'prev', async () => {
      state.prev = (await getConfig()).demo ?? null;
    });
    await eachOnce(state, 'delete', state.prev?.keys ?? [], (key) => retireIssue(key));
    // Requests filed after the load ("Send a test request", "Check this site", the sandbox portal) aren't in prev.keys,
    // so they survived a reload. They carry demo: 1 in their record: find those in the demo project and retire them too.
    await once(state, 'strays-find', async () => {
      const known = new Set(state.prev?.keys ?? []);
      const project = state.prev?.projectKey;
      if (!project) return void (state.strays = []);
      const jql = `project = "${project}" AND issue.property[aa.request].demo = 1`;
      const res = await jira.get(route`/rest/api/3/search/jql?jql=${jql}&fields=key&maxResults=100`).catch(() => ({ issues: [] }));
      state.strays = (res.issues ?? []).map((i) => i.key).filter((k) => !known.has(k));
    });
    await eachOnce(state, 'delete-strays', state.strays ?? [], (key) => retireIssue(key));
  },

  async project(state) {
    await once(state, 'me', async () => {
      const me = await jira.get(route`/rest/api/3/myself`);
      state.me = { accountId: me.accountId, displayName: me.displayName };
    });
    await once(state, 'project', async () => {
      const found = await findProjectByName(PROJECT.name);
      if (found) {
        if (found.projectTypeKey && found.projectTypeKey !== 'service_desk') throw new Error(`A project named "${PROJECT.name}" exists but isn't a service project. Rename it and load the demo again.`);
        state.projectKey = found.key;
        return;
      }
      const key = await pickProjectKey(PROJECT.key);
      // Template keys differ by site age: new (2026) sites only offer the company-managed/basic keys.
      let lastError;
      for (const template of SERVICE_TEMPLATES) {
        try {
          await jira.post(route`/rest/api/3/project`, {
            key,
            name: PROJECT.name,
            projectTypeKey: 'service_desk',
            projectTemplateKey: `com.atlassian.servicedesk:${template}`,
            leadAccountId: state.me.accountId,
            assigneeType: 'UNASSIGNED',
          });
          lastError = null;
          break;
        } catch (e) {
          if (e.status !== 400 || !/template/i.test(e.message)) throw e;
          lastError = e;
        }
      }
      if (lastError) throw lastError;
      state.projectKey = key;
    });
    await once(state, 'servicedesk', async () => {
      const res = await jira.get(route`/rest/servicedeskapi/servicedesk?limit=100`);
      const sd = (res.values ?? []).find((s) => s.projectKey === state.projectKey);
      if (!sd) throw new Error(`No service desk found for project ${state.projectKey}`);
      state.serviceDeskId = String(sd.id);
    });
    // Teams to send new parts of a request to. Optional: without them the parts wait unassigned.
    await once(state, 'teams', async () => {
      const have = await jira.get(route`/rest/api/3/project/${state.projectKey}/components`).catch(() => []);
      for (const t of TEAMS) {
        if ((have ?? []).some((c) => c.name === t.name)) continue;
        await jira.post(route`/rest/api/3/component`, { project: state.projectKey, name: t.name, description: t.description }).catch((e) => console.warn('team not added', t.name, e.status ?? e.message));
      }
    });
  },

  async 'request-type'(state) {
    await once(state, 'type', async () => {
      const res = await jira.get(route`/rest/servicedeskapi/servicedesk/${state.serviceDeskId}/requesttype?limit=100`);
      const types = res.values ?? [];
      const mine = types.find((t) => t.name === REQUEST_TYPE.name);
      if (mine) {
        state.requestTypeId = String(mine.id);
        return;
      }
      const like = types.find((t) => /question|general|ask|information|inquiry|enquiry/i.test(t.name)) ?? types[0];
      try {
        const created = await jira.post(route`/rest/servicedeskapi/servicedesk/${state.serviceDeskId}/requesttype`, {
          issueTypeId: like?.issueTypeId,
          name: REQUEST_TYPE.name,
          description: REQUEST_TYPE.description,
          helpText: 'Tell us what recorded information you want. Before you send it, check whether it is already published.',
        }, { 'X-ExperimentalApi': 'opt-in' }); // JSM marks request-type creation experimental
        state.requestTypeId = String(created.id);
        state.requestTypeCreated = true;
      } catch (e) {
        // Creating request types needs a newer API on some sites; file the demo under the closest one instead.
        console.warn('request type not created, using', like?.name, e.message);
        if (!like) throw new Error('This service project has no request types. Add one called "Information request" and load the demo again.');
        state.requestTypeId = String(like.id);
        state.requestTypeNote = `Couldn't add "${REQUEST_TYPE.name}", so the demo uses "${like.name}". You can rename it in the project's request types.`;
      }
    });
  },

  async requests(state) {
    state.today ??= todayFor((await getConfig()).timeZone || 'Europe/London');
    state.keys ??= {};
    const all = scenarioRequests(state.today);
    await eachOnce(state, 'create', all, async (r) => {
      let created;
      try {
        created = await jira.post(route`/rest/servicedeskapi/request`, {
          serviceDeskId: state.serviceDeskId,
          requestTypeId: state.requestTypeId,
          requestFieldValues: { summary: r.title, description: describe(r) },
        });
        state.keys[r.id] = created.issueKey;
      } catch (e) {
        if (e.status !== 400) throw e;
        // request type without a description field: create the issue directly
        state.issueTypeId ??= (await jira.get(route`/rest/servicedeskapi/servicedesk/${state.serviceDeskId}/requesttype/${state.requestTypeId}`)).issueTypeId;
        created = await jira.post(route`/rest/api/3/issue`, { fields: { project: { key: state.projectKey }, issuetype: { id: state.issueTypeId }, summary: r.title, description: textToAdf(describe(r)) } });
        state.keys[r.id] = created.key;
      }
    });
  },

  async records(state) {
    const all = scenarioRequests(state.today);
    const k = state.keys;
    await eachOnce(state, 'props', all, async (r) => {
      const doc = {
        v: 1,
        law: r.law,
        received: r.received,
        events: r.open ? r.events : [...(r.events ?? []), { type: 'answered', at: r.answeredAt }],
        requester: r.requester,
        release: r.open ? null : { ...cleanRelease(r.release), answeredAt: r.answeredAt },
        answeredFrom: r.answeredFrom ? { key: k[r.answeredFrom], kind: 'round-robin', why: 'Same request from the same network (round-robin)', by: null, at: r.answeredAt } : null,
        group: r.group ? { lead: k[r.group] } : null,
        published: null,
        pub: 0,
        demo: 1,
        note: SYNTH_NOTE,
        publishPlanned: r.publish ? 1 : 0,
      };
      await writeRequestProp(k[r.id], doc);
    });
  },

  async close(state) {
    const past = scenarioRequests(state.today).filter((r) => !r.open);
    await eachOnce(state, 'resolve', past, (r) => resolveIssue(state.keys[r.id]).catch((e) => console.warn('resolve failed', state.keys[r.id], e.message)));
  },

  async clocks(state) {
    const open = scenarioRequests(state.today).filter((r) => r.open);
    await eachOnce(state, 'due', open, async (r) => {
      const c = computeClock({ law: r.law, received: r.received, events: r.events, today: state.today });
      if (c.state === 'paused') return;
      await jira.put(route`/rest/api/3/issue/${state.keys[r.id]}`, { fields: { duedate: c.dueDate } }).catch((e) => console.warn('due date not set', e.message));
    });
  },

  // Six answers that were asked for three times or more are already on the disclosure log, so the demo starts with a
  // log to point at. Without Confluence (or permission to make a space) the demo still works; the admin sees a note.
  async disclosure(state) {
    // One page per call slice, so a long list can't overrun the time budget. Best effort: a page we can't remove
    // doesn't stop the demo (publishAnswer falls back to a dated title).
    await eachOnce(state, 'old-pages', state.prev?.pageIds ?? [], (id) => removeOldPage(id).catch((e) => console.warn('old demo page not removed', id, e.message)));
    await once(state, 'space', async () => {
      const create = { name: SPACE.name, description: SYNTH_NOTE };
      const candidates = [...new Set([state.prev?.spaceKey, SPACE.key, `${SPACE.key}${Math.floor(Math.random() * 900 + 100)}`].filter(Boolean))];
      let lastError;
      for (const key of candidates) {
        try {
          state.spaceId = await spaceIdOf(key, { create });
          state.spaceKey = key;
          return;
        } catch (e) {
          lastError = e;
        }
      }
      state.disclosureNote = `Couldn't make the disclosure log space (${String(lastError?.message ?? lastError).slice(0, 160)}). Everything else works; set a space key in settings to publish answers.`;
    });
    if (!state.spaceId) return;
    const cfg = { ...(await getConfig()), orgName: ORG.name, projectKey: state.projectKey, law: 'uk-foia', timeZone: 'Europe/London' };
    const planned = scenarioRequests(state.today).filter((r) => r.publish && !r.open);
    state.pageIds ??= [];
    await eachOnce(state, 'publish', planned, async (r) => {
      const out = await publishAnswer(state.keys[r.id], state.me?.accountId, { config: cfg, spaceKey: state.spaceKey, spaceId: state.spaceId, at: r.answeredAt });
      if (out.published?.pageId) state.pageIds.push(out.published.pageId);
    });
  },

  // On a live site the arrival trigger matches each request as it's filed. The loader files a year at once, so the
  // trigger stands aside while it runs; this step does for the open requests what the trigger would have done.
  async arrive(state) {
    const open = scenarioRequests(state.today).filter((r) => r.open);
    await eachOnce(state, 'arrive', open, (r) =>
      matchOnArrival(state.keys[r.id], { retryMs: 0, projectKey: state.projectKey, at: r.received }).catch((e) => console.warn('arrival match failed', state.keys[r.id], e.message)),
    );
  },

  async neighbours(state) {
    await removeDemoNeighbours();
    for (const c of demoNeighbours(state.today)) await saveNeighbour({ ...c, demo: true });
  },

  async finish(state) {
    await setConfig({
      ...(state.spaceKey ? { spaceKey: state.spaceKey } : {}),
      projectKey: state.projectKey,
      serviceDeskId: state.serviceDeskId,
      requestTypeId: state.requestTypeId,
      orgName: ORG.name,
      law: 'uk-foia',
      timeZone: 'Europe/London',
      demo: { projectKey: state.projectKey, keys: Object.values(state.keys), loadedOn: state.today, spaceKey: state.spaceKey ?? null, pageIds: state.pageIds ?? [] },
    });
    state.hero = { consultants: state.keys.O01, potholes: state.keys.O03, cyber: state.keys.R01, parking: state.keys.O04 };
    state.done = true;
  },
};

export async function seedStatus() {
  const s = await getSeed();
  return {
    steps: STEPS,
    state: s ? { next: s.next, done: !!s.done, error: s.error ?? null, projectKey: s.projectKey ?? null, hero: s.hero ?? null, note: [s.requestTypeNote, s.disclosureNote].filter(Boolean).join(' ') || null, created: Object.keys(s.keys ?? {}).length } : null,
  };
}

/** Run the next pending step (or part of it). Call repeatedly until state.done or state.error. */
export async function runNextStep({ restart = false } = {}) {
  let s = (await getSeed()) ?? { next: 0 };
  if (restart || s.done) s = { next: 0 };
  const step = STEPS[s.next];
  if (!step) return seedStatus();
  deadline = Date.now() + budget;
  try {
    await steps[step.id](s);
    s.next += 1;
    s.cursor = {};
    s.error = null;
  } catch (e) {
    if (e instanceof Yield) {
      await setSeed(s);
      return seedStatus();
    }
    console.error(`seed step ${step.id} failed`, e);
    s.error = `${step.label}: ${e.message}`;
  }
  await setSeed(s);
  return seedStatus();
}

/** For tests: shrink the time budget so resumption is exercised. */
export const __setBudgetForTests = (ms) => {
  budget = ms ?? BUDGET_MS;
};

// "Send a test request": once the demo is loaded, file one new request the way a member of the public would, so the
// records team can watch Asked & Answered recognise it the moment it lands. Each press sends the next of these.
export const TEST_REQUESTS = [
  {
    title: 'Business rates accounts in credit',
    text: 'Please send me the list of business rates accounts that are in credit, with the company name and the amount owed back.',
    requester: P_TEST('Nadia Holt', 'Rate Refunds Direct', 'business'),
  },
  {
    title: 'Parking fines issued in 2024 by street',
    text: 'How many parking fines (PCNs) did the council issue in 2024, and how much income did they bring in?',
    requester: P_TEST('Owen Price', null, 'member-of-public'),
  },
  {
    title: 'Fly-tipping incidents reported in 2025',
    text: 'How many fly-tipping incidents have been reported to the council in 2025, broken down by ward?',
    requester: P_TEST('Grace Adeyemi', 'Wrenmouth Echo', 'journalist'),
  },
];
function P_TEST(name, org, kind) {
  return { name, org, kind };
}

/**
 * File a new request in the demo project as a member of the public would: summary and description, received today.
 * `pick` chooses which of TEST_REQUESTS (it wraps); a custom title and text can be given instead (the sandbox portal).
 */
export async function sendTestRequest({ pick, title, text } = {}) {
  const s = await getSeed();
  if (!s?.done || !s.projectKey) throw new Error('Load the demo first: test requests go into the demo project.');
  const config = await getConfig();
  const n = Number.isInteger(pick) ? pick : s.tests ?? 0;
  const base = TEST_REQUESTS[((n % TEST_REQUESTS.length) + TEST_REQUESTS.length) % TEST_REQUESTS.length];
  const summary = String(title ?? base.title).replace(/\s+/g, ' ').trim().slice(0, 200);
  const description = String(text ?? base.text).trim().slice(0, 4000);
  if (summary.length < 4) throw new Error('Say what you would like to know first.');
  let key;
  try {
    key = (await jira.post(route`/rest/servicedeskapi/request`, { serviceDeskId: s.serviceDeskId, requestTypeId: s.requestTypeId, requestFieldValues: { summary, description } })).issueKey;
  } catch (e) {
    if (e.status !== 400) throw e;
    s.issueTypeId ??= (await jira.get(route`/rest/servicedeskapi/servicedesk/${s.serviceDeskId}/requesttype/${s.requestTypeId}`)).issueTypeId;
    key = (await jira.post(route`/rest/api/3/issue`, { fields: { project: { key: s.projectKey }, issuetype: { id: s.issueTypeId }, summary, description: textToAdf(description) } })).key;
  }
  const today = todayFor(config.timeZone || 'Europe/London');
  await writeRequestProp(key, {
    v: 1,
    law: config.law,
    received: today,
    events: [],
    requester: title ? { name: 'Portal visitor', org: null, kind: 'member-of-public' } : base.requester,
    release: null,
    answeredFrom: null,
    group: null,
    published: null,
    pub: 0,
    demo: 1,
    note: SYNTH_NOTE,
  });
  const c = computeClock({ law: config.law, received: today, events: [], today });
  if (c.dueDate) await jira.put(route`/rest/api/3/issue/${key}`, { fields: { duedate: c.dueDate } }).catch(() => {});
  if (!title) {
    s.tests = n + 1;
    await setSeed(s);
  }
  return { key, title: summary };
}

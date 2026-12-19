import { route } from '@forge/api';
import { graph as teamworkGraph } from '@forge/teamwork-graph';
import { jira, runAsApp } from './data/http.js';
import { kv } from './data/kvs.js';
import { listNeighbours, loadNeighbour } from './neighbours.js';
import { OBJECT_TYPE, answerObject, councilBatches, syncPlan } from './engine/graph.js';

// The Teamwork Graph connector: other councils' published answers, sent to the graph so Rovo can find them. An org
// admin connects it once in Atlassian Administration (Connected apps, Connections). After that, each import or
// removal of a council's log is sent at once, and an hourly run carries on with anything a run didn't finish.

const CONNECTION = 'graph-connection';
const SYNCED = 'graph-synced';
const STATUS = 'graph-status';
const SITE = 'graph-site';
const BUDGET = 15; // calls per run: up to 1,500 answers, well inside a function's time limit

let client = teamworkGraph;
export const __setGraphForTests = (impl) => (client = impl ?? teamworkGraph);

async function siteUrl() {
  const cached = await kv.get(SITE);
  if (cached) return cached;
  try {
    const url = (await jira.get(route`/rest/api/3/serverInfo`))?.baseUrl ?? '';
    if (url) await kv.set(SITE, url);
    return url;
  } catch {
    return '';
  }
}

const failed = (r) => !r || (r.success === false && !r.results);

/** Send what changed since the last run, within a budget of calls. Never throws: the outcome goes in the status. */
export async function syncGraph({ budget = BUDGET } = {}) {
  const conn = await kv.get(CONNECTION);
  if (!conn?.connectionId) return { connected: false };
  const { connectionId } = conn;
  const synced = (await kv.get(SYNCED)) ?? {};
  const list = await listNeighbours();
  const plan = syncPlan(list, synced);
  let calls = 0;
  let skipped = 0; // jobs this run had no budget left for
  const errors = [];
  try {
    for (const id of plan.remove) {
      if (calls >= budget) {
        skipped += 1;
        continue;
      }
      const r = await client.deleteObjectsByProperties({ properties: { council: id }, objectType: OBJECT_TYPE, connectionId });
      calls += 1;
      if (failed(r)) errors.push(r?.error ?? 'Removing a council was refused.');
      else delete synced[id];
    }
    const baseUrl = plan.send.length ? await siteUrl() : '';
    for (const job of plan.send) {
      if (calls >= budget) {
        skipped += 1;
        continue;
      }
      const council = await loadNeighbour(job.id);
      if (!council) continue;
      const batches = councilBatches(council, { baseUrl, seq: Date.now() });
      const was = synced[job.id];
      // a changed log replaces the old one, so answers dropped from it leave the graph too
      if (job.from === 0 && was) {
        const r = await client.deleteObjectsByProperties({ properties: { council: job.id }, objectType: OBJECT_TYPE, connectionId });
        calls += 1;
        if (failed(r)) {
          errors.push(r?.error ?? 'Replacing a council was refused.');
          continue;
        }
      }
      let k = job.from;
      let accepted = job.from === 0 ? 0 : (was?.accepted ?? 0);
      let rejected = job.from === 0 ? 0 : (was?.rejected ?? 0);
      for (; k < batches.length && calls < budget; k++) {
        const r = await client.setObjects({ objects: batches[k], properties: { council: job.id, source: 'asked-and-answered' }, connectionId });
        calls += 1;
        if (failed(r)) {
          errors.push(r?.error ?? 'Teamwork Graph refused the answers.');
          break;
        }
        accepted += r.results?.accepted?.length ?? 0;
        const no = r.results?.rejected ?? [];
        rejected += no.length;
        if (no.length) console.warn('teamwork graph rejected', no.length, 'answers from', job.id, JSON.stringify(no[0]).slice(0, 300));
      }
      synced[job.id] = { stamp: job.stamp, name: council.name, next: k < batches.length ? k : null, accepted, rejected };
    }
  } catch (e) {
    errors.push(e?.message ?? String(e));
  }
  await kv.set(SYNCED, synced);
  const councils = Object.values(synced);
  const status = {
    connected: true,
    at: new Date().toISOString(),
    answers: councils.reduce((n, c) => n + (c.accepted ?? 0), 0),
    rejected: councils.reduce((n, c) => n + (c.rejected ?? 0), 0),
    councils: councils.length,
    pending: councils.some((c) => c.next != null) || skipped > 0,
    error: errors[0] ?? null,
  };
  await kv.set(STATUS, status);
  return status;
}

/** True in the browser sandbox and in tests, where a stand-in plays Teamwork Graph. */
export const graphSimulated = () => client?.simulated === true;

/** What the admin page shows. */
export async function graphStatus() {
  const simulated = graphSimulated();
  const conn = await kv.get(CONNECTION);
  const example = await exampleDocument();
  if (!conn?.connectionId) return { connected: false, simulated, example };
  return { ...((await kv.get(STATUS)) ?? { connected: true, answers: 0 }), since: conn.at, simulated, example };
}

/** One answer as Rovo will see it, built from what is imported: no read from the graph is needed. */
async function exampleDocument() {
  const [first] = await listNeighbours();
  if (!first) return null;
  const council = await loadNeighbour(first.id);
  const a = council?.answers?.[0];
  if (!a) return null;
  const o = answerObject(council, a, { baseUrl: '', seq: 0 });
  return { title: o.displayName, text: o[OBJECT_TYPE].content.text };
}

/** The sandbox's stand-in for an admin pressing Connect in Atlassian Administration. Refused on a real site. */
export async function connectInSandbox() {
  if (!graphSimulated()) throw Object.assign(new Error('Connect it in Atlassian Administration: Connected apps, Asked & Answered, Connections.'), { user: true });
  await onConnectionChange({ action: 'CREATED', connectionId: 'sandbox-connection' });
  return graphStatus();
}

/** Atlassian calls this when an admin connects, updates or removes the connection. */
export async function onConnectionChange(request) {
  runAsApp(); // no user here: Atlassian calls this
  const { action, connectionId } = request ?? {};
  if (action === 'DELETED') {
    // Atlassian removes the connection's objects itself; only the app's own record goes
    await kv.delete(CONNECTION);
    await kv.delete(SYNCED);
    await kv.delete(STATUS);
    return { success: true };
  }
  if (!connectionId) return { success: false, message: 'No connection id.' };
  const old = await kv.get(CONNECTION);
  await kv.set(CONNECTION, { connectionId, at: new Date().toISOString() });
  if (old?.connectionId !== connectionId) await kv.delete(SYNCED); // a new connection starts empty: send everything
  await syncGraph();
  return { success: true };
}

/** The hourly run. */
export async function scheduledSync() {
  runAsApp();
  const s = await syncGraph();
  if (s.error) console.warn('teamwork graph sync:', s.error);
}

/** After an import or a removal, send it at once; an import never fails because of the graph. */
export async function syncAfterChange() {
  try {
    return await syncGraph();
  } catch (e) {
    console.warn('teamwork graph sync failed', e?.message);
    return null;
  }
}

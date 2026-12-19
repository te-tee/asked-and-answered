import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { answerObject, answerId, answerUrl, councilBatches, syncPlan, councilStamp, BATCH } from '../src/engine/graph.js';
import { saveNeighbour, removeNeighbour, listNeighbours } from '../src/neighbours.js';
import { onConnectionChange, syncGraph, graphStatus, connectInSandbox, __setGraphForTests } from '../src/graph.js';
import { demoNeighbours } from '../src/seed/neighbours.js';

const council = { id: 'ashmere', name: 'Ashmere Borough Council' };
const answer = { ref: 'ABC-1400', title: 'Compensation claims for pothole damage, 2025', answeredAt: '2026-11-10', outcome: 'released', said: 'Released in full', url: null };

test('a published answer becomes a document everyone on the site can find', () => {
  const o = answerObject(council, answer, { baseUrl: 'https://wrenmouth.atlassian.net', seq: 7 });
  assert.equal(o.id, 'ashmere--ABC-1400');
  assert.equal(o.updateSequenceNumber, 7);
  assert.equal(o.displayName, 'Ashmere Borough Council: Compensation claims for pothole damage, 2025');
  assert.deepEqual(o.permissions, [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }]);
  assert.equal(o.createdAt, '2026-11-10T00:00:00.000Z');
  const doc = o['atlassian:document'];
  assert.equal(doc.content.mimeType, 'text/plain');
  assert.match(doc.content.text, /Ashmere Borough Council answered the freedom of information request "Compensation claims for pothole damage, 2025" on 2026-11-10\. Outcome: Released in full\./);
  assert.doesNotMatch(doc.content.text, /In their words: Released in full/, 'the outcome is not said twice');
});

test('a result opens the council\'s own answer, or this site\'s requests on the same subject', () => {
  assert.equal(answerUrl({ ...answer, url: 'https://ashmere.gov.uk/foi/1400' }, 'https://x.atlassian.net'), 'https://ashmere.gov.uk/foi/1400');
  const u = answerUrl({ ...answer, title: 'Say "hello" to C:\\ drives' }, 'https://x.atlassian.net/');
  assert.ok(u.startsWith('https://x.atlassian.net/issues/?jql='));
  assert.equal(decodeURIComponent(u.split('jql=')[1]), 'text ~ "Say hello to C: drives" ORDER BY created DESC', 'quotes and backslashes cannot break the search');
});

test('ids are stable: the council\'s reference, else a hash of title and date', () => {
  assert.equal(answerId('fen', { ref: 'FDC/12 3', title: 't', answeredAt: '2026-01-01' }), 'fen--FDC-12-3');
  const a = answerId('fen', { ref: '', title: 'Same', answeredAt: '2026-01-01' });
  assert.equal(a, answerId('fen', { ref: '', title: 'Same', answeredAt: '2026-01-01' }));
  assert.notEqual(a, answerId('fen', { ref: '', title: 'Same', answeredAt: '2026-01-02' }));
});

test('a council goes in batches of at most 100, and a repeated reference is sent once', () => {
  const answers = Array.from({ length: 250 }, (_, i) => ({ ...answer, ref: `R-${i}` }));
  answers.push({ ...answer, ref: 'R-3' });
  const batches = councilBatches({ ...council, answers }, { baseUrl: '', seq: 1 });
  assert.deepEqual(batches.map((b) => b.length), [BATCH, BATCH, 50]);
});

test('the sync plan sends new and changed councils, carries on unfinished ones and removes the rest', () => {
  const list = [
    { id: 'a', count: 10, importedAt: '2026-12-01', newest: '2026-11-30' },
    { id: 'b', count: 5, importedAt: '2026-12-01', newest: '2026-11-01' },
    { id: 'c', count: 300, importedAt: '2026-12-02', newest: '2026-12-01' },
    { id: 'd', count: 7, importedAt: '2026-12-02', newest: '2026-12-01' },
  ];
  const synced = {
    a: { stamp: councilStamp(list[0]), next: null },
    b: { stamp: 'old', next: null },
    c: { stamp: councilStamp(list[2]), next: 2 },
    gone: { stamp: 'x', next: null },
  };
  const plan = syncPlan(list, synced);
  assert.deepEqual(plan.send.map((j) => [j.id, j.from]), [['b', 0], ['c', 2], ['d', 0]]);
  assert.deepEqual(plan.remove, ['gone']);
});

test('nothing is sent until an admin connects; then every published answer is, and Rovo can find them', async () => {
  const site = fakeAtlassian();
  for (const n of demoNeighbours('2026-12-18')) await saveNeighbour(n);
  assert.deepEqual(await syncGraph(), { connected: false });
  assert.equal(site.graph.calls.length, 0);
  assert.equal((await graphStatus()).connected, false);

  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-1' });
  const total = (await listNeighbours()).reduce((n, c) => n + c.count, 0);
  const s = await graphStatus();
  assert.equal(s.connected, true);
  assert.equal(s.answers, total);
  assert.equal(s.councils, 2);
  assert.equal(s.error, null);
  assert.equal(site.graph.objects.size, total);
  const found = site.graph.search('pothole');
  assert.equal(found.length, 2, 'both neighbours answered the pothole question');
  assert.ok(found.every((o) => o.url.startsWith('https://wrenmouth.atlassian.net/issues/?jql=')));

  // nothing changed: a second run sends nothing
  const before = site.graph.calls.length;
  await syncGraph();
  assert.equal(site.graph.calls.length, before);
  site.restore();
});

test('a large log goes over several runs, within each run\'s budget', async () => {
  const site = fakeAtlassian();
  const answers = Array.from({ length: 250 }, (_, i) => ({ ref: `K-${i}`, title: `Question ${i}`, answeredAt: '2026-10-01', outcome: 'released', said: '', url: null }));
  await saveNeighbour({ name: 'Kestrel Bay Borough Council', answers });
  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-2' }); // first run: default budget sends all 3 batches
  assert.equal(site.graph.objects.size, 250);
  await onConnectionChange({ action: 'DELETED', connectionId: 'conn-2' });
  site.graph.objects.clear();
  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-3' });
  site.graph.objects.clear();
  // the same log re-imported, sent with a budget of two calls per run
  await saveNeighbour({ name: 'Kestrel Bay Borough Council', answers: answers.slice(0, 249) });
  let s = await syncGraph({ budget: 2 });
  assert.equal(s.pending, true);
  s = await syncGraph({ budget: 2 });
  assert.equal(s.pending, false);
  assert.equal(site.graph.objects.size, 249);
  site.restore();
});

test('removing or replacing a council takes its old answers out of the graph', async () => {
  const site = fakeAtlassian();
  const [ash, fen] = demoNeighbours('2026-12-18');
  await saveNeighbour(ash);
  await saveNeighbour(fen);
  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-4' });
  await removeNeighbour('fenmoor-district-council');
  await syncGraph();
  assert.equal(site.graph.search('fenmoor').length, 0);
  assert.equal((await graphStatus()).councils, 1);
  // re-import Ashmere with three answers: the rest leave
  await saveNeighbour({ ...ash, answers: ash.answers.slice(0, 3) });
  await syncGraph();
  assert.equal(site.graph.objects.size, 3);
  site.restore();
});

test('a refusal is reported in the status, and an admin disconnecting clears the app\'s record', async () => {
  const site = fakeAtlassian();
  await saveNeighbour(demoNeighbours('2026-12-18')[0]);
  const { fakeGraph } = await import('./fakeGraph.js');
  __setGraphForTests(fakeGraph({ refuse: 'Connection is not active' }));
  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-5' });
  const s = await graphStatus();
  assert.equal(s.error, 'Connection is not active');
  assert.equal(s.answers, 0);
  await onConnectionChange({ action: 'DELETED', connectionId: 'conn-5' });
  assert.equal((await graphStatus()).connected, false);
  site.restore();
});

test('the sandbox can connect its stand-in; a real site is pointed to Atlassian Administration', async () => {
  const site = fakeAtlassian();
  await saveNeighbour(demoNeighbours('2026-12-18')[0]);
  const s = await connectInSandbox();
  assert.equal(s.connected, true);
  assert.equal(s.simulated, true);
  __setGraphForTests({ setObjects: async () => ({ success: true }) }); // a real client is not simulated
  await assert.rejects(connectInSandbox(), /Atlassian Administration/);
  site.restore();
});

test('a council imported again (as a demo reload does) stays in the graph, and the admin page says it is held', async () => {
  const site = fakeAtlassian();
  const [ash] = demoNeighbours('2026-12-18');
  await saveNeighbour(ash);
  await onConnectionChange({ action: 'CREATED', connectionId: 'conn-reload' });
  const n = site.graph.objects.size;
  assert.ok(n > 0);
  await saveNeighbour({ ...ash, answers: [...ash.answers] }); // a new import of the same log
  await syncGraph();
  assert.equal(site.graph.objects.size, n, 'nothing was wiped by a late delete');
  assert.ok(!site.graph.calls.some((c) => c.op === 'delete'), 'a changed log is never deleted then sent');
  const s = await graphStatus();
  assert.equal(s.index.stored, true);
  assert.equal(s.index.status, 'INDEXED');
  site.restore();
});

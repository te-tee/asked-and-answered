import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex } from '../src/engine/matcher.js';
import { roundRobinGroups, repeatClusters, askedCount, publishCandidates } from '../src/engine/groups.js';
import { scenarioRequests } from '../src/seed/scenario.js';

const all = scenarioRequests('2026-12-16').map((r) => ({ ...r, key: r.id, published: r.publish ? { url: `https://example.test/${r.id}` } : null }));
const index = buildIndex(all);
const rr = roundRobinGroups(index);
const clusters = repeatClusters(index, { rr });

test('the twelve cyber-attack requests collapse into one round-robin', () => {
  assert.equal(rr.length, 1);
  const [g] = rr;
  assert.equal(g.size, 12);
  assert.equal(g.requesters, 12);
  assert.equal(g.lead, 'R01');
  assert.deepEqual(g.members.map((m) => m.key), ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12']);
  assert.ok(g.members.every((m) => m.score >= 0.62));
});

test('round-robin only joins requests that arrive close together', () => {
  const far = roundRobinGroups(index, { days: 0 });
  assert.ok(far.every((g) => g.size <= 2));
});

test('an officer-chosen lead wins over the earliest request', () => {
  const idx = buildIndex(all.map((r) => (r.id === 'R05' ? { ...r, groupLead: true } : r)));
  assert.equal(roundRobinGroups(idx)[0].lead, 'R05');
});

test('repeat clusters count a round-robin once', () => {
  const cyber = clusters.find((c) => c.keys.includes('R01'));
  assert.equal(cyber.count, 1);
  const past = clusters.find((c) => c.keys.includes('P10'));
  assert.equal(past.count, 1, 'the earlier round-robin was answered as one');
});

test('the pothole question reaches three asks with nothing published: the rule-of-three prompt', () => {
  const pot = clusters.find((c) => c.keys.includes('O03'));
  assert.deepEqual(pot.keys, ['P16', 'P17', 'O03']);
  assert.equal(pot.count, 3);
  assert.equal(pot.published, null);
  assert.equal(pot.source, 'P16');
  const cands = publishCandidates(clusters, 3);
  assert.deepEqual(cands.map((c) => c.source), ['P16']);
});

test('subjects already published, or always refused, are not publish candidates', () => {
  const parking = clusters.find((c) => c.keys.includes('P06'));
  assert.ok(parking.published);
  const empty = clusters.find((c) => c.keys.includes('P38'));
  assert.equal(empty.count, 3);
  assert.deepEqual(empty.answeredKeys, []);
  assert.ok(!publishCandidates(clusters).includes(empty));
});

test('asked count only counts what had arrived by then', () => {
  const byKey = index.byKey;
  assert.equal(askedCount(clusters, 'P16', { rr, byKey }).count, 1);
  assert.equal(askedCount(clusters, 'P17', { rr, byKey }).count, 2);
  assert.equal(askedCount(clusters, 'O03', { rr, byKey }).count, 3);
  assert.equal(askedCount(clusters, 'R07', { rr, byKey }).count, 1);
  assert.equal(askedCount(clusters, 'P47', { rr, byKey }).count, 1);
});

// Found on Barnet's real log: linking any two requests that matched chained 6,610 of 10,744 into one subject.
const filler = ['Parking fines', 'Library closures', 'Council tax', 'School admissions', 'Fly tipping', 'Noise complaints', 'Business rates', 'Cyber attacks'];
const recs = (titles, at) => [...titles, ...filler].map((title, i) => ({ key: `C-${i}`, title, text: '', received: at(i), open: true }));

test('a subject does not chain through look-alikes into an unrelated one', () => {
  const ix = buildIndex(recs(['Housing data', 'Housing repairs data', 'Repairs data', 'Pothole repairs'], (i) => `2024-0${1 + (i % 9)}-01`));
  const subjects = repeatClusters(ix).map((c) => c.keys);
  assert.deepEqual(subjects.find((k) => k.includes('C-0')), ['C-0', 'C-1']);
  assert.deepEqual(subjects.find((k) => k.includes('C-3')), ['C-2', 'C-3']);
});

test('a request asked every fortnight is not one round-robin spanning months', () => {
  const ix = buildIndex(recs(Array(6).fill('No known next of kin'), (i) => new Date(Date.UTC(2024, 0, 1 + 15 * i)).toISOString().slice(0, 10)));
  const groups = roundRobinGroups(ix);
  assert.ok(groups.every((g) => g.size <= 2), groups.map((g) => g.size).join());
  for (const g of groups) assert.ok(g.lastReceived <= new Date(Date.parse(g.firstReceived) + 21 * 864e5).toISOString().slice(0, 10));
});

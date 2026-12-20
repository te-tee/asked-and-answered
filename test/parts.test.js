import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitParts, teamOf, partsOf, partsSummary } from '../src/engine/parts.js';
import { buildIndex } from '../src/engine/matcher.js';
import { draftFromParts } from '../src/engine/draft.js';
import { scenarioRequests } from '../src/seed/scenario.js';

test('a request splits into its numbered questions, or its question marks; one question stays whole', () => {
  assert.deepEqual(splitParts('1. How many claims were paid? 2. How many potholes were reported in 2025? 3. How many were repaired in time?'), [
    'How many claims were paid?',
    'How many potholes were reported in 2025?',
    'How many were repaired in time?',
  ]);
  assert.deepEqual(splitParts('Please answer: (a) the total spend on agency staff; (b) the number of agency staff employed; and (c) the three biggest agencies.').length, 3);
  assert.deepEqual(splitParts('How many CCTV cameras are there? Where are they? How much did they cost to run in 2024/25?').length, 3);
  assert.deepEqual(splitParts('How many CCTV cameras does the council operate, where are they, and how much did they cost?'), [], 'one sentence is one question');
  assert.deepEqual(splitParts('Please send policy v1.2 and the 2025 figures.'), []);
  assert.deepEqual(splitParts('We had 5) complaints. Please send the list.'), [], 'a stray marker is not a list');
});

test('new questions go to the team that usually holds them, with no setup', () => {
  assert.equal(teamOf('How many potholes were reported in 2025?'), 'Highways');
  assert.equal(teamOf('How many were repaired within the target time?', 'Pothole compensation payouts in 2025'), 'Highways', 'falls back to the request title');
  assert.equal(teamOf('Who decided it, and when?', 'Temporary accommodation spending'), 'Housing', '"it" is not the IT team');
  assert.equal(teamOf('What is the answer?', 'Something else entirely'), 'Records team');
});

test('the demo pothole request: one question answered before, two new for Highways', () => {
  const all = scenarioRequests('2026-12-16').map((r) => ({ ...r, key: r.id }));
  const index = buildIndex(all);
  const parts = partsOf(index, index.byKey.get('O03'), { filter: (d) => !d.open });
  assert.deepEqual(parts.map((p) => p.status), ['answered', 'new', 'new']);
  assert.equal(parts[0].team, null);
  assert.deepEqual(parts.slice(1).map((p) => p.team), ['Highways', 'Highways']);
  assert.deepEqual(partsSummary(parts), { total: 3, answered: 1, partly: 0, new: 2, keys: [parts[0].match.key] });
  // a round-robin whose every question one earlier answer covers is matched whole, as before
  assert.equal(partsOf(index, index.byKey.get('R01'), { filter: (d) => !d.open }), null);
});

test('the letter answers the known questions from earlier answers and leaves a gap for each new one', () => {
  const parts = [
    { n: 1, text: 'How many claims were paid in 2025?', status: 'answered', match: { key: 'FOI-17', period: 'same' } },
    { n: 2, text: 'How many potholes were reported in 2025?', status: 'new', match: null },
  ];
  const sources = { 'FOI-17': { release: { outcome: 'released', summary: '171 paid.', answeredAt: '2026-09-10', exemptions: ['FOIA s.43(2) Commercial interests'] } } };
  const d = draftFromParts({ law: 'uk-foia', request: { key: 'FOI-63', title: 'Potholes 2025', received: '2026-12-12' }, parts, sources });
  assert.equal(d.kind, 'parts');
  assert.match(d.body, /We have answered 1 of your 2 questions before/);
  assert.match(d.body, /1\. How many claims were paid in 2025\?\nWe answered this on 10 Sep 2026 \(our reference FOI-17\): 171 paid\./);
  assert.match(d.body, /2\. How many potholes were reported in 2025\?\n\[add the new information here before sending\]/);
  assert.equal(d.needsEdit, true);
  assert.deepEqual(d.publicInterest, ['FOIA s.43(2) Commercial interests']);
  const pub = draftFromParts({ law: 'uk-foia', request: { key: 'FOI-63', title: 'Potholes 2025', received: '2026-12-12' }, parts, sources: { 'FOI-17': { ...sources['FOI-17'], published: { url: 'https://x/wiki/1' } } } });
  assert.match(pub.body, /already published in our disclosure log: https:\/\/x\/wiki\/1\. Because it is available to you, we are not providing it again \(FOIA s\.21\)/);
});

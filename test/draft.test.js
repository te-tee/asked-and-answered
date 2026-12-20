import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftFromEarlier } from '../src/engine/draft.js';

const request = { key: 'FOI-61', title: 'All consultant contracts signed in 2025', received: '2026-12-14', requester: { name: 'Jess Okafor' } };
const source = {
  key: 'FOI-5',
  title: 'Consultancy contracts signed in 2025',
  release: { outcome: 'part-released', summary: '14 contracts, day rates withheld.', documents: [{ title: 'Register.xlsx' }], exemptions: ['FOIA s.43(2) Commercial interests'], answeredAt: '2026-03-23' },
};

test('reuses an earlier answer, with its documents and exemptions', () => {
  const d = draftFromEarlier({ law: 'uk-foia', request, source, match: { period: 'same' }, org: 'Wrenmouth City Council' });
  assert.equal(d.kind, 'reuse');
  assert.match(d.body, /^Dear Jess Okafor,/);
  assert.match(d.body, /our reference FOI-5/);
  assert.match(d.body, /23 Mar 2026/);
  assert.match(d.body, /• Register\.xlsx/);
  assert.match(d.body, /withheld under FOIA s\.43\(2\)/);
  assert.match(d.body, /Information Commissioner/);
  assert.match(d.body, /Wrenmouth City Council$/);
  assert.equal(d.release.outcome, 'part-released');
  assert.equal(d.needsEdit, false);
});

test('points to the published answer under the law’s own provision', () => {
  const pub = { ...source, published: { url: 'https://wrenmouth.example/wiki/x', title: 'FOI-5 Consultancy contracts', at: '2026-04-01' } };
  const uk = draftFromEarlier({ law: 'uk-foia', request, source: pub });
  assert.equal(uk.kind, 'already-published');
  assert.equal(uk.cite, 'FOIA s.21');
  assert.match(uk.body, /already published in our disclosure log:\nhttps:\/\/wrenmouth\.example\/wiki\/x/);
  assert.equal(uk.release.outcome, 'already-published');
  assert.equal(uk.release.exemptions[0], 'FOIA s.21 Information accessible by other means');
  assert.equal(uk.release.documents[0].url, 'https://wrenmouth.example/wiki/x');
  const us = draftFromEarlier({ law: 'us-foia', request, source: pub });
  assert.match(us.body, /FOIA reading room/);
  assert.match(us.body, /5 U\.S\.C\. 552\(a\)\(2\)/);
  assert.match(us.body, /OGIS/);
  assert.match(draftFromEarlier({ law: 'scot-foisa', request, source: pub }).body, /FOISA s\.25/);
});

test('a partial match leaves a marked gap for the new years', () => {
  const d = draftFromEarlier({ law: 'uk-foia', request, source, match: { period: 'partial', yearsCovered: ['2021', '2022', '2023', '2024'], yearsMissing: ['2025'] } });
  assert.match(d.body, /which covers 2021–2024, is below/);
  assert.match(d.body, /For 2025: \[add the new information here before sending\]/);
  assert.equal(d.needsEdit, true);
});

test('a refusal is repeated as the same position, never as a release', () => {
  const refused = { ...source, release: { outcome: 'refused', summary: 'Addresses withheld.', exemptions: ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'], answeredAt: '2026-01-10' } };
  const d = draftFromEarlier({ law: 'uk-foia', request, source: refused });
  assert.equal(d.kind, 'same-position');
  assert.match(d.body, /our position is the same now/);
  assert.equal(d.release.outcome, 'refused');
});

test('no requester name still reads properly', () => {
  assert.match(draftFromEarlier({ law: 'uk-foia', request: { ...request, requester: null }, source }).body, /^Dear requester,/);
});

test('an earlier answer that stopped part way, or a request for the latest figures, leaves a gap to fill', () => {
  const request = { key: 'FOI-9', title: 'Pothole claims 2025', received: '2026-03-01' };
  const source = { key: 'FOI-2', release: { outcome: 'released', summary: '412 claims Jan–Jun 2025', answeredAt: '2025-08-01' } };
  const part = draftFromEarlier({ law: 'uk-foia', request, source, match: { period: 'same', partPeriod: 'Jan–Jun' } });
  assert.equal(part.needsEdit, true);
  assert.match(part.body, /covered only part of the period \("Jan–Jun"\)\. For the rest: \[add the new information here before sending\]/);
  const old = draftFromEarlier({ law: 'uk-foia', request, source, match: { period: 'unstated', stale: 'latest' } });
  assert.equal(old.needsEdit, true);
  assert.match(old.body, /latest figures\. Up-to-date figures: \[add the new information here before sending\]/);
});

test('reusing a qualified exemption asks for the public interest to be weighed again; absolute ones and cost do not', async () => {
  const { qualifiedIn } = await import('../src/engine/draft.js');
  assert.deepEqual(qualifiedIn(['FOIA s.43(2) Commercial interests', 'FOIA s.40(2) Personal information', 'FOIA s.12 Cost of compliance exceeds the appropriate limit']), ['FOIA s.43(2) Commercial interests']);
  assert.deepEqual(qualifiedIn(['FOIA s.31(1)(a) Law enforcement (prevention of crime)']).length, 1);
  assert.deepEqual(qualifiedIn(['EIR reg 12(5)(e) Commercial confidentiality']).length, 1);
  assert.deepEqual(qualifiedIn(['EIR reg 12(4)(a) Information not held']), []);
  const request = { key: 'FOI-9', title: 'Consultancy day rates 2025', received: '2026-03-01' };
  const source = { key: 'FOI-2', release: { outcome: 'part-released', summary: 'Totals released; day rates withheld.', exemptions: ['FOIA s.43(2) Commercial interests'], answeredAt: '2025-08-01' } };
  const d = draftFromEarlier({ law: 'uk-foia', request, source, match: { period: 'same' } });
  assert.deepEqual(d.publicInterest, ['FOIA s.43(2) Commercial interests']);
  assert.doesNotMatch(d.body, /public interest/i, 'a note for the officer, not a line in the letter');
});

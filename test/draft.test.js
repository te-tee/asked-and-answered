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
  const uk = draftFromEarlier({ law: 'uk-foia', request, source: pub, logPublic: true });
  assert.equal(uk.kind, 'already-published');
  assert.equal(uk.cite, 'FOIA s.21');
  assert.match(uk.body, /already published in our disclosure log:\nhttps:\/\/wrenmouth\.example\/wiki\/x/);
  assert.equal(uk.release.outcome, 'already-published');
  assert.equal(uk.release.exemptions[0], 'FOIA s.21 Information accessible by other means');
  assert.equal(uk.release.documents[0].url, 'https://wrenmouth.example/wiki/x');
  const us = draftFromEarlier({ law: 'us-foia', request, source: pub, logPublic: true });
  assert.match(us.body, /FOIA reading room/);
  assert.match(us.body, /5 U\.S\.C\. 552\(a\)\(2\)/);
  assert.match(us.body, /OGIS/);
  assert.match(draftFromEarlier({ law: 'scot-foisa', request, source: pub, logPublic: true }).body, /FOISA s\.25/);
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

test('a log people can\'t open is never pointed to: the letter sends the information and says why to the officer', () => {
  const pub = { ...source, published: { url: 'https://wrenmouth.example/wiki/x', title: 'FOI-5 Consultancy contracts', at: '2026-04-01' } };
  const d = draftFromEarlier({ law: 'uk-foia', request, source: pub });
  assert.equal(d.kind, 'reuse');
  assert.doesNotMatch(d.body, /s\.21|wiki\/x/);
  assert.match(d.body, /• Register\.xlsx/);
  assert.ok(d.notes.some((n) => /doesn't say the log is public/.test(n) && /FOIA s\.21/.test(n)));
  assert.ok(!d.release.exemptions.some((e) => /s\.21/.test(e)));
});

test('reusing a qualified exemption reminds the officer to weigh the public interest again', () => {
  const d = draftFromEarlier({ law: 'uk-foia', request, source }); // withheld under s.43(2) before
  assert.ok(d.notes.some((n) => /^FOIA s\.43\(2\) needs the public interest weighed again/.test(n)), d.notes.join(' | '));
  assert.doesNotMatch(d.body, /public interest/, 'a note for the officer, not a line in the letter');
  const refused = { ...source, release: { ...source.release, outcome: 'refused', exemptions: ['FOIA s.31(1)(a) Law enforcement (prevention of crime)', 'FOIA s.40(2) Personal information'] } };
  const r = draftFromEarlier({ law: 'uk-foia', request, source: refused });
  assert.deepEqual(r.notes, ['FOIA s.31(1)(a) needs the public interest weighed again today. Last time\'s balance may not hold now.']);
  const absolute = { ...source, release: { ...source.release, exemptions: ['FOIA s.40(2) Personal information', 'FOIA s.21 Information accessible by other means'] } };
  assert.deepEqual(draftFromEarlier({ law: 'uk-foia', request, source: absolute }).notes.filter((n) => /public interest/.test(n)), []);
  const eir = { ...source, release: { ...source.release, exemptions: ['EIR reg 12(5)(e) Commercial confidentiality', 'EIR reg 12(4)(a) Information not held'] } };
  assert.equal(draftFromEarlier({ law: 'uk-eir', request, source: eir }).notes[0], 'EIR reg 12(5)(e) needs the public interest weighed again today. Last time\'s balance may not hold now.');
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

test('a draft names the documents released before, and never says they are attached', () => {
  const d = draftFromEarlier({ law: 'uk-foia', request, source });
  assert.doesNotMatch(d.body, /Attached/);
  if (source.release.documents?.length) {
    assert.match(d.body, /The documents we released then:/);
    assert.ok(d.notes.some((n) => /Add (it|them) under the letter: each file is checked for hidden data before it goes\./.test(n)), d.notes.join(' | '));
  }
  const linked = { ...source, release: { ...source.release, documents: [{ title: 'Register', url: 'https://example.org/register.xlsx' }] } };
  assert.ok(!draftFromEarlier({ law: 'uk-foia', request, source: linked }).notes.some((n) => /under the letter/.test(n)), 'a document with a link needs nothing attached');
});

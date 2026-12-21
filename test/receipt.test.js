import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256 } from '../src/engine/sha256.js';
import { piecesOf, makeReceipt, reveal, shownText, verifyReceipt, verifyEntry, logEntry, verifyLog } from '../src/engine/receipt.js';
import { redact } from '../src/engine/privacy.js';
import { appendRelease, readReleaseLog } from '../src/releaseLog.js';
import { __setKvsForTests, memoryKvs } from '../src/data/kvs.js';

const TEXT = 'We hold 14 contracts. Mr John Smith signed them on 3 May. Call 020 7946 0123 for more. Total £3.5m.\nSee the list.';
const FOUND = [{ text: 'Mr John Smith', label: 'name' }, { text: '020 7946 0123', label: 'phone number' }];
let n = 0;
const salt = () => `salt${n++}`;

test('the hash is SHA-256, byte for byte', () => {
  for (const t of ['', 'abc', 'é – ünïcode 💡', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'y'.repeat(1000)]) assert.equal(sha256(t), createHash('sha256').update(t).digest('hex'));
});

test('a release is cut into sentences and personal details that join back into it exactly', () => {
  const p = piecesOf(TEXT, FOUND);
  assert.equal(p.map((x) => x.text).join(''), TEXT);
  assert.deepEqual(p.filter((x) => x.label).map((x) => x.text), ['Mr John Smith', '020 7946 0123']);
  assert.ok(p.some((x) => x.text === 'Total £3.5m.\n'), 'a decimal point is not the end of a sentence');
  assert.equal(piecesOf('Mr John Smith.', FOUND).map((x) => x.text).join(''), 'Mr John Smith.');
});

test('the page rebuilds the fingerprint, shows the same words as the redacted text, and hides removed pieces', () => {
  const full = makeReceipt({ key: 'FOI-1', answeredAt: '2026-05-03', text: TEXT, findings: FOUND, salt });
  const shown = reveal(full);
  assert.equal(shownText(shown), redact(TEXT, FOUND));
  assert.doesNotMatch(JSON.stringify(shown), /John Smith|7946/);
  const v = verifyReceipt(shown);
  assert.ok(v.ok && v.root === full.root);
  assert.equal(v.removed, 2);
  assert.ok(verifyReceipt(full).ok, 'the full receipt checks too');
  assert.ok(!verifyReceipt(shown, { root: '0'.repeat(64) }).ok, 'a root from the log must match');
});

test('any change to the page breaks the fingerprint', () => {
  const shown = reveal(makeReceipt({ key: 'FOI-1', text: TEXT, findings: FOUND, salt }));
  const edits = [
    (r) => (r.leaves[0].text = 'We hold 15 contracts. '),
    (r) => r.leaves.reverse(),
    (r) => r.leaves.pop(),
    (r) => (r.leaves[0] = { removed: true, label: 'name', hash: 'a'.repeat(64) }),
    (r) => (r.leaves[0].salt = 'other'),
  ];
  for (const edit of edits) {
    const r = structuredClone(shown);
    edit(r);
    assert.equal(verifyReceipt(r).ok, false);
  }
});

test('a detail found after sending removes its whole sentence, since a piece cannot be split later', () => {
  const full = makeReceipt({ key: 'FOI-1', text: 'Priya Shah manages it. The budget is £2m.', salt });
  const shown = reveal(full, [{ text: 'Priya Shah', label: 'name' }]);
  assert.equal(shownText(shown), '[name removed]The budget is £2m.');
  assert.ok(verifyReceipt(shown).ok);
});

test('the release log chains each entry to the one before, and a receipt carries its own entry', async () => {
  __setKvsForTests(memoryKvs());
  try {
    const full = makeReceipt({ key: 'FOI-1', text: TEXT, findings: FOUND, salt });
    const a = await appendRelease({ key: 'FOI-1', root: full.root, at: '2026-12-21' });
    const b = await appendRelease({ key: 'FOI-2', root: 'f'.repeat(64), at: '2026-12-21' });
    assert.deepEqual([a.n, b.n, b.prev], [1, 2, a.head]);
    const log = await readReleaseLog();
    assert.ok(log.ok && log.entries.length === 2 && log.head === b.head);
    assert.ok(verifyEntry({ ...full, log: a }).ok);
    assert.ok(!verifyEntry({ ...full, root: 'f'.repeat(64), log: a }).ok);
    assert.equal(verifyLog([a, { ...b, root: '0'.repeat(64) }]).ok, false);
    assert.equal(logEntry(null, { key: 'FOI-1', root: full.root, at: '2026-12-21' }).head, a.head);
  } finally {
    __setKvsForTests(null);
  }
});

test('the page says when its fingerprint was logged, and carries the receipt intact', async () => {
  const { disclosurePage } = await import('../src/engine/disclosure.js');
  const full = makeReceipt({ key: 'FOI-1', text: TEXT, findings: FOUND, salt });
  const base = { key: 'FOI-1', title: 'Contracts', received: '2026-04-01', law: 'uk-foia', release: { outcome: 'released', summary: redact(TEXT, FOUND), answeredAt: '2026-05-03' }, orgName: 'Wrenmouth' };
  const sent = disclosurePage({ ...base, receipt: { ...reveal(full), when: 'sent', log: { n: 3 } } });
  assert.match(sent.storage, /word for word what we sent, except 2 pieces marked removed\. The reply we sent carries the same fingerprint/);
  assert.ok(sent.preview.at(-1).includes('release log entry 3, logged when the answer was sent'));
  const later = disclosurePage({ ...base, receipt: { ...reveal(full), when: 'published', log: { n: 4 } } });
  assert.match(later.storage, /hasn't changed since it was published\. Its fingerprint is <code>/);
  const json = later.storage.match(/<!\[CDATA\[(.*?)\]\]>/s)[1];
  assert.ok(verifyReceipt(JSON.parse(json)).ok);
  assert.doesNotMatch(later.storage, /John Smith|7946/);
});

test('the stand-alone checker, with Node\'s own SHA-256 and none of the app\'s code, agrees with the app', async () => {
  const { check } = await import('../scripts/verify-receipt.mjs');
  const full = makeReceipt({ key: 'FOI-1', text: TEXT, findings: FOUND, salt });
  const shown = { ...reveal(full), log: logEntry(null, { key: 'FOI-1', root: full.root, at: '2026-12-21' }) };
  const v = check(shown, { root: full.root });
  assert.ok(v.ok && v.rebuilt === full.root && v.matchesYours && v.log.ok);
  assert.equal(v.text, shownText(shown));
  const edited = structuredClone(shown);
  edited.leaves[0].text = 'We hold 15 contracts. ';
  assert.equal(check(edited).ok, false);
  assert.equal(check(shown, { root: 'f'.repeat(64) }).ok, false, 'a different fingerprint in the reply fails');
  assert.equal(check(makeReceipt({ key: 'FOI-2', text: '', salt })).rebuilt, makeReceipt({ key: 'FOI-2', text: '', salt }).root);
});

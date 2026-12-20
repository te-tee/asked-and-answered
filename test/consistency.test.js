import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consistencyOf, consistencyAudit } from '../src/engine/consistency.js';
import { buildIndex, findMatches } from '../src/engine/matcher.js';
import { scenarioRequests } from '../src/seed/scenario.js';

const COST = 'FOIA s.12 Cost of compliance exceeds the appropriate limit';
const earlier = (outcome, exemptions = [], kind = 'same', period = 'same') => ({ key: 'FOI-1', kind, period, release: { outcome, exemptions, answeredAt: '2025-06-02' } });

test('a cost refusal of something released before is flagged, with the earlier answer to reuse', () => {
  const c = consistencyOf({ outcome: 'refused', exemptions: [COST] }, [earlier('released')]);
  assert.equal(c.tone, 'danger');
  assert.equal(c.key, 'FOI-1');
  assert.match(c.title, /^FOI-1 released this on 2 Jun 2025$/);
  assert.match(c.text, /found and sent then, within the cost limit/);
  assert.match(c.cite, /disclosure to the world/);
});

test('a cost exemption on a partial answer counts too, and EIR and FOISA cost limits are read', () => {
  assert.equal(consistencyOf({ outcome: 'part-released', exemptions: [COST] }, [earlier('released')]).tone, 'danger');
  assert.equal(consistencyOf({ outcome: 'refused', exemptions: ['EIR reg 12(4)(b) Manifestly unreasonable'] }, [earlier('already-published')]).tone, 'danger');
  assert.equal(consistencyOf({ outcome: 'refused', exemptions: ['FOISA s.12 Excessive cost of compliance'] }, [earlier('part-released')]).title, 'FOI-1 released most of this on 2 Jun 2025');
});

test('the same subject without the same years is a check, not a verdict', () => {
  for (const [kind, period] of [['same', 'partial'], ['same', 'unstated'], ['partial', 'same']]) {
    const c = consistencyOf({ outcome: 'refused', exemptions: [COST] }, [earlier('released', [], kind, period)]);
    assert.equal(c.tone, 'warn', `${kind}/${period}`);
    assert.equal(c.title, 'FOI-1 released information on this on 2 Jun 2025');
    assert.match(c.text, /^Check what this request asks that FOI-1 didn't\. If it is the same information, it was released then, when finding it fitted within the cost limit\.$/);
  }
});

test('other refusals and "not held" get their own wording', () => {
  const r = consistencyOf({ outcome: 'refused', exemptions: ['FOIA s.43(2) Commercial interests'] }, [earlier('released')]);
  assert.equal(r.tone, 'danger');
  assert.match(r.text, /Unless something has changed/);
  const n = consistencyOf({ outcome: 'not-held', exemptions: [] }, [earlier('released')]);
  assert.equal(n.tone, 'warn');
  assert.match(n.text, /held it then/);
});

test('releasing in full what was withheld as personal data before asks for a second look', () => {
  const c = consistencyOf({ outcome: 'released', exemptions: [] }, [earlier('part-released', ['FOIA s.40(2) Personal information'])]);
  assert.equal(c.tone, 'warn');
  assert.match(c.text, /FOIA s\.40\(2\)/);
  assert.equal(consistencyOf({ outcome: 'released', exemptions: ['FOIA s.40(2) Personal information'] }, [earlier('part-released', ['FOIA s.40(2) Personal information'])]), null);
});

test('nothing is flagged when the answers agree, or the earlier one is only related', () => {
  assert.equal(consistencyOf({ outcome: 'refused', exemptions: [COST] }, [earlier('refused', [COST])]), null);
  assert.equal(consistencyOf({ outcome: 'refused', exemptions: [COST] }, [earlier('released', [], 'related')]), null);
  assert.equal(consistencyOf({ outcome: 'released', exemptions: [] }, [earlier('released')]), null);
  assert.equal(consistencyOf({ outcome: 'refused', exemptions: [COST] }, []), null);
  assert.equal(consistencyOf(null, [earlier('released')]), null);
});

test('the demo has one answer that disagrees: the interpreter costs refused on cost after they were released', () => {
  const all = scenarioRequests('2026-12-18').map((r) => ({ ...r, key: r.id }));
  const a = consistencyAudit(all);
  assert.equal(a.count, 1);
  assert.equal(a.items[0].key, 'P36');
  assert.equal(a.items[0].check.key, 'P35');
  assert.equal(a.items[0].check.tone, 'danger');
  // the window keeps it out once it is older than twelve months
  assert.equal(consistencyAudit(all, { since: '2026-06-01' }).count, 0);
});

test('an open pothole request refused on cost would be flagged against the published figures', () => {
  const all = scenarioRequests('2026-12-18').map((r) => ({ ...r, key: r.id }));
  const index = buildIndex(all);
  const q = index.byKey.get('O03');
  const matches = findMatches(index, q, { filter: (d) => !d.open && !!d.release });
  const c = consistencyOf({ outcome: 'refused', exemptions: [COST] }, matches);
  assert.equal(c.tone, 'danger');
  assert.match(c.key, /^P1[67]$/);
});

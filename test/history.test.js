import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyOf, peopleIn } from '../src/engine/history.js';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runAsUser } from '../src/data/http.js';
import { peopleNames } from '../src/service.js';

test('a request\'s history reads in order, with who did each step', () => {
  const doc = {
    received: '2026-11-02',
    arrival: { at: '2026-11-02T09:14:00.000Z', matched: 'FOI-5', kind: 'same' },
    events: [
      { type: 'clarification-requested', at: '2026-11-04', by: 'acc-a' },
      { type: 'clarification-received', at: '2026-11-09', by: 'acc-a' },
      { type: 'answered', at: '2026-11-20' },
    ],
    log: [
      { what: 'draft-note', at: '2026-11-10T10:00:00.000Z', by: 'acc-b', source: 'FOI-5' },
      { what: 'answered', at: '2026-11-20T15:00:00.000Z', by: 'acc-a', outcome: 'part-released', source: 'FOI-5', group: 11, privacy: { found: 3, removed: 2 } },
      { what: 'published', at: '2026-11-21T08:00:00.000Z', by: 'acc-a' },
    ],
    release: { outcome: 'part-released', answeredAt: '2026-11-20', exemptions: ['FOIA s.31(1)(a) Law enforcement'] },
    published: { url: 'https://example.org/p/1', at: '2026-11-21' },
  };
  const h = historyOf(doc);
  assert.deepEqual(h.map((l) => l.what), [
    'Received',
    'Answered before: matched to FOI-5 on arrival',
    'Asked for clarification: clock stopped',
    'Clarification received: clock restarted',
    'Draft saved as an internal note, from FOI-5',
    'Privacy check: 3 found, 2 removed, 1 kept on purpose',
    'Reply sent: released in part, FOIA s.31(1)(a) Law enforcement, from FOI-5, and to the other 11 requests',
    'Published to the disclosure log',
  ]);
  assert.equal(h[1].by, 'app');
  assert.equal(h[5].tone, 'warn', 'a detail kept on purpose stands out');
  assert.deepEqual(peopleIn(h), ['acc-a', 'acc-b']);
});

test('older records without a log still show their answer and page, and nothing is invented', () => {
  const h = historyOf({ received: '2025-03-01', events: [], release: { outcome: 'released', answeredAt: '2025-03-20' }, published: { url: 'https://x', at: '2025-03-21' } });
  assert.deepEqual(h.map((l) => [l.at, l.what]), [
    ['2025-03-01', 'Received'],
    ['2025-03-20', 'Answer recorded: released in full'],
    ['2025-03-21', 'Published to the disclosure log'],
  ]);
  assert.deepEqual(historyOf({ received: '2026-01-01', events: [] }).map((l) => l.what), ['Received']);
  assert.deepEqual(historyOf(null), []);
});

test('names come from Jira for the viewer, and odd ids are ignored', async () => {
  const fake = fakeAtlassian();
  runAsUser();
  try {
    assert.deepEqual(await peopleNames(['acc-officer', 'acc-gone', '../etc', 'acc-officer']), { 'acc-officer': 'Rita Officer' });
    assert.deepEqual(await peopleNames('nope'), {});
  } finally {
    fake.restore();
  }
});

test('a clean privacy check says names weren\'t checked when the AI check was off', () => {
  const doc = { received: '2026-11-02', log: [
    { what: 'answered', at: '2026-11-20T15:00:00.000Z', by: 'acc-a', outcome: 'released', privacy: { found: 0, removed: 0, ai: false } },
    { what: 'answered', at: '2026-11-21T15:00:00.000Z', by: 'acc-a', outcome: 'released', privacy: { found: 0, removed: 0, ai: true } },
  ] };
  const lines = historyOf(doc).filter((x) => x.what.startsWith('Privacy'));
  assert.equal(lines[0].what, 'Privacy check: no emails or phone numbers found; names not checked (AI off)');
  assert.equal(lines[0].tone, undefined, 'not shown green');
  assert.equal(lines[1].what, 'Privacy check: nothing personal found');
  assert.equal(lines[1].tone, 'ok');
});

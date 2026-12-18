import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex } from '../src/engine/matcher.js';
import { likelySoon } from '../src/engine/seasons.js';

const rec = (key, title, received, answeredAt = null, extra = {}) => ({ key, title, text: '', received, open: !answeredAt, release: answeredAt ? { outcome: 'released', answeredAt } : null, ...extra });

test('a subject asked around this date in each of the last two years is likely soon, with last year’s answer', () => {
  const idx = buildIndex([
    rec('A-1', 'Fly-tipping incidents 2023', '2025-01-10', '2025-01-30'),
    rec('A-2', 'Fly-tipping incidents 2024', '2026-01-05', '2026-01-28', { published: { url: 'https://x.example/fly', title: 'Fly-tipping 2024' } }),
    rec('A-3', 'Library opening hours', '2026-01-08', '2026-01-20'),
  ]);
  const [s, ...rest] = likelySoon(idx, { today: '2026-12-20' });
  assert.equal(rest.length, 0, 'the library asked once is not a pattern');
  assert.equal(s.key, 'A-2');
  assert.equal(s.expected, '2027-01-05');
  assert.deepEqual(s.asked, ['2025-01-10', '2026-01-05']);
  assert.equal(s.source.key, 'A-2');
  assert.equal(s.source.published.url, 'https://x.example/fly');
});

test('nothing is predicted when last year’s ask had no ask a year before it', () => {
  const idx = buildIndex([
    rec('A-1', 'Fly-tipping incidents 2023', '2025-06-10', '2025-06-30'),
    rec('A-2', 'Fly-tipping incidents 2024', '2026-01-05', '2026-01-28'),
  ]);
  assert.deepEqual(likelySoon(idx, { today: '2026-12-20' }), []);
});

test('a subject already asked this time round is not predicted again', () => {
  const idx = buildIndex([
    rec('A-1', 'Fly-tipping incidents 2023', '2025-01-10', '2025-01-30'),
    rec('A-2', 'Fly-tipping incidents 2024', '2026-01-05', '2026-01-28'),
    rec('A-3', 'Fly-tipping incidents 2025', '2026-12-12'),
  ]);
  assert.deepEqual(likelySoon(idx, { today: '2026-12-20' }), []);
});

test('only requests received by today count, and the date window is respected', () => {
  const records = [
    rec('A-1', 'Fly-tipping incidents 2023', '2025-01-10', '2025-01-30'),
    rec('A-2', 'Fly-tipping incidents 2024', '2026-01-05', '2026-01-28'),
  ];
  // too early: the anniversary is more than eight weeks away
  assert.deepEqual(likelySoon(buildIndex(records), { today: '2026-10-01' }), []);
  // a later request that hasn't arrived yet on `today` doesn't hide the prediction
  const idx = buildIndex([...records, rec('A-3', 'Fly-tipping incidents 2025', '2027-01-04')]);
  assert.equal(likelySoon(idx, { today: '2026-12-20' }).length, 1);
});

test('the demo desk shows fly-tipping as likely soon, with an unpublished last answer to publish', async () => {
  const { fakeAtlassian } = await import('./fakeAtlassian.js');
  const { runNextStep } = await import('../src/seed/seed.js');
  const { __pinTodayForTests } = await import('../src/now.js');
  const { runAsUser } = await import('../src/data/http.js');
  const { desk } = await import('../src/desk.js');
  const fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  try {
    for (let i = 0; i < 400; i++) {
      const st = await runNextStep();
      if (st.state.done || st.state.error) break;
    }
    const d = await desk();
    assert.equal(d.likelySoon.length, 1);
    const [s] = d.likelySoon;
    assert.match(s.title, /Fly-tipping/);
    assert.equal(s.source.published, null);
    assert.ok(s.asked.length >= 3);
    assert.ok(!/requester|@/.test(JSON.stringify(d.likelySoon)), 'no requester details');
  } finally {
    fake.restore();
    __pinTodayForTests(null);
  }
});

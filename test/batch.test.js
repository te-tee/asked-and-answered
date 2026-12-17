import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { readyPreview, saveReadyDrafts, MAX_BATCH } from '../src/batch.js';
import { desk } from '../src/desk.js';

// The desk's "Draft all": preview first (saves nothing), then one yes saves every draft as an internal note.
let fake;
let hero;
before(async () => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  let st;
  for (let i = 0; i < 400; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  hero = st.state.hero;
});
after(() => {
  fake.restore();
  __pinTodayForTests(null);
});

const notes = () => [...fake.db.issues.values()].reduce((n, i) => n + (i.comments?.length ?? 0), 0);

test('preview lists each ready request with its source and privacy finding, and saves nothing', async () => {
  const before = notes();
  const { items } = await readyPreview();
  assert.equal(notes(), before);
  assert.ok(items.length >= 3 && items.length <= MAX_BATCH);
  const keys = items.map((x) => x.key);
  assert.ok(keys.includes(hero.consultants));
  assert.ok(!keys.includes('FOI-72'), 'round-robin members are covered by the lead');
  const rr = items.find((x) => x.roundRobin);
  assert.ok(rr && rr.roundRobin >= 2);
  for (const x of items) {
    assert.match(x.from, /^FOI-\d+$/);
    assert.equal(x.drafted, false);
    assert.ok(x.privacy === null || typeof x.privacy === 'string');
  }
});

test('save drafts every previewed request once, then the desk marks them drafted', async () => {
  const keys = (await readyPreview()).items.map((x) => x.key);
  const out = await saveReadyDrafts([...keys, 'FOI-66'], 'acc-officer');
  assert.deepEqual(out.saved.map((x) => x.issueKey).sort(), [...keys].sort());
  assert.ok(out.skipped.some((x) => x.issueKey === 'FOI-66'));
  const d = await desk();
  for (const k of keys) assert.equal(d.open.find((o) => o.key === k).drafted, true);
  const again = await saveReadyDrafts(keys, 'acc-officer');
  assert.equal(again.saved.length, 0);
  assert.ok((await readyPreview()).items.every((x) => x.drafted));
});

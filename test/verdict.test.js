import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { askedBefore, desk } from '../src/desk.js';
import { judgeMatch } from '../src/verdict.js';
import { matchOnArrival } from '../src/arrival.js';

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

test('the demo history: officers reused 14 suggested answers and turned down 2', async () => {
  assert.deepEqual((await desk()).stats.officerChecks, { confirmed: 14, rejected: 2, checked: 16 });
});

test('"not the same" takes the suggestion away for good, and its label off the queue; "same" marks it confirmed', async () => {
  const before = await askedBefore(hero.consultants);
  const best = before.matches[0].key;
  await matchOnArrival(hero.consultants, { retryMs: 0 });
  assert.ok(fake.db.issues.get(hero.consultants).fields.labels?.includes('answered-before'));

  await judgeMatch(hero.consultants, best, 'not', 'acc-officer');
  const after = await askedBefore(hero.consultants);
  assert.ok(!after.matches.some((m) => m.key === best), 'never suggested again for this request');
  assert.ok(!fake.db.issues.get(hero.consultants).fields.labels?.includes('answered-before'), 'label removed');
  assert.equal((await desk()).stats.officerChecks.rejected, 3);

  await judgeMatch(hero.consultants, best, 'same', 'acc-officer');
  const again = await askedBefore(hero.consultants);
  assert.equal(again.matches.find((m) => m.key === best)?.confirmed, true, 'changing your mind brings it back, confirmed');
  assert.deepEqual((await desk()).stats.officerChecks, { confirmed: 15, rejected: 2, checked: 17 });
  await assert.rejects(judgeMatch(hero.consultants, best, 'maybe'), /same/);
});

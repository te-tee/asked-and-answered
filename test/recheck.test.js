import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runAsUser } from '../src/data/http.js';
import { __setLlmForTests, aiStatus } from '../src/ai.js';
import { summarize, recheckNext, recheckStatus, recheckExport } from '../src/recheck.js';
import PAIRS from '../src/proof/recheck-pairs.js';

const fake = fakeAtlassian();
runAsUser();
after(() => {
  __setLlmForTests(null);
  fake.restore();
});

test('the bundled pairs are the 300 published judgements, 100 of them in the blind set', () => {
  assert.equal(PAIRS.length, 300);
  assert.equal(new Set(PAIRS.map((p) => p.id)).size, 300);
  assert.equal(PAIRS.filter((p) => p.blind).length, 100);
  assert.equal(PAIRS.filter((p) => p.judged).length, 51 + 37 + 59);
});

test('agreement and precision are worked out from the verdicts', () => {
  const pairs = [
    { id: 'a', council: 'barnet', judged: true },
    { id: 'b', council: 'barnet', judged: false },
    { id: 'c', council: 'camden', judged: true },
    { id: 'd', council: 'camden', judged: false },
  ];
  const s = summarize({ a: { verdict: 'same' }, b: { verdict: 'different' }, c: { verdict: 'different' }, d: { verdict: 'partial' } }, pairs);
  assert.equal(s.done, 4);
  assert.equal(s.agree, 2);
  assert.equal(s.agreeShare, 50);
  assert.equal(s.matcherPrecision, 50);
  assert.equal(s.claudeSaysUseful, 2);
  assert.equal(s.bothPrecision, 50);
  assert.deepEqual(s.barnet, { pairs: 2, matcherRight: 1, claudeSaysUseful: 1, bothRight: 1 });
  assert.equal(summarize({}, pairs).bothPrecision, null);
});

test('the re-check runs a few pairs a call, carries on where it stopped, and exports every row', async () => {
  let n = 0;
  __setLlmForTests({
    list: async () => ({ models: [{ model: 'claude-sonnet-test', status: 'active', class: 'sonnet' }] }),
    chat: async (prompt) => {
      n++;
      const text = prompt.messages[1].content[0].text;
      assert.match(text, /Answer given: \(no summary recorded\)/, 'titles only, as the judge saw them');
      return { choices: [{ message: { role: 'assistant', content: [{ type: 'text', text: '{"asks":["x"],"covered":[0],"verdict":"same","reason":"Both ask for the same."}' }] } }] };
    },
  });
  await aiStatus({ fresh: true });
  let s = await recheckNext({ restart: true });
  assert.equal(s.summary.done, 3);
  assert.equal(n, 3);
  for (let i = 0; i < 200 && !s.finishedAt; i++) s = await recheckNext();
  assert.ok(s.finishedAt);
  assert.equal(s.summary.done, 300);
  assert.equal(s.summary.claudeSaysUseful, 300);
  assert.equal(s.summary.bothPrecision, s.summary.matcherPrecision, 'saying yes to everything adds nothing');
  const rows = await recheckExport();
  assert.equal(rows.length, 300);
  assert.deepEqual(Object.keys(rows[0]), ['id', 'blind', 'council', 'judged', 'claude', 'reason']);
  assert.equal((await recheckStatus()).summary.done, 300);
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { parseCsv } from '../src/engine/csv.js';
import { answersFromRows, cleanAnswer, councilId } from '../src/engine/neighbours.js';
import { saveNeighbour, listNeighbours, removeNeighbour, loadNeighbours } from '../src/neighbours.js';
import { askedBefore, desk } from '../src/desk.js';
import { findAskedBeforeTool } from '../src/rovo.js';

test('a published log with one date and outcome words becomes answers', () => {
  const csv = 'Reference,Title,Date of response,Outcome,Link\nA1,Potholes 2025,14/03/2026,Part released - s.43,https://example.org/a1\nA2,Library hours,15/03/2026,Information not held,javascript:alert(1)\nA3,Withdrawn one,16/03/2026,Withdrawn,\nA4,,17/03/2026,Released,\n';
  const { answers, skipped } = answersFromRows(parseCsv(csv));
  assert.deepEqual(answers.map((a) => [a.ref, a.outcome, a.answeredAt]), [['A1', 'part-released', '2026-03-14'], ['A2', 'not-held', '2026-03-15']]);
  assert.equal(answers[0].said, 'Part released - s.43');
  assert.equal(answers[0].url, 'https://example.org/a1');
  assert.equal(answers[1].url, null, 'only http(s) links are kept');
  assert.equal(skipped.noTitle, 1);
});

test('stored answers are checked again on the way in', () => {
  assert.equal(cleanAnswer({ title: 'x', answeredAt: '2026-13-99x', outcome: 'released' }), null);
  assert.equal(cleanAnswer({ title: 'x', answeredAt: '2026-01-02', outcome: 'pwned' }), null);
  assert.equal(cleanAnswer({ title: 'a\u0000b'.repeat(200), answeredAt: '2026-01-02', outcome: 'released' }).title.length, 300);
  assert.equal(councilId('Ashmere Borough Council!'), 'ashmere-borough-council');
});

test('a council is saved in chunks, replaced in place and removed', async () => {
  const fake = fakeAtlassian();
  try {
    const many = Array.from({ length: 2000 }, (_, i) => ({ ref: `R${i}`, title: `Question ${i}`, answeredAt: '2026-01-02', outcome: 'released' }));
    const { saved } = await saveNeighbour({ name: 'Test Council', answers: many });
    assert.equal(saved.chunks, 3);
    assert.equal((await loadNeighbours())[0].answers.length, 2000);
    await saveNeighbour({ name: 'Test Council', answers: many.slice(0, 10) });
    assert.equal((await listNeighbours()).length, 1);
    assert.equal(fake.kv._map.has('neighbours-test-council-1'), false, 'the old chunks go');
    for (let i = 0; i < 5; i++) await saveNeighbour({ name: `Other ${i}`, answers: many.slice(0, 1) });
    await assert.rejects(saveNeighbour({ name: 'One too many', answers: many.slice(0, 1) }), /Up to 6/);
    await removeNeighbour('test-council');
    assert.equal((await listNeighbours()).some((c) => c.id === 'test-council'), false);
    assert.equal(fake.kv._map.has('neighbours-test-council-0'), false);
  } finally {
    fake.restore();
  }
});

test('the demo: other councils answered the round-robin and the potholes request', async (t) => {
  const fake = fakeAtlassian();
  t.after(() => fake.restore());
  runAsUser();
  __pinTodayForTests('2026-12-16');
  let st;
  for (let i = 0; i < 400; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  assert.equal(st.state.error, null);
  const { hero } = st.state;

  const pot = await askedBefore(hero.potholes);
  assert.deepEqual(pot.elsewhere.map((e) => e.council).sort(), ['Ashmere Borough Council', 'Fenmoor District Council']);
  assert.ok(pot.matches.every((m) => !String(m.key).startsWith('~')), 'other councils never appear as our own answers');

  const cyber = await askedBefore(hero.cyber);
  const said = Object.fromEntries(cyber.elsewhere.map((e) => [e.council, e.outcome]));
  assert.deepEqual(said, { 'Ashmere Borough Council': 'part-released', 'Fenmoor District Council': 'refused' });

  const d = await desk(st.state.projectKey);
  assert.ok(d.stats.answeredElsewhere >= 1);
  const tempAcc = d.open.find((o) => /Temporary accommodation/.test(o.title));
  assert.equal(tempAcc.elsewhere[0]?.council, 'Ashmere Borough Council');

  const rovo = await findAskedBeforeTool({ issueKey: hero.consultants }, { principal: { accountId: 'acc-officer' } });
  assert.deepEqual(rovo.otherCouncils.map((c) => [c.council, c.outcome]), [['Fenmoor District Council', 'part-released']]);
  assert.ok(rovo.matches.every((m) => !String(m.key).startsWith('~')));
});

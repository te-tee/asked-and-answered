import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { savings, INPUTS } from '../scripts/proof/savings.mjs';

// JUDGES.md is the page judges read first, so its numbers must be the measured ones. Each claim names the words that
// must stand on the page and the words that must stand in its proof file; change a result and this fails until the
// page says the same.

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('JUDGES.md');

const CLAIMS = [
  { page: ['**16** against **16**'], file: 'docs/proof/ONTIME.md', has: ['| 5,272 | 381 (7.2%) | 16 |', '| 3,768 | 239 (6.3%) | 16 |'] },
  { page: ['**36%** (29% to 42%)'], file: 'docs/proof/RESULTS.md', has: ['**36%**', '29% to 42%'] },
  { page: ['**20%** (16% to 26%)'], file: 'docs/proof/RESULTS-CAMDEN.md', has: ['**20%**', '16% to 26%'] },
  { page: ['**28 of 45** Barnet', '**28 of 49** Camden'], file: 'docs/proof/PRECISION.md', has: ['28 of 45 (62%', '28 of 49 (57%'] },
  { page: ['**5,047 of 9,049**'], file: 'docs/proof/PRECISION.md', has: ['5,047 (55.8%)'] },
  { page: ['**22.9%** (15.7% to 30.7%)'], file: 'docs/proof/NEIGHBOURS.md', has: ['22.9%', '15.7% to 30.7%'] },
  { page: ['**0 of 40**'], file: 'docs/proof/CONSISTENCY-CAMDEN.md', has: ['**0**', 'sample of 40'] },
  { page: ['**43%** against **17%** (Barnet)'], file: 'docs/proof/SEASONS.md', has: ['43% of picked subjects', 'against 17%'] },
  { page: ['**96.9%** in 2021, **91.6%** in 2025'], file: 'docs/proof/ONTIME.md', has: ['| 2021 | 1,250 | 1,211 | 96.9% |', '| 2025 | 2,395 | 2,195 | 91.6% |'] },
];

test('the blind judging on the pages is what the person\'s verdicts score to', () => {
  const r = JSON.parse(read('docs/proof/blind-results.json'));
  const person = `**${r.matcher.pct}%** (${r.matcher.n} of ${r.matcher.of})`;
  const ai = `**${r.aiJudge.pct}%** from the AI model`;
  assert.ok(page.includes(person) && page.includes(ai), 'JUDGES.md should quote the blind figures');
  assert.ok(page.includes('](docs/proof/BLIND.md)'));
  const summary = read('docs/proof/SUMMARY.md');
  assert.ok(summary.includes(person) && summary.includes(ai), 'SUMMARY.md should quote the blind figures');
  const blind = read('docs/proof/BLIND.md');
  assert.ok(blind.includes(`**${r.matcher.n} of ${r.matcher.of} (${r.matcher.pct}%)**`));
  assert.ok(blind.includes(`${r.aiJudge.n} of ${r.aiJudge.of} (${r.aiJudge.pct}%)`));
  assert.ok(blind.includes(`kappa ${r.kappa}`));
  const off = r.agreeWithAiJudge.of - r.agreeWithAiJudge.n;
  assert.equal(r.disagree.personUsefulAiNot.length + r.disagree.personNotAiUseful.length, off);
  assert.ok(blind.includes(`All ${off}`));
});

test('the second person and Claude in the app are quoted as their results say', () => {
  const a = JSON.parse(read('docs/proof/agreement-results.json'));
  const c = a.claude;
  const two = a.secondPerson.precision;
  assert.ok(page.includes(`**${two.pct}%** (${two.n} of ${two.of})`), 'JUDGES.md should quote the second person');
  assert.ok(page.includes(`**${c.agreeWithAiJudge.pct}%** (${c.agreeWithAiJudge.n} of ${c.agreeWithAiJudge.of}); unclear on **${c.unclear.pct}%**`));
  assert.ok(page.includes('](docs/proof/CLAUDE-CHECK.md)'));
  const doc = read('docs/proof/CLAUDE-CHECK.md');
  assert.ok(doc.includes(`**${c.unclear.n} of ${c.checked} (${c.unclear.pct}%)**`));
  assert.ok(doc.includes(`${c.agreeWithAiJudge.n} of ${c.agreeWithAiJudge.of} (${c.agreeWithAiJudge.pct}%`));
  assert.ok(doc.includes(`${c.aiJudgeUsefulWhenClaudeSaysUseful.n} of ${c.aiJudgeUsefulWhenClaudeSaysUseful.of} (${c.aiJudgeUsefulWhenClaudeSaysUseful.pct}%`));
  assert.ok(doc.includes(`${c.verdicts.same} / ${c.verdicts.partial} / ${c.verdicts.different}`));
  assert.ok(doc.includes(`All ${c.claudeUsefulWhereAiJudgeNot} disagreements`));
  assert.equal(c.claudeDifferentWhereAiJudgeUseful, 0, 'the page says Claude never called an accepted pair different');
  const blind = read('docs/proof/BLIND.md');
  assert.ok(blind.includes(`**They called ${two.n} of ${two.of} useful (${two.pct}%`));
  assert.ok(blind.includes(`the same verdict on ${a.people.sameVerdict} of 100`));
  assert.ok(blind.includes(`they agree on all ${a.people.bothGaveVerdict.of}`) && a.people.bothGaveVerdict.n === a.people.bothGaveVerdict.of);
  const summary = read('docs/proof/SUMMARY.md');
  assert.ok(summary.includes(`**${c.aiJudgeUsefulWhenClaudeSaysUseful.pct}%** (${c.aiJudgeUsefulWhenClaudeSaysUseful.n} of ${c.aiJudgeUsefulWhenClaudeSaysUseful.of})`));
});

test('every number on the judges\' page stands in its proof file', () => {
  for (const c of CLAIMS) {
    for (const p of c.page) assert.ok(page.includes(p), `JUDGES.md should say ${p}`);
    assert.ok(page.includes(`](${c.file})`), `JUDGES.md should link ${c.file} for ${c.page[0]}`);
    const proof = read(c.file);
    for (const h of c.has) assert.ok(proof.includes(h), `${c.file} should say ${h}`);
  }
});

test('the city\'s figures on the page are the ones the app shows', () => {
  const city = JSON.parse(read('ui/src/data/barnet-city.json'));
  const precision = JSON.parse(read('docs/proof/broad-results.json'));
  assert.equal(city.matched, precision.barnet.matched);
  assert.equal(city.requests, precision.barnet.requests);
  assert.ok(page.includes(`**${city.matched.toLocaleString('en-GB')} of ${city.requests.toLocaleString('en-GB')}**`));
  assert.ok(page.includes(`${Math.round((city.matched / city.requests) * 100)}% suggested at Barnet against ${city.checked.share}% in a judged sample`));
  assert.ok(page.includes(`**${city.checked.share}%** (${city.checked.low}% to ${city.checked.high}%)`));
});

test('every link on the judges\' page goes somewhere', () => {
  const links = [...page.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length > 10);
  for (const l of links) {
    if (/^https:\/\//.test(l)) continue;
    let [file, anchor] = l.split('#');
    file ||= 'JUDGES.md'; // a link within the page
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} should exist`);
    if (anchor) {
      const heads = read(file).split('\n').filter((x) => x.startsWith('#')).map((x) => x.replace(/^#+\s*/, '').toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-'));
      assert.ok(heads.includes(anchor), `${file} should have a heading for #${anchor}`);
    }
  }
});

test('the page counts the agent\'s actions as the manifest does', () => {
  const manifest = read('manifest.yml');
  const actions = manifest.split('\n  action:\n')[1].split(/\n  [a-z]/)[0].match(/^ {4}- key: /gm).length;
  assert.ok(page.includes(`a Rovo agent with ${actions} actions`), `JUDGES.md should say ${actions} actions`);
});

test('no page or screen says a person checked the samples', () => {
  // Every sample so far was judged by an AI model. "By hand" would claim a person did it.
  const files = ['JUDGES.md', 'README.md', 'docs/DEVPOST.md', 'docs/DEMO_SCRIPT.md', 'docs/proof/NEIGHBOURS.md', 'docs/proof/README.md', 'docs/proof/SUMMARY.md',
    'ui/src/components/RepeatCity.jsx', 'ui/src/views/RepeatMap.jsx'];
  for (const f of files) assert.doesNotMatch(read(f), /checked by hand|hand-checked|judged by hand/i, f);
});

test('the on-time page matches its counts file', () => {
  const o = JSON.parse(read('docs/proof/ontime-results.json'));
  const md = read('docs/proof/ONTIME.md');
  for (const y of o.years) assert.ok(md.includes(`${y.answered.toLocaleString('en-GB')} | ${y.onTime.toLocaleString('en-GB')} | ${y.share.toFixed(1)}%`), `ONTIME.md should have ${y.year}`);
  assert.ok(md.includes(`**${o.total.answered.toLocaleString('en-GB')}** | **${o.total.onTime.toLocaleString('en-GB')}** | **${o.total.share}%**`));
});

test('the city\'s requests, towers and the rest, add up to its headline, so playing the years ends on it', () => {
  const city = JSON.parse(read('ui/src/data/barnet-city.json'));
  const all = [...city.subjects.flatMap((s) => s.r), ...city.others];
  assert.equal(all.length, city.requests);
  assert.equal(all.filter((r) => r[2] === 's' || r[2] === 'p').length, city.matched);
  const broad = JSON.parse(read('docs/proof/broad-results.json'));
  assert.equal(city.precision.share, broad.barnet.fresh.precision);
});

test('the tests page names every test file, and only files that exist', () => {
  const doc = read('docs/TESTS.md');
  const named = new Set([...doc.matchAll(/\.\.\/test\/([a-z]+)\.test\.js/g)].map((m) => m[1]));
  const files = readdirSync(new URL('./', import.meta.url)).filter((f) => f.endsWith('.test.js')).map((f) => f.replace('.test.js', ''));
  for (const f of files) assert.ok(named.has(f), `docs/TESTS.md should say what test/${f}.test.js checks`);
  for (const f of named) assert.ok(files.includes(f), `docs/TESTS.md names test/${f}.test.js, which doesn't exist`);
});

test('the savings estimate on the pages is what the script works out, from the measured inputs', () => {
  const out = savings();
  assert.deepEqual(out, JSON.parse(read('docs/proof/savings-results.json')), 'run node scripts/proof/savings.mjs');
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const b = INPUTS.share.barnet;
  const c = INPUTS.share.camden;
  assert.ok(read('docs/proof/RESULTS.md').includes(`**${pct(b.est)}** (${pct(b.low)} to ${pct(b.high)})`));
  assert.ok(read('docs/proof/RESULTS-CAMDEN.md').includes(`**${pct(c.est)}** (${pct(c.low)} to ${pct(c.high)})`));
  const n = (x) => x.toLocaleString('en-GB');
  const money = (x) => `£${n(x)}`;
  const s = out.barnet;
  const doc = read('docs/proof/SAVINGS.md');
  for (const words of [
    `about ${n(s.spentOnRepeats.hours)} officer hours a year, about ${money(s.spentOnRepeats.pounds)}`,
    `${s.spentOnRepeats.weeks} weeks`,
    `about ${n(s.saved['50%'].hours)}\nhours, about ${money(s.saved['50%'].pounds)}`,
    `**${money(s.widest.low.pounds)} to ${money(s.widest.high.pounds)} a year**`,
    `| A quarter of a repeat's time | ${n(s.saved['25%'].hours)} | ${money(s.saved['25%'].pounds)} |`,
    `| Three quarters | ${n(s.saved['75%'].hours)} | ${money(s.saved['75%'].pounds)} |`,
    `| Barnet (35.5%) | ${out.per1000.barnet.repeats} | ${n(out.per1000.barnet.spentOnRepeats.hours)} | ${money(out.per1000.barnet.spentOnRepeats.pounds)} |`,
    `| Camden (20.5%) | ${out.per1000.camden.repeats} | ${n(out.per1000.camden.spentOnRepeats.hours)} | ${money(out.per1000.camden.spentOnRepeats.pounds)} |`,
    'Estimated, not measured',
    'about 850',
  ]) assert.ok(doc.includes(words), `SAVINGS.md should say: ${words}`);
  const head = `${n(s.spentOnRepeats.hours)} officer hours a year (about ${money(s.spentOnRepeats.pounds)})`;
  assert.ok(page.includes(head), 'JUDGES.md quotes the estimate');
  assert.ok(page.includes(`about ${money(s.saved['50%'].pounds)} a year back`));
  assert.ok(page.includes('](docs/proof/SAVINGS.md)'));
});

test('the video captions are the demo script\'s spoken words, scene by scene', () => {
  const rows = read('docs/DEMO_SCRIPT.md').split('\n').filter((l) => /^\| [0-9] \|/.test(l));
  const said = rows.map((l) => l.split('|')[4].trim());
  assert.ok(said.length >= 6);
  assert.equal(read('docs/video/transcript.txt').trim(), said.join('\n\n'));
});

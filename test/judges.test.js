import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// JUDGES.md is the page judges read first, so its numbers must be the measured ones. Each claim names the words that
// must stand on the page and the words that must stand in its proof file; change a result and this fails until the
// page says the same.

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('JUDGES.md');

const CLAIMS = [
  { page: ['**36%** (29% to 42%)'], file: 'docs/proof/RESULTS.md', has: ['**36%**', '29% to 42%'] },
  { page: ['**20%** (16% to 26%)'], file: 'docs/proof/RESULTS-CAMDEN.md', has: ['**20%**', '16% to 26%'] },
  { page: ['**30 of 50** Barnet', '**29 of 50** Camden'], file: 'docs/proof/PRECISION.md', has: ['30 of 50 (60%', '29 of 50 (58%'] },
  { page: ['**5,277 of 9,049**'], file: 'docs/proof/PRECISION.md', has: ['5,277 (58.3%)'] },
  { page: ['**22.9%** (15.7% to 30.7%)'], file: 'docs/proof/NEIGHBOURS.md', has: ['22.9%', '15.7% to 30.7%'] },
  { page: ['**0 of 40**'], file: 'docs/proof/CONSISTENCY-CAMDEN.md', has: ['**0**', 'sample of 40'] },
  { page: ['**96.7%** in 2022, **91.4%** in 2025'], file: 'docs/proof/TIME.md', has: ['| 2022 (from April) | 1,077 | 96.7% |', '| 2025 | 2,380 | 91.4% |'] },
  { page: ['**16** against **16**'], file: 'docs/proof/TIME.md', has: ['| 5,272 | 381 (7.2%) | 16 |', '| 3,768 | 239 (6.3%) | 16 |'] },
  { page: ['**43%** against **17%** (Barnet)'], file: 'docs/proof/SEASONS.md', has: ['43% of picked subjects', 'against 17%'] },
];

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
  const precision = JSON.parse(read('docs/proof/precision-results.json'));
  assert.equal(city.matched, precision.barnet.matched);
  assert.equal(city.requests, precision.barnet.requests);
  assert.ok(page.includes(`**${city.matched.toLocaleString('en-GB')} of ${city.requests.toLocaleString('en-GB')}**`));
  assert.ok(page.includes(`${Math.round((city.matched / city.requests) * 100)}% suggested at Barnet against ${city.checked.share}% judged on a sample`));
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

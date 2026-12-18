// Precision check for the stricter "answered before" rule (M47), on both councils' logs.
//   node scripts/proof/precision.mjs barnet.csv camden.csv            replay both, write a fresh sample to judge
//   node scripts/proof/precision.mjs barnet.csv camden.csv --judged   also score docs/proof/precision-judged.csv
// The rule was tuned on the 200 pairs judged earlier (barnet-judged.csv, camden-judged.csv). The fresh sample uses a
// new seed and leaves out every request in those 200, so its precision is measured on pairs nobody tuned on.
// Writes docs/proof/precision-results.json and precision-sample.csv (titles and dates only, no score).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { parseCsv, barnetRecords, seededSample, wilson } from './replay-csv.mjs';
import { camdenRecords } from './replay-camden.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof');
const COUNCILS = [
  { tag: 'barnet', name: 'London Borough of Barnet', from: '2022-04-01', load: (f) => barnetRecords(parseCsv(readFileSync(f, 'utf8'))) },
  { tag: 'camden', name: 'London Borough of Camden', from: '2024-03-01', load: (f) => camdenRecords(parseCsv(readFileSync(f, 'utf8')), {}).records },
];
const PER_COUNCIL = 50;
const SEED = 20261218;
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

function main() {
  const [barnetFile, camdenFile, ...flags] = process.argv.slice(2);
  if (!camdenFile) throw new Error('usage: precision.mjs <barnet.csv> <camden.csv> [--judged]');
  const files = { barnet: barnetFile, camden: camdenFile };
  const results = {};
  const sampleLines = ['n,council,new_request,received,earlier_answer,earlier_answered,useful'];
  let n = 0;
  for (const c of COUNCILS) {
    const records = c.load(files[c.tag]);
    const r = replay(records, { from: c.from, examples: 0 });
    const old = JSON.parse(readFileSync(resolve(OUT, `${c.tag}-results.json`), 'utf8'));
    const tunedOn = new Set(old.sample.map((p) => p.key));
    const suggestions = r.pairs.filter((p) => p.best && ['same', 'partial'].includes(p.best.kind) && !tunedOn.has(p.key));
    const sample = seededSample(suggestions, PER_COUNCIL, SEED);
    results[c.tag] = { name: c.name, records: records.length, requests: r.requests, matched: r.matched, matchedShare: r.matchedShare, byKind: r.byKind, previous: { matched: old.matched, matchedShare: old.matchedShare }, sample: sample.map((p) => ({ key: p.key, source: p.best.key, kind: p.best.kind, score: p.best.score })) };
    for (const p of sample) sampleLines.push([++n, c.tag, p.title, p.received, p.best.title, p.best.answeredOn, ''].map(csvCell).join(','));
    console.log(`${c.tag}: replayed ${r.requests}, matched ${r.matched} (${r.matchedShare}%), before the rule ${old.matched} (${old.matchedShare}%)`);
  }
  writeFileSync(resolve(OUT, 'precision-sample.csv'), sampleLines.join('\n') + '\n');

  if (flags.includes('--judged')) {
    const judged = resolve(OUT, 'precision-judged.csv');
    if (!existsSync(judged)) throw new Error('no docs/proof/precision-judged.csv yet');
    const rows = parseCsv(readFileSync(judged, 'utf8')).slice(1);
    for (const c of COUNCILS) {
      const marks = rows.filter((x) => x[1] === c.tag).map((x) => String(x[6] ?? '').trim().toLowerCase());
      const k = marks.filter((m) => m === 'yes').length;
      const m = marks.filter((x) => x === 'yes' || x === 'no').length;
      const [lo, hi] = wilson(k, m);
      const cov = results[c.tag].matched / results[c.tag].requests;
      results[c.tag].precision = { useful: k, judged: m, lo, hi };
      results[c.tag].estimate = { share: cov * (k / m), lo: cov * lo, hi: cov * hi };
      console.log(`${c.tag}: precision ${k}/${m} = ${pct(k / m)} (${pct(lo)} to ${pct(hi)}), estimate ${pct(cov * (k / m))} (${pct(cov * lo)} to ${pct(cov * hi)})`);
    }
  }
  writeFileSync(resolve(OUT, 'precision-results.json'), JSON.stringify({ seed: SEED, perCouncil: PER_COUNCIL, ...results }, null, 1));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

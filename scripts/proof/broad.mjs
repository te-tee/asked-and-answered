// The broad-title rule (20 Dec 2026): on a titles-only log, a match on one common topic word ("Housing information"
// against "Housing data") is only related. This measures what the rule changes on both councils' logs, and re-scores
// the fresh judged sample (precision-judged.csv) without judging anything again: a pair the rule drops is left out.
//   node scripts/proof/broad.mjs barnet.csv camden.csv        writes docs/proof/broad-results.json
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { parseCsv, barnetRecords, wilson } from './replay-csv.mjs';
import { camdenRecords } from './replay-camden.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof');
const read = (f) => readFileSync(resolve(OUT, f), 'utf8');
const rowsOf = (f) => {
  const [h, ...b] = parseCsv(read(f));
  return b.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
};
const [barnetFile, camdenFile] = process.argv.slice(2);
if (!camdenFile) throw new Error('usage: broad.mjs <barnet.csv> <camden.csv>');
const COUNCILS = [
  { tag: 'barnet', from: '2022-04-01', load: () => barnetRecords(parseCsv(readFileSync(barnetFile, 'utf8'))) },
  { tag: 'camden', from: '2024-03-01', load: () => camdenRecords(parseCsv(readFileSync(camdenFile, 'utf8')), {}).records },
];
const before = JSON.parse(read('precision-results.json'));
const judged = rowsOf('precision-judged.csv');
const out = { rule: 'broad-title', date: '2026-12-20' };
for (const c of COUNCILS) {
  const r = replay(c.load(), { from: c.from, examples: 0 });
  const strong = new Map(r.pairs.filter((p) => p.best && ['same', 'partial'].includes(p.best.kind)).map((p) => [p.key, p.best.key]));
  const rows = judged.filter((x) => x.council === c.tag);
  const sample = before[c.tag].sample;
  let kept = 0;
  let keptUseful = 0;
  let droppedUseful = 0;
  rows.forEach((row, i) => {
    const still = strong.get(sample[i].key) === sample[i].source;
    if (still) {
      kept += 1;
      if (row.useful === 'yes') keptUseful += 1;
    } else if (row.useful === 'yes') droppedUseful += 1;
  });
  const [lo, hi] = wilson(keptUseful, kept);
  out[c.tag] = {
    requests: r.requests,
    matched: r.matched,
    matchedShare: r.matchedShare,
    matchedBefore: before[c.tag].matched,
    fresh: { judged: rows.length, kept, keptUseful, precision: Math.round((keptUseful / kept) * 100), low: Math.round(lo * 100), high: Math.round(hi * 100), droppedUseful },
  };
  console.log(c.tag, JSON.stringify(out[c.tag]));
}
writeFileSync(resolve(OUT, 'broad-results.json'), `${JSON.stringify(out, null, 1)}\n`);

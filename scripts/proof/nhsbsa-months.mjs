#!/usr/bin/env node
// Post-hoc, after the pre-registered NHS BSA run: what the month check changes. Not pre-registered, and measured on
// the same 60 pairs that showed the problem, so it is optimistic and reported apart from the pre-registered figures.
//
//   node scripts/proof/nhsbsa-months.mjs path/to/nhsbsa-foi-log.json
//
// Replays the log with today's matcher and looks again at the 60 judged pairs: which ones the matcher now calls the
// same question for another month, and how precise the suggestions that remain are. Writes docs/proof/nhsbsa-months.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { parseCsv, wilson } from './replay-csv.mjs';
import { nhsbsaRecords } from './replay-nhsbsa.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof');
const FROM = '2024-03-01';

function main() {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error('usage: nhsbsa-months.mjs <nhsbsa-foi-log.json>');
  const { records } = nhsbsaRecords(JSON.parse(readFileSync(file, 'utf8')));
  const r = replay(records, { from: FROM });
  const byKey = new Map(r.pairs.map((p) => [p.key, p]));
  const rows = parseCsv(readFileSync(resolve(OUT, 'nhsbsa-judged.csv'), 'utf8'));
  const head = rows[0];
  const col = (name) => head.indexOf(name);
  const judged = rows.slice(1).filter((x) => x.length > 1).map((x) => ({ n: Number(x[col('n')]), key: x[col('new_request')], source: x[col('earlier_request')], useful: x[col('useful')] === 'yes' }));
  const pairs = judged.map((j) => {
    const best = byKey.get(j.key)?.best;
    const kind = !best ? 'none' : best.key === j.source ? best.kind : `other ${best.kind}`;
    return { n: j.n, key: j.key, source: j.source, useful: j.useful, now: kind };
  });
  const kept = pairs.filter((p) => p.now === 'same' || p.now === 'partial');
  const k = kept.filter((p) => p.useful).length;
  const [lo, hi] = wilson(k, kept.length);
  const moved = pairs.filter((p) => p.now === 'period');
  const changed = pairs.filter((p) => !['same', 'partial', 'period'].includes(p.now));
  const out = {
    note: 'post-hoc: not pre-registered; measured on the 60 pairs that showed the problem',
    coverage: { n: r.matched, of: r.requests, pct: r.matchedShare },
    byKind: r.byKind,
    judged: pairs.length,
    nowOtherMonths: { n: moved.length, useful: moved.filter((p) => p.useful).length },
    nowSomethingElse: { n: changed.length, useful: changed.filter((p) => p.useful).length },
    kept: { n: kept.length, useful: k, pct: kept.length ? Math.round((100 * k) / kept.length) : null, ci: [Math.round(100 * lo), Math.round(100 * hi)] },
    pairs,
  };
  writeFileSync(resolve(OUT, 'nhsbsa-months.json'), `${JSON.stringify(out, null, 1)}\n`);
  const { pairs: _p, ...brief } = out;
  console.log(JSON.stringify(brief));
}

if (import.meta.url === `file://${process.argv[1]}`) main();

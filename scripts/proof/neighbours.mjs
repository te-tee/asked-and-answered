#!/usr/bin/env node
// Exploratory: when a request reaches one council, had a neighbour already answered the same question? Barnet's
// requests against Camden's published answers (and the reverse), using the product's matcher, as of the day each
// request arrived: only answers the neighbour had sent before then count.
//
//   node scripts/proof/neighbours.mjs barnet.csv camden.csv            counts, and a seeded sample to judge
//   node scripts/proof/neighbours.mjs barnet.csv camden.csv --judged   also score docs/proof/neighbours-judged.csv
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, findMatches } from '../../src/engine/matcher.js';
import { parseCsv, barnetRecords, seededSample, wilson } from './replay-csv.mjs';
import { camdenRecords } from './replay-camden.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'docs/proof');
const SAMPLE = 40;
const SEED = 20261219;

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

/** For each request of `asking` received on or after `from`, the best answer `answering` had sent before it arrived. */
export function neighbourPairs(asking, answering, { from }) {
  const index = buildIndex([...asking, ...answering]);
  const theirs = new Set(answering.map((r) => r.key));
  const out = [];
  for (const q of index.items) {
    if (!theirs.has(q.key) && q.received >= from) {
      const known = (d) => theirs.has(d.key) && d.release && d.release.answeredAt < q.received;
      const [best] = findMatches(index, q, { filter: known, limit: 1 });
      out.push({ key: q.key, title: q.title, received: q.received, best: best ? { key: best.key, title: best.title, kind: best.kind, period: best.period, score: best.score, answeredAt: index.byKey.get(best.key).release.answeredAt } : null });
    }
  }
  return out;
}

const tally = (pairs) => {
  const byKind = { same: 0, partial: 0, period: 0, related: 0, none: 0 };
  for (const p of pairs) byKind[p.best?.kind ?? 'none']++;
  return { requests: pairs.length, byKind, matched: byKind.same + byKind.partial, matchedShare: Math.round(((byKind.same + byKind.partial) / pairs.length) * 1000) / 10 };
};

function main() {
  const [bf, cf, ...flags] = process.argv.slice(2);
  if (!bf || !cf) throw new Error('usage: neighbours.mjs <barnet.csv> <camden.csv> [--judged]');
  const barnet = barnetRecords(parseCsv(readFileSync(bf, 'utf8')));
  const { records: camden } = camdenRecords(parseCsv(readFileSync(cf, 'utf8')), {});
  const camdenFirst = camden.map((r) => r.release.answeredAt).sort()[0];
  const barnetFirst = barnet.filter((r) => r.release).map((r) => r.release.answeredAt).sort()[0];
  // a year of the neighbour's answers before we start counting, so "none" means none in a year, not none yet
  const from = (d) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
  const b2c = neighbourPairs(barnet, camden, { from: from(camdenFirst) });
  const c2b = neighbourPairs(camden.filter((r) => r.received !== '1900-01-01'), barnet, { from: from(barnetFirst) });
  const results = { barnetAskedCamdenAnswered: { from: from(camdenFirst), ...tally(b2c) }, camdenAskedBarnetAnswered: { from: from(barnetFirst), ...tally(c2b) } };

  const hits = b2c.filter((p) => p.best && (p.best.kind === 'same' || p.best.kind === 'partial'));
  const sample = seededSample(hits, SAMPLE, SEED);
  const sampleFile = resolve(OUT, 'neighbours-sample.csv');
  writeFileSync(sampleFile, ['n,barnet,received,barnet_title,camden,camden_answered,camden_title,kind', ...sample.map((p, i) => [i + 1, p.key, p.received, p.title, p.best.key, p.best.answeredAt, p.best.title, p.best.kind].map(csvCell).join(','))].join('\n') + '\n');

  const judgedFile = resolve(OUT, 'neighbours-judged.csv');
  if (flags.includes('--judged') && existsSync(judgedFile)) {
    const rows = parseCsv(readFileSync(judgedFile, 'utf8')).slice(1);
    const yes = rows.filter((r) => /^y/i.test(String(r[8] ?? '').trim())).length;
    const [lo, hi] = wilson(yes, rows.length);
    const est = (yes / rows.length) * results.barnetAskedCamdenAnswered.matchedShare;
    results.judged = { sample: rows.length, sameInformation: yes, precision: pct(yes / rows.length), interval: [pct(lo), pct(hi)], estimatedShare: `${est.toFixed(1)}%`, estimatedInterval: [`${(lo * results.barnetAskedCamdenAnswered.matchedShare).toFixed(1)}%`, `${(hi * results.barnetAskedCamdenAnswered.matchedShare).toFixed(1)}%`] };
  }
  writeFileSync(resolve(OUT, 'neighbours-results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(results, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) main();

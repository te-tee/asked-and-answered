#!/usr/bin/env node
// Exploratory, after the pre-registered replication: in Camden's real log, how often was a request refused on cost
// when the best earlier match, answered before it arrived, had released the information? Uses the product's own
// check (src/engine/consistency.js) on outcomes read from each published letter.
//
//   node scripts/proof/consistency-camden.mjs path/to/camden.csv            counts, and a seeded sample to judge
//   node scripts/proof/consistency-camden.mjs path/to/camden.csv --judged   also score docs/proof/consistency-judged.csv
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { consistencyOf } from '../../src/engine/consistency.js';
import { parseCsv, seededSample, wilson } from './replay-csv.mjs';
import { camdenRecords, letterStart } from './replay-camden.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'docs/proof');
const FROM = '2024-03-01';
const SAMPLE = 40;
const SEED = 20261218;

/** What a Camden letter says it did, from its standard wording. Cost refusals first (they also say "holds"), then
 *  "neither confirm nor deny" (it also says "holds the information requested"), then part, whole refusals, not held. */
export function outcomeOfLetter(text) {
  const s = String(text ?? '').toLowerCase().replace(/\s+/g, ' ');
  if (/section 12|cost of compliance|appropriate limit/.test(s) && /refus/.test(s)) return { outcome: 'refused', exemptions: ['FOIA s.12 Cost of compliance exceeds the appropriate limit'] };
  if (/neither confirm nor deny/.test(s)) return { outcome: 'refused', exemptions: [] };
  if (/withholding some|holds some/.test(s)) return { outcome: 'part-released', exemptions: [] };
  if (/withholding all|withholding the information|information is being withheld|is withheld because/.test(s)) return { outcome: 'refused', exemptions: [] };
  if (/does not hold/.test(s)) return { outcome: 'not-held', exemptions: [] };
  if (/holds the information requested/.test(s)) return { outcome: 'released', exemptions: [] };
  return null;
}

/** Where the letter applies the cost limit: what the judge needs to see of a refusal. */
export function costPassage(text, n = 700) {
  const s = String(text ?? '').replace(/\s+/g, ' ');
  const i = s.search(/section 12|cost of compliance|appropriate limit/i);
  return i < 0 ? '' : s.slice(Math.max(0, i - n / 2), i + n / 2).trim();
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error('usage: consistency-camden.mjs <camden.csv> [--judged]');
  const rows = parseCsv(readFileSync(file, 'utf8'));
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const [ci, ct] = [head.indexOf('identifier'), head.indexOf('document text')];
  const letters = new Map(rows.slice(1).map((r) => [`C-${String(r[ci]).trim()}`, r[ct]]));
  const { records } = camdenRecords(rows, {});
  // the replay's records say "released" for everything; give each the outcome its letter states
  for (const x of records) {
    const o = outcomeOfLetter(letters.get(x.key));
    x.release = { ...x.release, outcome: o?.outcome ?? 'unknown', exemptions: o?.exemptions ?? [] };
  }
  const r = replay(records, { from: FROM });
  const byKey = new Map(records.map((x) => [x.key, x]));
  const reported = r.pairs.length;
  const costRefused = r.pairs.filter((p) => byKey.get(p.key).release.exemptions.length).length;
  const flagged = [];
  for (const p of r.pairs) {
    if (!p.best) continue;
    const earlier = byKey.get(p.best.key);
    const check = consistencyOf(byKey.get(p.key).release, [{ key: p.best.key, kind: p.best.kind, period: p.best.period, release: earlier.release }]);
    if (check) flagged.push({ p, check, cost: byKey.get(p.key).release.exemptions.length > 0 });
  }
  const cost = flagged.filter((f) => f.cost);
  const summary = {
    from: FROM, reported, costRefused,
    flagged: flagged.length,
    byKind: Object.fromEntries(['cost', 'refused', 'not-held', 'personal'].map((k) => [k, 0])),
    costAgainstReleased: cost.length,
    costSameYears: cost.filter((f) => f.check.tone === 'danger').length,
    red: flagged.filter((f) => f.check.tone === 'danger').length,
  };
  for (const f of flagged) {
    const k = f.cost ? 'cost' : f.check.tone === 'warn' && /personal/.test(f.check.title) ? 'personal' : byKey.get(f.p.key).release.outcome;
    summary.byKind[k] = (summary.byKind[k] ?? 0) + 1;
  }
  console.log(`requests reported from ${FROM}: ${reported}; refused on cost: ${costRefused}; flagged by the check: ${flagged.length}`, summary.byKind);

  const sample = seededSample(cost.map((f) => f.p), SAMPLE, SEED);
  const lines = ['n,refused_request,received,refusal_letter,cost_passage,earlier_answer,earlier_answered,earlier_letter,inconsistent'];
  sample.forEach((p, i) => lines.push([i + 1, p.title, p.received, letterStart(letters.get(p.key), 900), costPassage(letters.get(p.key)), p.best.title, p.best.answeredOn, letterStart(letters.get(p.best.key), 1400), ''].map(csvCell).join(',')));
  writeFileSync(resolve(OUT, 'consistency-sample.csv'), lines.join('\n') + '\n');

  const judgedFile = resolve(OUT, 'consistency-judged.csv');
  if (flags.includes('--judged') && existsSync(judgedFile)) {
    const judged = parseCsv(readFileSync(judgedFile, 'utf8')).slice(1).filter((x) => x.length > 8);
    const yes = judged.filter((x) => x[8].trim().toLowerCase() === 'yes').length;
    const n = judged.length;
    const [lo, hi] = wilson(yes, n);
    summary.judged = { n, yes, share: yes / n, ci: [lo, hi], estimate: Math.round((yes / n) * cost.length), estimateCi: [Math.round(lo * cost.length), Math.round(hi * cost.length)] };
    console.log(`judged ${n}: ${yes} inconsistent (${pct(yes / n)}, 95% CI ${pct(lo)} to ${pct(hi)}): about ${summary.judged.estimate} of ${cost.length} cost refusals (${summary.judged.estimateCi.join(' to ')})`);
  }
  writeFileSync(resolve(OUT, 'consistency-results.json'), JSON.stringify({ ...summary, sample: sample.map((p) => ({ key: p.key, source: p.best.key, kind: p.best.kind, period: p.best.period, score: p.best.score, flag: cost.find((f) => f.p === p).check.tone })) }, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

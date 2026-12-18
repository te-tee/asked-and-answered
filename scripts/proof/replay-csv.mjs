#!/usr/bin/env node
// The pre-registered real-data run (docs/proof/PREREGISTRATION.md).
//
//   node scripts/proof/replay-csv.mjs path/to/barnet.csv            replay, baseline, sample to judge
//   node scripts/proof/replay-csv.mjs path/to/barnet.csv --judged   also score docs/proof/barnet-judged.csv
//
// Writes docs/proof/barnet-results.json, docs/proof/barnet-sample.csv (titles and dates only, no scores) and, with
// --judged, docs/proof/barnet-table.md (the table RESULTS.md is written from).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'docs/proof');
const FROM = '2022-04-01';
const SAMPLE = 100;
const SEED = 20261222;

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim())) rows.push(row);
      (row = []), (field = '');
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows;
}

const isoOf = (d) => {
  const m = String(d ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};

/** Barnet's columns to replay records (mapping as pre-registered). */
export function barnetRecords(rows) {
  const [head, ...body] = rows;
  const col = (name) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const c = { id: col('case number'), received: col('date received'), completed: col('date completed'), status: col('status'), label: col('case label') };
  for (const [k, v] of Object.entries(c)) if (v < 0) throw new Error(`column for ${k} not found in: ${head.join(', ')}`);
  const seen = new Set();
  const out = [];
  for (const r of body) {
    const id = String(r[c.id] ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const received = isoOf(r[c.received]);
    const title = String(r[c.label] ?? '').replace(/\s+/g, ' ').trim();
    if (!received || !title) continue;
    const completed = isoOf(r[c.completed]);
    const status = String(r[c.status] ?? '').trim();
    const sent = /information sent/i.test(status);
    out.push({
      key: `B-${id}`,
      title,
      text: '',
      received,
      open: !completed,
      status,
      release: completed && sent ? { outcome: /all information sent/i.test(status) ? 'released' : 'part-released', answeredAt: completed } : null,
    });
  }
  return out;
}

const normTitle = (t) => t.toLowerCase().replace(/freedom of information( act)?( request)?|foi( request)?|eir( request)?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Baseline: exact title match against requests answered before the day it arrived. */
export function baseline(records, from) {
  const answered = records.filter((r) => r.release).sort((a, b) => (a.release.answeredAt < b.release.answeredAt ? -1 : 1));
  const firstAnswered = new Map();
  for (const r of answered) {
    const t = normTitle(r.title);
    if (t && !firstAnswered.has(t)) firstAnswered.set(t, r.release.answeredAt);
  }
  const reported = records.filter((r) => r.received >= from);
  const hits = reported.filter((r) => {
    const at = firstAnswered.get(normTitle(r.title));
    return at && at < r.received;
  }).length;
  return { requests: reported.length, matched: hits, matchedShare: Math.round((hits / reported.length) * 1000) / 10 };
}

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededSample(list, n, seed) {
  const rand = mulberry32(seed);
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** 95% Wilson score interval for k successes out of n. */
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error('usage: replay-csv.mjs <barnet.csv> [--judged]');
  const records = barnetRecords(parseCsv(readFileSync(file, 'utf8')));
  const t0 = Date.now();
  const r = replay(records, { from: FROM });
  const base = baseline(records, FROM);
  const suggestions = r.pairs.filter((p) => p.best && ['same', 'partial'].includes(p.best.kind));
  const sample = seededSample(suggestions, SAMPLE, SEED);

  const { pairs, ...summary } = r;
  writeFileSync(resolve(OUT, 'barnet-results.json'), JSON.stringify({ file: file.split('/').at(-1), records: records.length, from: FROM, seconds: (Date.now() - t0) / 1000, ...summary, baseline: base, sample: sample.map((p) => ({ key: p.key, source: p.best.key, kind: p.best.kind, score: p.best.score })) }, null, 1));
  // what the judge sees: titles and dates only
  const lines = ['n,new_request,received,earlier_answer,earlier_answered,useful'];
  sample.forEach((p, i) => lines.push([i + 1, p.title, p.received, p.best.title, p.best.answeredOn, ''].map(csvCell).join(',')));
  writeFileSync(resolve(OUT, 'barnet-sample.csv'), lines.join('\n') + '\n');
  console.log(`records ${records.length}, reported ${r.requests} from ${FROM}, matched ${r.matched} (${r.matchedShare}%), baseline ${base.matched} (${base.matchedShare}%)`);
  console.log(`round-robins ${r.roundRobins.groups} (${r.roundRobins.requests} requests), repeated subjects ${r.repeats.subjects}, asked after third ${r.repeats.afterThird}`);

  if (flags.includes('--judged')) {
    const judged = resolve(OUT, 'barnet-judged.csv');
    if (!existsSync(judged)) throw new Error('no docs/proof/barnet-judged.csv yet');
    const rows = parseCsv(readFileSync(judged, 'utf8')).slice(1);
    const marks = rows.map((x) => String(x[5] ?? '').trim().toLowerCase());
    const n = marks.filter((m) => m === 'yes' || m === 'no').length;
    const k = marks.filter((m) => m === 'yes').length;
    const [lo, hi] = wilson(k, n);
    const cov = r.matched / r.requests;
    const md = `# Barnet replay, generated by scripts/proof/replay-csv.mjs

Data: London Borough of Barnet, FOI requests received 2021-26. Contains public sector information licensed under the
Open Government Licence v3.0. Method and measures: [PREREGISTRATION.md](PREREGISTRATION.md).

| Measure | Result |
|---|---|
| Requests replayed (received from ${FROM}) | ${r.requests} |
| Coverage: an earlier answer suggested as *Asked and answered* or *Partly answered* | ${r.matched} (${pct(cov)}) |
| Baseline coverage, exact title match | ${base.matched} (${pct(base.matched / base.requests)}) |
| Precision on ${n} suggestions judged blind to the match score | ${k}/${n} = ${pct(k / n)} (95% CI ${pct(lo)} to ${pct(hi)}) |
| **Estimated share of requests already answered once** | **${pct(cov * (k / n))}** (${pct(cov * lo)} to ${pct(cov * hi)}) |
| Subjects asked three or more times | ${r.repeats.subjects} |
| Requests that arrived after their subject's third ask | ${r.repeats.afterThird} |
| Round-robins (near-identical within 21 days) | ${r.roundRobins.groups} groups, ${r.roundRobins.requests} requests |

Judged by the AI assistant that built the matcher, from titles and dates only; every judgement is in
[barnet-judged.csv](barnet-judged.csv). Titles are short case labels, so this understates matching on full requests.
`;
    writeFileSync(resolve(OUT, 'barnet-table.md'), md);
    console.log(md);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

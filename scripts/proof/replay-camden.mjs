#!/usr/bin/env node
// The pre-registered Camden replication (docs/proof/PREREGISTRATION-CAMDEN.md). Same method as Barnet.
//
//   node scripts/proof/replay-camden.mjs path/to/camden.csv            replay, baseline, sample to judge
//   node scripts/proof/replay-camden.mjs path/to/camden.csv --judged   also score docs/proof/camden-judged.csv
//   node scripts/proof/replay-camden.mjs path/to/camden.csv --text     post-hoc: match on title + letter text
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { parseCsv, baseline, seededSample, wilson } from './replay-csv.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'docs/proof');
const FROM = '2024-03-01';
const SAMPLE = 100;
const SEED = 20261222;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const iso = (y, m, d) => (y > 1999 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null);
const isoOf = (s) => {
  const m = String(s ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? iso(+m[3], +m[2], +m[1]) : null;
};
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

/** The request's date, from the letter's first sentence. */
export function receivedFrom(text) {
  const t = String(text ?? '').slice(0, 600);
  const m = t.match(/request[^.]{0,40}?(?:dated|received on|received|of)\s+(\d{1,2})\s*\/\s*(\d{1,2})\s*\/+\s*(\d{4})/i);
  if (m) return iso(+m[3], +m[2], +m[1]);
  const w = t.match(/request[^.]{0,40}?(?:dated|received on|received|of)\s+(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/i);
  if (w) {
    const mo = MONTHS.indexOf(w[2].toLowerCase()) + 1;
    return mo ? iso(+w[3], mo, +w[1]) : null;
  }
  return null;
}

/** The letter after its date, reference and greeting: what the judge reads. */
export function letterStart(text, n = 400) {
  return String(text ?? '')
    .replace(/^.*?\bDear (?:Requester|Sir or Madam|Sir|Madam|[A-Z][\w'-]+(?: [A-Z][\w'-]+)?)[,.]?\s*/s, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
}

/** Camden's columns to replay records (mapping as pre-registered). */
export function camdenRecords(rows, { withText = false } = {}) {
  const [head, ...body] = rows;
  const col = (name) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const c = { id: col('identifier'), date: col('document date'), title: col('document title'), text: col('document text') };
  for (const [k, v] of Object.entries(c)) if (v < 0) throw new Error(`column for ${k} not found in: ${head.join(', ')}`);
  const seen = new Set();
  const out = [];
  let noReceived = 0;
  for (const r of body) {
    const id = String(r[c.id] ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const answeredAt = isoOf(r[c.date]);
    const title = String(r[c.title] ?? '').replace(/\s+/g, ' ').trim();
    if (!answeredAt || !title) continue;
    let received = receivedFrom(r[c.text]);
    const ok = received && received <= answeredAt && daysBetween(received, answeredAt) <= 365;
    if (!ok) noReceived++;
    // kept as an earlier answer; left out of the measures (received before the replay starts)
    if (!ok) received = '1900-01-01';
    out.push({
      key: `C-${id}`,
      title,
      text: withText ? letterStart(r[c.text], 2000) : '',
      letter: letterStart(r[c.text]),
      received,
      open: false,
      status: 'Responded',
      release: { outcome: 'released', answeredAt },
    });
  }
  return { records: out, noReceived };
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error('usage: replay-camden.mjs <camden.csv> [--judged] [--text]');
  const withText = flags.includes('--text');
  const { records, noReceived } = camdenRecords(parseCsv(readFileSync(file, 'utf8')), { withText });
  const byKey = new Map(records.map((x) => [x.key, x]));
  const t0 = Date.now();
  const r = replay(records, { from: FROM });
  const base = baseline(records, FROM);
  const suggestions = r.pairs.filter((p) => p.best && ['same', 'partial'].includes(p.best.kind));
  const tag = withText ? 'camden-text' : 'camden';
  const { pairs, ...summary } = r;
  const sample = seededSample(suggestions, SAMPLE, SEED);
  writeFileSync(resolve(OUT, `${tag}-results.json`), JSON.stringify({ file: file.split('/').at(-1), records: records.length, noReceived, from: FROM, seconds: (Date.now() - t0) / 1000, ...summary, baseline: base, sample: sample.map((p) => ({ key: p.key, source: p.best.key, kind: p.best.kind, score: p.best.score })) }, null, 1));
  console.log(`${tag}: records ${records.length} (received date not usable: ${noReceived}), reported ${r.requests} from ${FROM}, matched ${r.matched} (${r.matchedShare}%), baseline ${base.matched} (${base.matchedShare}%)`);
  console.log(`round-robins ${r.roundRobins.groups} (${r.roundRobins.requests} requests), repeated subjects ${r.repeats.subjects}, asked after third ${r.repeats.afterThird}`);
  if (withText) return;

  // what the judge sees: titles, dates and the start of each letter; no score, no label
  const lines = ['n,new_request,received,new_letter,earlier_answer,earlier_answered,earlier_letter,useful'];
  sample.forEach((p, i) => lines.push([i + 1, p.title, p.received, byKey.get(p.key).letter, p.best.title, p.best.answeredOn, byKey.get(p.best.key).letter, ''].map(csvCell).join(',')));
  writeFileSync(resolve(OUT, 'camden-sample.csv'), lines.join('\n') + '\n');

  if (flags.includes('--judged')) {
    const judged = resolve(OUT, 'camden-judged.csv');
    if (!existsSync(judged)) throw new Error('no docs/proof/camden-judged.csv yet');
    const rows = parseCsv(readFileSync(judged, 'utf8'));
    const ui = rows[0].indexOf('useful');
    const marks = rows.slice(1).map((x) => String(x[ui] ?? '').trim().toLowerCase());
    const n = marks.filter((m) => m === 'yes' || m === 'no').length;
    const k = marks.filter((m) => m === 'yes').length;
    const [lo, hi] = wilson(k, n);
    const cov = r.matched / r.requests;
    const md = `# Camden replay, generated by scripts/proof/replay-camden.mjs

Data: London Borough of Camden, FOI responses from 2023. Contains public sector information licensed under the Open
Government Licence v3.0. Method and measures: [PREREGISTRATION-CAMDEN.md](PREREGISTRATION-CAMDEN.md).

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
`;
    writeFileSync(resolve(OUT, 'camden-table.md'), md);
    console.log(md);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

#!/usr/bin/env node
// Exploratory checks on the same real log, run after the pre-registered result (not part of it).
//
//   node scripts/proof/explore-csv.mjs path/to/barnet.csv
//
// 1. Asked again: of the subjects asked three or more times by a date, how many were asked again within a year.
// 2. Next date: whether a subject's rhythm predicts the date of its next ask (it doesn't, so the app doesn't try).
// 3. Waiting: how long the requests judged to have a useful earlier answer were open.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, guessColumns, recordsFromRows } from '../../src/engine/csv.js';
import { replay } from '../../src/engine/replay.js';
import { repeatMap } from '../../src/engine/map.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const file = process.argv[2];
if (!file) throw new Error('Give the path to the CSV.');
const rows = parseCsv(readFileSync(file, 'latin1'));
const { records } = recordsFromRows(rows, guessColumns(rows[0]));
const rep = replay(records, { examples: 0 });
const m = repeatMap(records, rep, { lanes: 100000 });
const byKey = new Map(records.map((r) => [r.key, r]));
const rrLead = new Map();
for (const g of rep.rrGroups) for (const x of g.members) rrLead.set(x.key, g.lead);
const day = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const pct = (a, b) => `${a} of ${b} (${Math.round((100 * a) / b)}%)`;

// A round-robin counts as one ask, on its first date.
const subjects = m.lanes.map((l) => {
  const seen = new Set();
  const asks = [];
  for (const k of [...l.keys].sort((a, b) => (byKey.get(a).received < byKey.get(b).received ? -1 : 1))) {
    const id = rrLead.get(k) ?? k;
    if (seen.has(id)) continue;
    seen.add(id);
    asks.push(day(byKey.get(k).received));
  }
  return asks;
});

console.log('Cutoff      | Asked 3+ times, asked again within a year | Regular rhythm: next ask within 30 days of the predicted date');
for (const cut of ['2023-09-01', '2024-09-01', '2025-03-01', '2025-09-01']) {
  const T = day(cut);
  let n = 0, again = 0, regular = 0, hit = 0;
  for (const asks of subjects) {
    const before = asks.filter((x) => x < T);
    const after = asks.filter((x) => x >= T);
    if (before.length < 3) continue;
    n++;
    if (after.some((x) => x < T + 365)) again++;
    const gaps = before.slice(1).map((x, i) => x - before[i]);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length);
    const med = median(gaps);
    if (med >= 20 && sd / mean < 0.6) {
      let next = before.at(-1) + med;
      while (next < T) next += med;
      regular++;
      if (after[0] != null && Math.abs(after[0] - next) <= 30) hit++;
    }
  }
  console.log(`${cut}  | ${pct(again, n).padEnd(41)} | ${pct(hit, regular)}`);
}

// Waiting, from the council's own "Days open" column (working days), for the pairs judged useful.
const col = (name) => rows[0].findIndex((h) => h.trim().toLowerCase() === name);
const [iTitle, iRecv, iOpen] = [col('case label'), col('date received'), col('days open')];
const iso = (s) => s.trim().split('/').reverse().join('-');
const open = new Map(rows.slice(1).map((r) => [`${r[iTitle]?.trim()}|${iso(r[iRecv] ?? '')}`, Number(r[iOpen])]));
const judged = parseCsv(readFileSync(resolve(ROOT, 'docs/proof/barnet-judged.csv'), 'utf8'));
const h = judged[0];
const waits = judged
  .slice(1)
  .filter((r) => r[h.indexOf('useful')] === 'yes')
  .map((r) => open.get(`${r[h.indexOf('new_request')].trim()}|${r[h.indexOf('received')]}`))
  .filter((x) => Number.isFinite(x));
const all = [...open.values()].filter((x) => Number.isFinite(x));
console.log(`Judged useful: ${waits.length} requests, open a median of ${median(waits)} working days.`);
console.log(`Every request: ${all.length}, open a median of ${median(all)} working days.`);

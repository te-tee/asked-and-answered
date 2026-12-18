// Backtest of "Likely soon" (src/engine/seasons.js) on two councils' real logs. The rule's numbers (a year is 365 days
// give or take 45, looking 56 days ahead) were fixed before this ran. On the first day of each month, using only
// requests received before that day, it lists the subjects it expects; a prediction came true if a request on the
// same subject arrived within 45 days of the expected date. For comparison, the same check on every other subject
// asked in last year's window (no ask the year before): how often do those come back on time?
//   node scripts/proof/seasons.mjs barnet.csv camden.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, findMatches } from '../../src/engine/matcher.js';
import { likelySoon, SEASON } from '../../src/engine/seasons.js';
import { parseCsv, barnetRecords, wilson } from './replay-csv.mjs';
import { camdenRecords } from './replay-camden.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof');
const KINDS = new Set(['same', 'partial', 'period']);
const DAY = 86_400_000;
const t = (iso) => Date.parse(`${iso}T00:00:00Z`);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function backtest(records, { from, to }) {
  const all = records.filter((r) => r.received);
  const fullIndex = buildIndex(all);
  let predicted = 0, cameTrue = 0, others = 0, othersTrue = 0, requests = 0, foreseen = 0;
  const examples = [];
  const counted = new Set(); // a subject is scored once, the first month it is picked (or passed over)
  for (let m = t(from); m < t(to); m = Date.UTC(new Date(m).getUTCFullYear(), new Date(m).getUTCMonth() + 1, 1)) {
    const today = iso(m);
    // only score months whose whole look-ahead window (plus tolerance) is inside the log
    if (t(today) + (SEASON.ahead + SEASON.tolerance) * DAY > t(to)) break;
    const index = buildIndex(all.filter((r) => r.received < today));
    const soon = likelySoon(index, { today, limit: 1000 });
    const later = (d) => d.received >= today;
    const asksOf = (title, key) =>
      findMatches(fullIndex, fullIndex.byKey.get(key) ?? { key: `__${key}`, title, text: '' }, { filter: later, limit: 60 }).filter((x) => KINDS.has(x.kind));
    const onTime = (expected, list) => list.some((x) => Math.abs(t(fullIndex.byKey.get(x.key).received) - t(expected)) <= SEASON.tolerance * DAY);
    const picked = new Set(soon.map((s) => s.key));
    for (const s of soon) {
      if (counted.has(s.key)) continue;
      counted.add(s.key);
      predicted += 1;
      const hit = onTime(s.expected, asksOf(s.title, s.key));
      if (hit) cameTrue += 1;
      if (examples.length < 12 && hit) examples.push({ month: today, title: s.title, expected: s.expected, asked: s.asked });
    }
    // the comparison: other subjects asked in the same window last year, never picked
    const end = t(today) + SEASON.ahead * DAY;
    const seen = new Set();
    for (const d of index.items) {
      const ann = t(d.received) + 365 * DAY;
      if (ann < t(today) - 14 * DAY || ann > end || picked.has(d.key) || seen.has(d.key) || counted.has(d.key)) continue;
      for (const x of findMatches(index, d, { limit: 40 })) seen.add(x.key);
      counted.add(d.key);
      others += 1;
      if (onTime(iso(ann), asksOf(d.title, d.key))) othersTrue += 1;
    }
    // requests arriving in the month that a prediction made at its start covered
    const month = all.filter((r) => r.received >= today && r.received < iso(Date.UTC(new Date(m).getUTCFullYear(), new Date(m).getUTCMonth() + 1, 1)));
    requests += month.length;
    for (const r of month) if (soon.some((s) => findMatches(fullIndex, fullIndex.byKey.get(r.key), { filter: (d) => d.key === s.key, limit: 1 }).some((x) => KINDS.has(x.kind)))) foreseen += 1;
  }
  const ci = (k, n) => wilson(k, n).map((x) => Math.round(x * 100));
  return { predicted, cameTrue, rate: cameTrue / predicted, ci: ci(cameTrue, predicted), others, othersTrue, othersRate: othersTrue / others, othersCi: ci(othersTrue, others), requests, foreseen, foreseenShare: foreseen / requests, examples };
}

function main() {
  const [barnetFile, camdenFile] = process.argv.slice(2);
  if (!camdenFile) throw new Error('usage: seasons.mjs <barnet.csv> <camden.csv>');
  const councils = [
    { tag: 'barnet', name: 'London Borough of Barnet', records: barnetRecords(parseCsv(readFileSync(barnetFile, 'utf8'))), from: '2023-01-01' },
    { tag: 'camden', name: 'London Borough of Camden', records: camdenRecords(parseCsv(readFileSync(camdenFile, 'utf8')), {}).records, from: '2025-01-01' },
  ];
  const results = { rule: SEASON, councils: {} };
  for (const c of councils) {
    const last = c.records.map((r) => r.received).filter(Boolean).sort().at(-1);
    const r = backtest(c.records, { from: c.from, to: last });
    results.councils[c.tag] = { name: c.name, from: c.from, to: last, ...r };
    const pct = (x) => `${(x * 100).toFixed(0)}%`;
    console.log(`${c.tag} ${c.from} to ${last}: ${r.predicted} predictions, ${r.cameTrue} came true (${pct(r.rate)}, ${r.ci.join('–')}%); other subjects ${r.othersTrue}/${r.others} (${pct(r.othersRate)}, ${r.othersCi.join('–')}%); requests foreseen ${r.foreseen}/${r.requests} (${pct(r.foreseenShare)})`);
  }
  writeFileSync(resolve(OUT, 'seasons-results.json'), `${JSON.stringify(results, null, 2)}\n`);
}
main();

// Barnet's own on-time rate, from its published log: a request is on time when "Date completed" is on or before
// "Date due" (the council's own due date). Requests still open, or with no dates, are left out and counted.
//   node scripts/proof/ontime.mjs barnet.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv, isoDate } from '../../src/engine/csv.js';

const file = process.argv[2];
if (!file) throw new Error('usage: node scripts/proof/ontime.mjs barnet.csv');
const [head, ...rows] = parseCsv(readFileSync(file, 'utf8'));
const col = (name) => head.findIndex((h) => h.trim().toLowerCase() === name);
const [K, R, D, C] = [col('case number'), col('date received'), col('date due'), col('date completed')];
const by = new Map();
let left = 0;
const seen = new Set(); // the log lists four cases twice: count each once, as the replay does
for (const r of rows) {
  if (seen.has(r[K])) continue;
  seen.add(r[K]);
  const received = isoDate(r[R], { monthFirst: false });
  const due = isoDate(r[D], { monthFirst: false });
  const done = isoDate(r[C], { monthFirst: false });
  if (!received || !due || !done) {
    left++;
    continue;
  }
  const y = received.slice(0, 4);
  const t = by.get(y) ?? { year: y, answered: 0, onTime: 0, lateDays: [] };
  t.answered++;
  if (done <= due) t.onTime++;
  by.set(y, t);
}
const years = [...by.values()].sort((a, b) => a.year.localeCompare(b.year)).map(({ year, answered, onTime }) => ({ year, answered, onTime, share: Math.round((1000 * onTime) / answered) / 10 }));
const all = years.reduce((a, y) => ({ answered: a.answered + y.answered, onTime: a.onTime + y.onTime }), { answered: 0, onTime: 0 });
const out = { source: 'London Borough of Barnet, FOI requests received 2021-26 (Open Government Licence v3.0)', rule: 'on time = Date completed on or before Date due', years, total: { ...all, share: Math.round((1000 * all.onTime) / all.answered) / 10 }, leftOut: left, cases: seen.size };
writeFileSync(new URL('../../docs/proof/ontime-results.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(years.map((y) => `${y.year}: ${y.onTime}/${y.answered} = ${y.share}%`).join('\n'));
console.log(`all: ${out.total.onTime}/${out.total.answered} = ${out.total.share}%; left out ${left}`);

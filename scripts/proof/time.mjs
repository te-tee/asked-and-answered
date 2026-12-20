// How long Barnet took, from its own log: the on-time rate each year (by the council's own "date due" column), and
// whether requests that matched an earlier answer were answered any faster than new ones. Post hoc: written after the
// pre-registered tests, to describe the workload, not to grade the matcher. Results: the "Repeats aren't faster" section of docs/proof/ONTIME.md.
//   node scripts/proof/time.mjs "FOI requests received 2021-26.csv"
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { workingDayTest } from '../../src/engine/holidays.js';
import { workingDaysAfter } from '../../src/engine/clock.js';
import { parseCsv, barnetRecords } from './replay-csv.mjs';

const rows = parseCsv(readFileSync(process.argv[2], 'utf8'));
const head = rows[0].map((h) => h.trim().toLowerCase());
const col = (n) => head.indexOf(n);
const iso = (d) => {
  const m = String(d ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};
const raw = new Map();
for (const r of rows.slice(1)) {
  const id = String(r[col('case number')] ?? '').trim();
  if (id && !raw.has(`B-${id}`)) raw.set(`B-${id}`, { due: iso(r[col('date due')]), done: iso(r[col('date completed')]) });
}
const records = barnetRecords(rows);
const rep = replay(records, { from: '2022-04-01', examples: 0 });
const isWorking = workingDayTest('uk-any');
const byKey = new Map(records.map((r) => [r.key, r]));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const MATCHED = (p) => p.best && ['same', 'partial'].includes(p.best.kind);
const PRECISION = 0.6; // share of the app's strong matches judged right (docs/proof/PRECISION.md)

const groups = { matched: { n: 0, late: 0, wd: [] }, new: { n: 0, late: 0, wd: [] } };
const years = {};
for (const p of rep.pairs) {
  const x = raw.get(p.key);
  if (!x?.done || !x.due) continue;
  const g = groups[MATCHED(p) ? 'matched' : 'new'];
  const late = x.done > x.due;
  g.n++; if (late) g.late++; g.wd.push(workingDaysAfter(byKey.get(p.key).received, x.done, isWorking));
  const y = (years[x.done.slice(0, 4)] ??= { n: 0, late: 0, lateMatched: 0 });
  y.n++; if (late) { y.late++; if (MATCHED(p)) y.lateMatched++; }
}
const pct = (a, b) => Math.round((1000 * a) / b) / 10;
const out = {
  from: '2022-04-01',
  groups: Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, { answered: g.n, late: g.late, latePct: pct(g.late, g.n), medianWorkingDays: median(g.wd) }])),
  years: Object.fromEntries(Object.entries(years).sort().map(([y, s]) => [y, {
    answered: s.n,
    onTimePct: pct(s.n - s.late, s.n),
    // at most: if every late request the app matched had gone out on time, scaled by how often its matches are right
    atMostIfReusedPct: pct(s.n - (s.late - PRECISION * s.lateMatched), s.n),
  }])),
};
writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof/time-results.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 2));

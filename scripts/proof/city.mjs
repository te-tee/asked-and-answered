// Barnet's real FOI log as the data for the 3D "Repeat City": one tower per subject asked more than once, its height
// the number of requests and its lit part the requests the app matched to an earlier answer. The same replay and the
// same subject grouping as the repeat map (src/engine/replay.js, src/engine/map.js), from 2022-04-01 as in RESULTS.md.
// Titles and dates only. Titles pass through the privacy patterns first, so an email, phone number or address in a
// title is replaced. Contains public sector information licensed under the Open Government Licence v3.0.
//   node scripts/proof/city.mjs path/to/FOI-requests-received-2021-26.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, barnetRecords } from './replay-csv.mjs';
import { replay } from '../../src/engine/replay.js';
import { repeatMap } from '../../src/engine/map.js';
import { findPersonal, redact } from '../../src/engine/privacy.js';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../ui/src/data/barnet-city.json');
const FROM = '2022-04-01';
const KIND = { same: 's', partial: 'p', first: 'f', open: 'o', new: 'n' };

const clean = (title) => {
  const hits = findPersonal(title).filter((f) => f.kind !== 'name');
  return hits.length ? redact(title, hits) : title;
};

const file = process.argv[2];
if (!file) throw new Error('usage: city.mjs <barnet.csv>');
const records = barnetRecords(parseCsv(readFileSync(file, 'utf8')));
const rep = replay(records, { from: FROM, examples: 0 });
const m = repeatMap(records, rep, { subjectLimit: 100000 });
const dot = new Map(m.dots.map((d) => [d.key, d]));
let cleaned = 0;
const subjects = m.subjects.map((s) => ({
  t: clean(s.title),
  n: s.requests,
  a: s.answered,
  r: s.keys.map((k) => {
    const d = dot.get(k);
    const t = clean(d.title);
    if (t !== d.title) cleaned += 1;
    return [d.received, t, KIND[d.kind] ?? 'n'];
  }),
}));
// requests in no tower (asked once): their dates and kinds for the time-lapse counter, their titles for "Try to stump
// Barnet", which searches the whole log
const inTowers = new Set(m.subjects.flatMap((x) => x.keys));
const others = m.dots.filter((d) => !inTowers.has(d.key)).map((d) => {
  const t = clean(d.title);
  if (t !== d.title) cleaned += 1;
  return [d.received, t, KIND[d.kind] ?? 'n'];
});
// how often a suggestion was right on the fresh judged sample (docs/proof/PRECISION.md, the broad-title addendum)
const broad = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/proof/broad-results.json'), 'utf8'));
const out = {
  council: 'London Borough of Barnet',
  attribution: 'Contains public sector information licensed under the Open Government Licence v3.0. London Borough of Barnet, FOI requests received 2021-26.',
  from: FROM,
  to: m.to,
  logRequests: records.length,
  requests: m.headline.requests,
  matched: m.headline.matched,
  // the judged estimate from the pre-registered test (docs/proof/RESULTS.md); an AI model judged the sample
  checked: { share: 36, low: 29, high: 42 },
  // the share of suggestions an AI-judged fresh sample found right; the city shows it as an even estimate per tower
  precision: { share: broad.barnet.fresh.precision, low: broad.barnet.fresh.low, high: broad.barnet.fresh.high },
  once: m.headline.requests - subjects.reduce((a, s) => a + s.n, 0),
  subjects,
  others,
};
writeFileSync(OUT, JSON.stringify(out));
console.log(`${subjects.length} subjects, ${out.requests} requests (${out.once} asked once), ${out.matched} matched; ${cleaned} titles cleaned`);

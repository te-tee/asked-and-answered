// Draws the blind set: 100 of the 300 judged pairs, for a person to judge without seeing the matcher's score or the
// earlier judgement. Seeded, so anyone can draw the same set. Writes docs/proof/blind-pairs.json (what the judge sees:
// titles and dates only, as the earlier judge saw them) and docs/proof/blind-key.json (where each pair came from).
//   node scripts/proof/blind.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from '../../src/engine/csv.js';

const SEED = 20261220;
const PER = { barnet: 34, camden: 33, precision: 33 };
const dir = new URL('../../docs/proof/', import.meta.url);

// mulberry32: small, seeded, the same everywhere
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(SEED);
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const read = (name) => {
  const [head, ...rows] = parseCsv(readFileSync(new URL(`${name}-judged.csv`, dir), 'utf8'));
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};

const picked = [];
for (const [file, n] of Object.entries(PER)) {
  const rows = read(file);
  for (const r of shuffle(rows).slice(0, n)) {
    picked.push({
      council: file === 'precision' ? r.council : file,
      new_request: r.new_request,
      received: r.received,
      earlier_answer: r.earlier_answer,
      earlier_answered: r.earlier_answered,
      from: { file: `${file}-judged.csv`, n: Number(r.n) },
    });
  }
}
// one order for the judge, so the sources are mixed and nothing hints which is which
const order = shuffle(picked).map((p, i) => ({ ...p, id: `P${String(i + 1).padStart(3, '0')}` }));
const pairs = order.map(({ id, council, new_request, received, earlier_answer, earlier_answered }) => ({ id, council, new_request, received, earlier_answer, earlier_answered }));
const key = Object.fromEntries(order.map((p) => [p.id, p.from]));
writeFileSync(new URL('blind-pairs.json', dir), `${JSON.stringify({ seed: SEED, drawn: Object.entries(PER).map(([f, n]) => `${n} from ${f}-judged.csv`).join(', '), pairs }, null, 1)}\n`);
writeFileSync(new URL('blind-key.json', dir), `${JSON.stringify(key, null, 1)}\n`);
console.log(`${pairs.length} pairs, ${pairs.filter((p) => p.council === 'barnet').length} Barnet and ${pairs.filter((p) => p.council === 'camden').length} Camden`);

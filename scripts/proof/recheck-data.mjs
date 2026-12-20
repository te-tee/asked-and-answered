// The judged pairs, for the app to re-check with its own AI check (Settings > Check the proof with Claude).
// Titles and dates only, as the judge saw them, with the judge's label and the blind-set id where the pair is in it.
//   node scripts/proof/recheck-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from '../../src/engine/csv.js';

const dir = new URL('../../docs/proof/', import.meta.url);
const read = (name) => {
  const [head, ...rows] = parseCsv(readFileSync(new URL(`${name}-judged.csv`, dir), 'utf8'));
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};
const key = JSON.parse(readFileSync(new URL('blind-key.json', dir), 'utf8'));
const blindOf = new Map(Object.entries(key).map(([id, f]) => [`${f.file}#${f.n}`, id]));
const out = [];
for (const file of ['barnet', 'camden', 'precision']) {
  for (const r of read(file)) {
    out.push({
      id: `${file[0].toUpperCase()}${String(r.n).padStart(3, '0')}`,
      council: file === 'precision' ? r.council : file,
      newTitle: r.new_request,
      received: r.received,
      earlierTitle: r.earlier_answer,
      answered: r.earlier_answered,
      judged: r.useful === 'yes',
      blind: blindOf.get(`${file}-judged.csv#${r.n}`) ?? null,
    });
  }
}
// a plain module, so every bundler reads it the same way
writeFileSync(new URL('../../src/proof/recheck-pairs.js', import.meta.url), `// Made by scripts/proof/recheck-data.mjs from docs/proof/*-judged.csv. Titles from Barnet's and Camden's logs (Open Government Licence v3.0).\nexport default ${JSON.stringify(out)};\n`);
console.log(`${out.length} pairs, ${out.filter((p) => p.blind).length} in the blind set`);

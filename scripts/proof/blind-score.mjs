// Scores the blind set: a person's verdicts on the 100 pairs against the earlier AI judgements, and, if given, the
// app's own AI check from Settings > Check the proof with Claude.
//   node scripts/proof/blind-score.mjs verdicts.csv [recheck.json]
// verdicts.csv is what the judging page copies: id,verdict with verdict useful | not useful | can't tell.
import { readFileSync, writeFileSync } from 'node:fs';
import { wilson } from './replay-csv.mjs';
import PAIRS from '../../src/proof/recheck-pairs.js';
const KEY = JSON.parse(readFileSync(new URL('../../docs/proof/blind-key.json', import.meta.url), 'utf8'));

const [csvFile, recheckFile] = process.argv.slice(2);
if (!csvFile) throw new Error('usage: node scripts/proof/blind-score.mjs verdicts.csv [recheck.json]');
const human = new Map(
  readFileSync(csvFile, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^P\d{3}\s*,/.test(l))
    .map((l) => {
      const i = l.indexOf(',');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().toLowerCase()];
    }),
);
const claude = recheckFile ? new Map(JSON.parse(readFileSync(recheckFile, 'utf8')).rows.map((r) => [r.id, r.claude])) : null;
const blind = PAIRS.filter((p) => p.blind);
const rows = blind.map((p) => ({ ...p, human: human.get(p.blind) ?? null, claude: claude?.get(p.id) ?? null }));
const judged = rows.filter((r) => r.human === 'useful' || r.human === 'not useful');
const yes = (r) => r.human === 'useful';
const share = (a, b) => ({ n: a, of: b, pct: b ? Math.round((100 * a) / b) : null, ci: b ? wilson(a, b).map((x) => Math.round(100 * x)) : null });

// matcher: every pair was a match it suggested
const matcher = share(judged.filter(yes).length, judged.length);
// agreement with the earlier AI judge, and Cohen's kappa
const agree = judged.filter((r) => yes(r) === r.judged).length;
const po = agree / judged.length;
const pYesH = judged.filter(yes).length / judged.length;
const pYesA = judged.filter((r) => r.judged).length / judged.length;
const pe = pYesH * pYesA + (1 - pYesH) * (1 - pYesA);
const kappa = Math.round(((po - pe) / (1 - pe)) * 100) / 100;
const byCouncil = Object.fromEntries(['barnet', 'camden'].map((c) => {
  const l = judged.filter((r) => r.council === c);
  return [c, share(l.filter(yes).length, l.length)];
}));
// the earlier AI judge on the same pairs, each sample on its own, and which way they disagree
const aiJudge = share(judged.filter((r) => r.judged).length, judged.length);
const SAMPLE = { 'barnet-judged.csv': 'barnetPreregistered', 'camden-judged.csv': 'camdenPreregistered', 'precision-judged.csv': 'freshPrecision' };
const bySample = Object.fromEntries(Object.entries(SAMPLE).map(([file, name]) => {
  const l = judged.filter((r) => KEY[r.blind].file === file);
  return [name, { person: share(l.filter(yes).length, l.length), aiJudge: share(l.filter((r) => r.judged).length, l.length) }];
}));
const disagree = {
  personUsefulAiNot: judged.filter((r) => yes(r) && !r.judged).map((r) => r.blind).sort(),
  personNotAiUseful: judged.filter((r) => !yes(r) && r.judged).map((r) => r.blind).sort(),
};
let both = null;
if (claude) {
  const l = judged.filter((r) => r.claude === 'same' || r.claude === 'partial');
  both = share(l.filter(yes).length, l.length);
}
const out = {
  judgedBy: 'a person entering the app, not an outside judge; blind to the score, the source and the earlier verdicts; from titles and dates only',
  verdicts: human.size,
  cantTell: rows.filter((r) => r.human === "can't tell").length,
  matcher,
  byCouncil,
  aiJudge,
  bySample,
  agreeWithAiJudge: share(agree, judged.length),
  disagree,
  kappa,
  matcherAndClaude: both,
};
writeFileSync(new URL('../../docs/proof/blind-results.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out, null, 1));

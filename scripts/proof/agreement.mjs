// Every reading of the published pairs side by side: the AI judge (the published labels), Claude in the app
// (Settings > Check the proof with Claude) and the two people who judged the blind set.
//   node scripts/proof/agreement.mjs
// Reads docs/proof/claude-check.json, blind-verdicts.csv and blind-verdicts-second.csv; writes agreement-results.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { wilson } from './replay-csv.mjs';
import PAIRS from '../../src/proof/recheck-pairs.js';

const file = (p) => new URL(`../../docs/proof/${p}`, import.meta.url);
const verdicts = (p) => new Map(readFileSync(file(p), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => /^P\d{3}\s*,/.test(l)).map((l) => {
  const i = l.indexOf(',');
  return [l.slice(0, i).trim(), l.slice(i + 1).trim().toLowerCase()];
}));
const claude = new Map(JSON.parse(readFileSync(file('claude-check.json'), 'utf8')).rows.map((r) => [r.id, r.claude]));
const first = verdicts('blind-verdicts.csv');
const second = verdicts('blind-verdicts-second.csv');

const share = (a, b) => ({ n: a, of: b, pct: b ? Math.round((100 * a) / b) : null, ci: b ? wilson(a, b).map((x) => Math.round(100 * x)) : null });
const claudeUseful = (v) => v === 'same' || v === 'partial';
const count = (list, f) => list.filter(f).length;

// Claude on all 300
const checked = PAIRS.filter((p) => claude.has(p.id));
const missing = PAIRS.filter((p) => !claude.has(p.id)).map((p) => p.id);
const verdictCounts = Object.fromEntries(['same', 'partial', 'different', 'unclear'].map((v) => [v, count(checked, (p) => claude.get(p.id) === v)]));
const judged = checked.filter((p) => claude.get(p.id) !== 'unclear');
const unclear = checked.filter((p) => claude.get(p.id) === 'unclear');
const yes = judged.filter((p) => claudeUseful(claude.get(p.id)));
const claudeAll = {
  checked: checked.length,
  missing,
  verdicts: verdictCounts,
  unclear: share(unclear.length, checked.length),
  unclearAiJudgeUseful: share(count(unclear, (p) => p.judged), unclear.length),
  agreeWithAiJudge: share(count(judged, (p) => claudeUseful(claude.get(p.id)) === p.judged), judged.length),
  claudeSaysUseful: share(yes.length, judged.length),
  aiJudgeUsefulWhenClaudeSaysUseful: share(count(yes, (p) => p.judged), yes.length),
  aiJudgeUsefulOnClaudeJudged: share(count(judged, (p) => p.judged), judged.length),
  claudeDifferentWhereAiJudgeUseful: count(judged, (p) => p.judged && !claudeUseful(claude.get(p.id))),
  claudeUsefulWhereAiJudgeNot: count(judged, (p) => !p.judged && claudeUseful(claude.get(p.id))),
};

// the blind 100: each person, and Claude against each person
const blind = PAIRS.filter((p) => p.blind);
const person = (m) => {
  const v = (p) => m.get(p.blind);
  const j = blind.filter((p) => v(p) === 'useful' || v(p) === 'not useful');
  const withClaude = j.filter((p) => claude.has(p.id) && claude.get(p.id) !== 'unclear');
  const cy = withClaude.filter((p) => claudeUseful(claude.get(p.id)));
  return {
    useful: count(blind, (p) => v(p) === 'useful'),
    notUseful: count(blind, (p) => v(p) === 'not useful'),
    cantTell: count(blind, (p) => v(p) === "can't tell"),
    precision: share(count(j, (p) => v(p) === 'useful'), j.length),
    agreeWithAiJudge: share(count(j, (p) => (v(p) === 'useful') === p.judged), j.length),
    usefulWhereAiJudgeNot: count(j, (p) => v(p) === 'useful' && !p.judged),
    notUsefulWhereAiJudgeUseful: count(j, (p) => v(p) === 'not useful' && p.judged),
    agreeWithClaude: share(count(withClaude, (p) => (v(p) === 'useful') === claudeUseful(claude.get(p.id))), withClaude.length),
    usefulWhenClaudeSaysUseful: share(count(cy, (p) => v(p) === 'useful'), cy.length),
  };
};
const bothJudged = blind.filter((p) => [first, second].every((m) => ['useful', 'not useful'].includes(m.get(p.blind))));
const out = {
  claude: claudeAll,
  firstPerson: { who: 'the entrant', ...person(first) },
  secondPerson: { who: "the entrant's friend, a data analytics master's student, not an FOI officer", ...person(second) },
  people: {
    sameVerdict: count(blind, (p) => first.get(p.blind) === second.get(p.blind)),
    bothGaveVerdict: share(count(bothJudged, (p) => first.get(p.blind) === second.get(p.blind)), bothJudged.length),
    differences: blind.filter((p) => first.get(p.blind) !== second.get(p.blind)).map((p) => `${p.blind}: ${first.get(p.blind)} / ${second.get(p.blind)}`),
  },
};
writeFileSync(file('agreement-results.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out, null, 1));

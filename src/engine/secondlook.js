import { prepare, findMatches } from './matcher.js';

// The second look. The matcher compares words, so "how much rubbish was dumped illegally" can miss an answer titled
// "Fly-tipping incidents". When it finds no earlier answer, the everyday words people use are swapped for the ones
// councils file under and the same matcher looks once more, by the same rules. It runs only after a miss and the match
// says which words were swapped, so the matcher itself, and the published proof measured with it, stay as they were.

// g: gap inside one sentence, short and bounded
const g = '[^.?!\\n]{0,30}?';
const RUBBISH = '(?:rubbish|waste|litter|mattress(?:es)?|sofas?|fridges?|furniture)';
const HOMES = '(?:homes?|houses|flats|properties)';
const EVERYDAY = [
  ['fly-tipping', `${RUBBISH}\\b${g}\\bdump(?:ed|ing)\\b(?: illegally)?|(?:illegally )?dump(?:ed|ing)\\b${g}\\b${RUBBISH}`],
  ['potholes', '(?:holes?|craters?) in (?:the |our |a )?(?:roads?|streets?|carriageways?)'],
  ['public health funerals', `(?:died|dies|dying|deaths?)\\b${g}\\b(?:without|no)(?: any| a)? (?:family|relatives|next of kin)|pauper'?s'? funerals?`],
  ['consultants', '(?:outside|external|private) (?:advis[eo]rs?|experts?)'],
  ['parking fines', `(?:drivers?|motorists?)\\b${g}\\b(?:tickets?|ticketed)|fin(?:ed|es) for parking|tickets? for parking`],
  ['empty homes', `${HOMES}\\b${g}\\b(?:standing|sitting|stood|left|been|lying) empty|nobody (?:living|lives) in`],
  ['agency staff', 'temps|temp(?:orary)? (?:workers?|cover)|staff from agencies'],
  ['cyber attacks', 'hack(?:ed|ers?|ing|s)'],
  ['temporary accommodation', `(?:famil(?:y|ies)|households?|homeless people)\\b${g}\\b(?:hotels?|hostels?|b ?and ?bs?)`],
  ['rough sleeping', '(?:sleeping|living) on the streets?'],
  ['settlement agreements', "hush money|gagging (?:orders?|clauses?)|pay-?offs?"],
  ['ChatGPT', 'chat ?bots?'],
].map(([official, re]) => ({ official, re: new RegExp(`\\b(?:${re})\\b`, 'gi') }));

/** A ticket for speeding, or a chatbot on the website, isn't what the table means by the word. */
const NOT = { 'parking fines': /\b(?:speed\w*|train|rail|bus)\b/i };

/** The text with everyday words swapped for official ones, and the swaps: { text, swaps: [{ said, official }] }. */
export function inOfficialWords(text) {
  let out = String(text ?? '');
  const swaps = [];
  for (const { official, re } of EVERYDAY) {
    if (NOT[official]?.test(out)) continue;
    out = out.replace(re, (said) => {
      if (!swaps.some((s) => s.official === official)) swaps.push({ said, official });
      return official;
    });
  }
  return { text: out, swaps };
}

export const reusableKind = (m) => m.kind === 'same' || m.kind === 'partial';

/**
 * findMatches, and a second look when it finds nothing to reuse. A match only the second look found carries
 * `secondLook: [{ said, official }]`. What the first look found stays, after it.
 */
export function findWithSecondLook(index, query, opts = {}) {
  const { limit = 5 } = opts;
  const first = findMatches(index, query, opts);
  if (first.some(reusableKind)) return first;
  const t = inOfficialWords(query.title);
  const b = inOfficialWords(query.text);
  const swaps = [...t.swaps, ...b.swaps.filter((x) => !t.swaps.some((y) => y.official === x.official))];
  if (!swaps.length) return first;
  const again = findMatches(index, prepare({ key: query.key, title: t.text, text: b.text }), opts)
    .filter((m) => reusableKind(m) || m.kind === 'period')
    .map((m) => ({ ...m, secondLook: swaps }));
  const found = new Set(again.map((m) => m.key));
  return [...again, ...first.filter((m) => !found.has(m.key))].slice(0, limit);
}

/** "Found by a second look: "rubbish was dumped illegally" read as fly-tipping." */
export function secondLookNote(swaps) {
  if (!swaps?.length) return null;
  return `Found by a second look: ${swaps.map((s) => `"${s.said}" read as ${s.official}`).join(', ')}.`;
}

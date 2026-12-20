import { addDays } from './dates.js';

// A request asked in parts. The AI check lists what a request asks for and ticks what an earlier answer covers; the
// parts it leaves unticked are new. The letter answers the old parts from the earlier answer and leaves a gap for each
// new one, and the new parts can go to the right team as Jira sub-tasks with a date worked back from the legal one.

export const GAP = '[add the new information here before sending]';
export const PART_LABEL = 'asked-answered-part';
export const MAX_PARTS = 8;
const BUFFER_DAYS = 5; // working days the records team keeps between a team's answer and the legal deadline

/** The parts an earlier answer leaves out, from the AI check. None when the check says it's a different question. */
export function newPartsOf(check) {
  if (!check?.available || !Array.isArray(check.asks) || check.verdict === 'different') return [];
  const covered = check.asks.filter((a) => a.covered).length;
  if (!covered) return [];
  return check.asks.filter((a) => !a.covered).map((a) => String(a.text).trim()).filter(Boolean).slice(0, MAX_PARTS);
}

/** "3 of 5 parts answered before · 2 new", or null for a request asked in one part. */
export function partsLine(check) {
  if (!check?.available || !Array.isArray(check.asks) || check.asks.length < 2 || check.verdict === 'different') return null;
  const n = check.asks.length;
  const covered = check.asks.filter((a) => a.covered).length;
  if (covered === n) return `All ${n} parts answered before`;
  if (!covered) return null;
  return `${covered} of ${n} parts answered before · ${n - covered} new`;
}

/** The letter with a gap for each new part, just before the closing review-rights paragraph. */
export function withNewParts(draft, parts, reviewRights) {
  if (!parts.length) return draft;
  // the AI's parts are finer than the matcher's missing years, so they replace that gap rather than repeat it
  const base = draft.body.replace(/\n\nFor [^\n]+: \[add the new information here before sending\]\./, '');
  const block = ['Your request also asks for information we have not released before:', ...parts.map((p) => `• ${p}: ${GAP}`)].join('\n');
  const at = reviewRights ? base.lastIndexOf(reviewRights) : -1;
  const body = at > 0 ? `${base.slice(0, at)}${block}\n\n${base.slice(at)}` : `${base}\n\n${block}`;
  const release = draft.release.outcome === 'already-published' ? { ...draft.release, outcome: 'part-released' } : draft.release;
  return { ...draft, body, release, needsEdit: true, newParts: parts };
}

const STOP = new Set(
  'the a an of and or to in on for by from with any all each how many much what which whether did does do is are was were be been this that these those please provide tell me send copy list number council your you its their per year years has have had team department dept unit service services'.split(' '),
);
const stem = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const wordsOf = (s) => new Set((String(s ?? '').toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));

/**
 * The team (a Jira component) a part goes to: the one whose name and description share the most words with it.
 * null when none shares a word, so the sub-task waits unassigned rather than going to the wrong team.
 */
export function routePart(text, components = []) {
  const want = wordsOf(text);
  let best = null;
  for (const c of components) {
    const have = wordsOf(`${c.name} ${c.description ?? ''}`);
    let n = 0;
    for (const w of want) if (have.has(w)) n++;
    if (n > 0 && (!best || n > best.n)) best = { n, component: c };
  }
  return best ? { id: String(best.component.id), name: best.component.name } : null;
}

/**
 * The date a team should answer by: five working days before the legal deadline, so the records team has time to put
 * the letter together. Never earlier than the next working day and never after the legal deadline. With the clock
 * paused (no legal date) it is ten working days from today.
 */
export function internalDue({ legalDue, today, isWorking, buffer = BUFFER_DAYS }) {
  const next = (d) => {
    let x = addDays(d, 1);
    while (!isWorking(x)) x = addDays(x, 1);
    return x;
  };
  const tomorrow = next(today);
  if (!legalDue) {
    let d = today;
    for (let i = 0; i < 10; i++) d = next(d);
    return d;
  }
  if (legalDue <= tomorrow) return legalDue < today ? today : legalDue;
  let d = legalDue;
  for (let left = buffer; left > 0 && d > tomorrow; ) {
    d = addDays(d, -1);
    if (isWorking(d)) left--;
  }
  return d < tomorrow ? tomorrow : d;
}

// Splitting what someone types on the portal into the questions in it, without AI: on line breaks, numbered items,
// sentence ends, semicolons and "and also". A piece too short to name a subject of its own ("how many were paid")
// stays with the one before it, so only questions about different things are shown apart.
const LEAD = /^(?:(?:and|also|plus)[,\s]+)*(?:(?:could|can|would) you (?:please )?(?:tell me|send|provide|give)(?: me)?|please (?:provide|send|tell me|give me)|i would like(?: to know)?|i'd like(?: to know)?)\s*/i;
const SUBJECT_WORDS = 3;

export function splitAsks(text, { max = 6 } = {}) {
  const raw = String(text ?? '')
    .split(/\n+|(?<=[?.;!])\s+|\s+(?=\(?\d{1,2}[.)]\s)|,?\s+and also\s+|;\s*/i)
    .map((s) => s.replace(/^\(?\d{1,2}[.)]\s*/, '').replace(LEAD, '').replace(/^(?:(?:and|also|plus)[,\s]+)+/i, '').replace(/[?.;!,\s]+$/, '').trim())
    .filter((s) => s.length >= 3);
  const out = [];
  for (const s of raw) {
    if (out.length && wordsOf(s).size < SUBJECT_WORDS) out[out.length - 1] = `${out.at(-1)}, ${s}`;
    else out.push(s);
  }
  return out.slice(0, max);
}

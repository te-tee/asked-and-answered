import { OUTCOMES } from './request.js';

// What happened to one request, oldest first, from its own record: when it arrived, what the app matched, every clock
// step, every draft, the answer and its exemptions, the privacy check and publishing. Each line says who did it (an
// account id, or 'app' for the arrival trigger) so the team can show, for an internal review or the regulator, how a
// request was handled. Built from data the app already keeps; nothing extra is stored.

const EVENT = {
  'clarification-requested': 'Asked for clarification: clock stopped',
  'clarification-received': 'Clarification received: clock restarted',
  'fee-notice': 'Fees notice sent: clock stopped',
  'fee-paid': 'Fee paid: clock restarted',
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function answerLine(l, release) {
  const outcome = OUTCOMES[l.outcome ?? release?.outcome] ?? 'Answered';
  const verb = l.what === 'recorded' ? 'Answer recorded' : 'Reply sent';
  const parts = [`${verb}: ${outcome.charAt(0).toLowerCase()}${outcome.slice(1)}`];
  if (release?.exemptions?.length) parts.push(release.exemptions.join(', '));
  let s = parts.join(', ');
  if (l.source && !l.roundRobin) s += `, from ${l.source}`;
  if (l.roundRobin) s += `, the same answer as ${l.source}`;
  if (l.group) s += `, and to the other ${plural(l.group, 'request')}`;
  return s;
}

const fileLine = (files) => `File check: ${files.map((f) => f.name).join(', ')} sent, nothing hidden found`;

function privacyLine(p) {
  if (p && !(p.found > 0) && p.ai === false) return 'Privacy check: no emails or phone numbers found; names not checked (AI off)';
  if (!p || !(p.found > 0)) return 'Privacy check: nothing personal found';
  if (p.removed >= p.found) return `Privacy check: ${plural(p.found, 'personal detail')} removed`;
  return `Privacy check: ${p.found} found, ${p.removed} removed, ${p.found - p.removed} kept on purpose`;
}

/** @returns [{ at, what, by, tone? }] oldest first. `at` is a YYYY-MM-DD date or an ISO time. */
export function historyOf(doc) {
  if (!doc) return [];
  const out = [];
  // rank keeps one day's steps in the order they must have happened: an answer before its page, a check before its send
  const add = (rank, at, what, by = null, tone) => at && out.push({ at: String(at), what, by, rank, ...(tone ? { tone } : {}) });
  add(0, doc.received, 'Received');
  if (doc.arrival) {
    const a = doc.arrival;
    const what = a.matched
      ? `${a.kind === 'partial' ? 'Partly answered before' : 'Answered before'}: matched to ${a.matched} on arrival`
      : a.roundRobin > 1
        ? `On arrival: one of ${a.roundRobin} near-identical requests`
        : 'On arrival: nothing answered before, due date set';
    add(1, a.at, what, 'app');
  }
  for (const e of doc.events ?? []) {
    if (e.type === 'answered') continue; // the answer has its own line
    add(2, e.at, e.type === 'extension' ? `Time extended (${e.kind})` : EVENT[e.type] ?? e.type, e.by ?? null);
  }
  if (doc.termsAt) add(2, doc.termsAt, 'Law or received date corrected', doc.termsBy ?? null);
  const log = doc.log ?? [];
  for (const l of log) {
    if (l.what === 'match-checked') add(3, l.at, l.same ? `Confirmed ${l.source} answers the same question` : `Marked ${l.source} not the same question`, l.by);
    else if (l.what === 'parts-asked') add(3, l.at, `${l.whole ? 'Sent' : plural(l.count ?? 1, 'new part') + ' sent'} to ${l.teams?.length ? l.teams.join(' and ') : 'the teams'}`, l.by);
    else if (l.what === 'draft-note') add(3, l.at, `Draft saved as an internal note${l.source ? `, from ${l.source}` : ''}`, l.by);
    else if (l.what === 'answered' || l.what === 'recorded') {
      if (l.privacy) add(4, l.at, privacyLine(l.privacy), l.by, l.privacy.found > l.privacy.removed ? 'warn' : l.privacy.ai === false && !(l.privacy.found > 0) ? undefined : 'ok');
      if (l.files?.length) add(4, l.at, fileLine(l.files), l.by, 'ok');
      add(5, l.at, answerLine(l, doc.release), l.by, 'ok');
    } else if (l.what === 'published') add(6, l.at, 'Published to the disclosure log', l.by, 'ok');
  }
  // Records from before the log existed (and the demo's history) still show their answer and page.
  if (doc.release && !log.some((l) => l.what === 'answered' || l.what === 'recorded')) add(5, doc.release.answeredAt, answerLine({ what: 'recorded', outcome: doc.release.outcome, source: doc.answeredFrom?.key }, doc.release), doc.answeredFrom?.by ?? null, 'ok');
  if (doc.published?.url && !log.some((l) => l.what === 'published')) add(6, doc.published.at, 'Published to the disclosure log', doc.published.by ?? null, 'ok');
  return out
    .map((x, i) => ({ x, i }))
    .sort((a, b) => a.x.at.slice(0, 10).localeCompare(b.x.at.slice(0, 10)) || a.x.rank - b.x.rank || a.i - b.i)
    .map(({ x: { rank, ...line } }) => line);
}

/** The account ids a history names, for looking up display names. */
export const peopleIn = (lines) => [...new Set(lines.map((l) => l.by).filter((b) => b && b !== 'app'))];

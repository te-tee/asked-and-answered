// Consistency with earlier answers to the same question.
//
// Information released under freedom of information law is released to anyone who asks (ICO: "disclosure to the
// world"). So when the same information was released before, refusing it now is hard to defend, above all on cost:
// the earlier answer shows it could be found. The other way round, if part of an earlier answer was withheld as
// personal data, releasing it in full now needs a second look. This only checks and explains; the officer decides.

import { formatDate } from './dates.js';
import { buildIndex, findMatches } from './matcher.js';

// Exemptions by what they mean, matched on the citation the "Record the answer" checklist stores ("FOIA s.12 Cost …").
const COST = [/^FOIA s\.12\b/, /^FOISA s\.12\b/, /^EIR reg 12\(4\)\(b\)/];
const PERSONAL = [/^FOIA s\.40/, /^FOISA s\.38/, /^EIR reg 13\b/, /^5 U\.S\.C\. 552\(b\)\(6\)/, /^5 U\.S\.C\. 552\(b\)\(7\)\(C\)/, /^IFG §5\b/];
const has = (list, res) => (list ?? []).some((x) => res.some((re) => re.test(String(x))));
const GAVE = new Set(['released', 'part-released', 'already-published', 'answered']);
const SAME = new Set(['same', 'partial']);

/**
 * How a planned answer sits against the earlier answers to the same question.
 * @param planned  { outcome, exemptions }  what the officer is about to record or send
 * @param matches  earlier requests as findMatches/askedBefore return them: { key, kind, period, release }
 * @returns null when nothing earlier answers the same question or the plan agrees with it, else
 *          { tone: 'danger'|'warn', title, text, key, answeredAt, cite }
 */
export function consistencyOf(planned, matches = []) {
  if (!planned?.outcome) return null;
  const same = matches.filter((m) => m?.release && SAME.has(m.kind));
  if (!same.length) return null;
  const refusing = planned.outcome === 'refused' || planned.outcome === 'not-held';
  const cost = has(planned.exemptions, COST);

  if (refusing || cost) {
    const gave = same.find((m) => GAVE.has(m.release.outcome));
    if (gave) {
      const when = formatDate(gave.release.answeredAt);
      const base = { key: gave.key, answeredAt: gave.release.answeredAt };
      // Only the same question about the same years counts as a contradiction. On Camden's real log, cost refusals
      // matched by subject alone almost always asked for something new (a finer breakdown, other years): see
      // docs/proof/CONSISTENCY-CAMDEN.md. Those get a check, not a verdict.
      const strong = gave.kind === 'same' && gave.period === 'same';
      const what = gave.release.outcome === 'part-released' ? 'released most of this' : 'released this';
      if (!strong) {
        return {
          ...base, tone: 'warn',
          title: `${gave.key} released information on this on ${when}`,
          text: `Check what this request asks that ${gave.key} didn't. If it is the same information, ${cost ? 'a cost refusal' : 'refusing it'} is hard to defend.`,
          cite: null,
        };
      }
      if (cost) {
        return {
          ...base, tone: 'danger',
          title: `${gave.key} ${what} on ${when}`,
          text: `Same question, same years. It was found and sent then, so a cost refusal now is hard to defend. Consider answering from ${gave.key}.`,
          cite: 'Disclosure under FOI is disclosure to the world (ICO).',
        };
      }
      if (planned.outcome === 'not-held') {
        return {
          ...base, tone: 'warn',
          title: `${gave.key} ${what} on ${when}`,
          text: `The council held it then. If it has since been deleted or moved, say so in the reply.`,
          cite: null,
        };
      }
      return {
        ...base, tone: 'danger',
        title: `${gave.key} ${what} on ${when}`,
        text: `Same question, same years. Information released once is released to anyone who asks, so refusing it now is hard to defend unless something has changed. Consider answering from ${gave.key}.`,
        cite: 'Disclosure under FOI is disclosure to the world (ICO).',
      };
    }
  }

  if (planned.outcome === 'released' && !has(planned.exemptions, PERSONAL)) {
    const held = same.find((m) => has(m.release.exemptions, PERSONAL));
    if (held) {
      return {
        tone: 'warn',
        title: `${held.key} withheld personal data on ${formatDate(held.release.answeredAt)}`,
        text: `It applied ${held.release.exemptions.find((x) => PERSONAL.some((re) => re.test(String(x))))}. Check nothing personal goes out in full this time.`,
        key: held.key, answeredAt: held.release.answeredAt, cite: null,
      };
    }
  }
  return null;
}

/**
 * Answers already given that disagree with an earlier answer to the same question, newest first: each answered
 * request is checked only against answers given before it arrived, as the officer would have seen them.
 * @param records  corpus records ({ key, title, text, received, release, open })
 * @param since    only answers given on or after this date (ISO), e.g. twelve months ago
 */
export function consistencyAudit(records, { since = null, index = null, limit = 20 } = {}) {
  const idx = index ?? buildIndex(records.filter((r) => r.received));
  const answeredOn = (d) => d?.release?.answeredAt ?? null;
  const out = [];
  for (const q of idx.items) {
    const on = answeredOn(q);
    if (!on || (since && on < since)) continue;
    const before = (d) => d.key !== q.key && !!d.release && answeredOn(d) && answeredOn(d) < q.received;
    const matches = findMatches(idx, q, { filter: before, limit: 5 });
    const check = consistencyOf(q.release, matches);
    if (check) out.push({ key: q.key, title: q.title, answeredAt: on, outcome: q.release.outcome, exemptions: q.release.exemptions ?? [], check });
  }
  out.sort((a, b) => (a.answeredAt < b.answeredAt ? 1 : -1));
  return { count: out.length, items: out.slice(0, limit) };
}

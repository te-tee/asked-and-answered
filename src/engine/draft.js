import { lawOf } from './laws.js';
import { formatDate } from './dates.js';
import { formatYears } from './text.js';

// Drafts a response that answers a request from an earlier answer. Deterministic: every sentence comes from the
// request, the earlier answer and the law's own provisions, so the officer can check each one. Always a draft:
// the officer edits it and decides whether to send it.

const longDate = (d) => formatDate(d, { year: true });
const firstName = (r) => (r?.name ? r.name.replace(/^(Dr|Mr|Mrs|Ms|Mx|Prof)\.?\s+/i, '') : null);

/**
 * @param law       law id of the request being answered
 * @param request   { key, title, received, requester }
 * @param source    { key, title, received, release: { outcome, summary, documents, exemptions, answeredAt }, published }
 * @param match     { period, yearsCovered, yearsMissing } from the matcher (optional)
 * @param org       the team's name, to sign the letter
 * @returns { kind, cite, subject, body, release }  release = what to record on this request if it's sent
 */
// Qualified exemptions: the public interest is weighed when each request is answered, so reusing one is never automatic.
// UK FOIA s.22–s.43 except the absolute ones (s.21, 23, 32, 34, 40, 41, 44), EIR reg 12(4)/12(5), FOISA s.27–s.41
// except the absolute ones (s.25, 26, 36(2), 37, 38). Cost (s.12) and vexatious (s.14) aren't exemptions.
const QUALIFIED = [
  /\bFOIA s\.(?:22A?|24|26|27|28|29|30|31|33|35|36|37|38|39|42|43)\b/i,
  /\bEIR reg\.? 12\((?:4|5)\)\((?:[b-e])\)|\bEIR reg\.? 12\(5\)/i,
  /\bFOISA s\.(?:27|28|29|30|31|32|33|34|35|36\(1\)|39|40|41)\b/i,
];
export function qualifiedIn(exemptions = []) {
  return exemptions.filter((x) => QUALIFIED.some((re) => re.test(String(x))));
}

export function draftFromEarlier({ law, request, source, match = {}, org = 'Records team', logPublic = true }) {
  const L = lawOf(law);
  const r = source.release ?? {};
  // a pointer to the log is only an answer if the requester can open it; otherwise re-send what was released
  const onLog = source.published?.url ? source.published : null;
  const pub = logPublic ? onLog : null;
  const partial = match.period === 'partial' && match.yearsMissing?.length;
  const partPeriod = match.partPeriod ?? null;
  const stale = !partPeriod && match.stale ? match.stale : null;
  const refused = r.outcome === 'refused' || r.outcome === 'not-held';
  const lines = [];
  const greet = request.requester?.name ? `Dear ${request.requester.name},` : 'Dear requester,';
  lines.push(greet, '');
  lines.push(`Thank you for your request of ${longDate(request.received)} for: "${request.title}". Our reference is ${request.key}.`, '');

  let kind;
  let cite = null;
  const documents = [...(r.documents ?? [])];
  let exemptions = [...(r.exemptions ?? [])];

  if (pub && !refused) {
    kind = 'already-published';
    cite = L.alreadyPublished.cite;
    const where = L.id === 'us-foia' ? 'in our FOIA reading room' : 'in our disclosure log';
    lines.push(`The information you asked for${partial ? ` for ${formatYears(match.yearsCovered)}` : ''} is already published ${where}:`);
    lines.push(pub.url, '');
    lines.push(
      L.id === 'us-foia'
        ? `It was made available under ${cite} on ${longDate(pub.at ?? r.answeredAt)}.`
        : `Because it is already available to you, we are not providing it again under this request (${cite}, ${L.alreadyPublished.label.toLowerCase()}). It was published on ${longDate(pub.at ?? r.answeredAt)}.`,
    );
    if (!exemptions.includes(`${cite} ${L.alreadyPublished.label}`)) exemptions = [`${cite} ${L.alreadyPublished.label}`, ...exemptions];
    documents.unshift({ title: pub.title ?? 'Disclosure log entry', url: pub.url });
  } else if (refused) {
    kind = 'same-position';
    lines.push(`We answered the same request on ${longDate(r.answeredAt)} (our reference ${source.key}). ${r.outcome === 'not-held' ? 'We did not hold the information then, and our position is the same now.' : 'We withheld the information then, and our position is the same now.'}`);
    if (r.summary) lines.push('', r.summary);
    if (r.exemptions?.length) lines.push('', `The exemption${r.exemptions.length > 1 ? 's' : ''} we relied on: ${r.exemptions.join('; ')}.`);
  } else {
    kind = 'reuse';
    lines.push(`We answered the same request on ${longDate(r.answeredAt)} (our reference ${source.key}). ${r.from === 'past-reply' ? 'Our reply then is below.' : partial ? `The information we released then, which covers ${formatYears(match.yearsCovered)}, is below.` : 'The information we released then is below.'}`);
    if (r.summary) lines.push('', r.summary);
    if (r.documents?.length) lines.push('', 'Attached:', ...r.documents.map((d) => `• ${d.title}${d.url ? ` (${d.url})` : ''}`));
    if (r.exemptions?.length) lines.push('', `As before, some information is withheld under ${r.exemptions.join('; ')}.`);
  }
  if (partial) lines.push('', `For ${formatYears(match.yearsMissing)}: [add the new information here before sending].`);
  if (partPeriod) lines.push('', `The earlier answer covered only part of the period ("${partPeriod}"). For the rest: [add the new information here before sending].`);
  if (stale) lines.push('', `You asked for the ${stale} figures. Up-to-date figures: [add the new information here before sending].`);
  lines.push('', L.reviewRights, '', 'Yours sincerely,', org);

  const incomplete = partial || partPeriod || stale;
  const outcome = kind === 'already-published' ? (incomplete ? 'part-released' : 'already-published') : r.outcome ?? 'released';
  const summary =
    kind === 'already-published'
      ? `Pointed to the published answer from ${source.key}${partial ? ` for ${formatYears(match.yearsCovered)}; ${formatYears(match.yearsMissing)} answered separately` : ''}.`
      : r.summary ?? `Same answer as ${source.key}.`;
  return {
    kind,
    cite,
    pointerOff: !!(onLog && !pub && !refused),
    // shown beside the letter, never in it: the officer weighs the public interest again for this request
    publicInterest: kind === 'already-published' ? [] : qualifiedIn(r.exemptions ?? []),
    needsEdit: !!incomplete,
    subject: `Your request ${request.key}: ${request.title}`,
    body: lines.join('\n'),
    release: { outcome, summary: summary.slice(0, 2000), documents: documents.slice(0, 20), exemptions: exemptions.slice(0, 10) },
  };
}

export { firstName };

/**
 * The letter for one more member of a round-robin, from the letter already sent to the lead request. Keeps what the
 * officer wrote (paragraphs after the greeting and the thank-you line) and swaps in this requester and reference.
 */
export function draftForGroupMember({ request, lead }) {
  const sent = String(lead.reply?.body ?? '').split(/\n{2,}/);
  const rest = sent.length > 2 ? sent.slice(2) : sent;
  const greet = request.requester?.name ? `Dear ${request.requester.name},` : 'Dear requester,';
  const body = [
    greet,
    `Thank you for your request of ${longDate(request.received)} for: "${request.title}". Our reference is ${request.key}.`,
    `We received the same request from several people at about the same time, so we are sending everyone the same answer (also sent under our reference ${lead.key}).`,
    ...rest,
  ].join('\n\n');
  const r = lead.release ?? {};
  return {
    kind: 'round-robin',
    cite: null,
    needsEdit: false,
    subject: `Your request ${request.key}: ${request.title}`,
    body,
    release: { outcome: r.outcome, summary: `Same answer as ${lead.key} (round-robin). ${r.summary ?? ''}`.trim().slice(0, 2000), documents: r.documents ?? [], exemptions: r.exemptions ?? [] },
  };
}

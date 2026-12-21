import { lawOf } from './laws.js';
import { formatDate } from './dates.js';
import { yearsIn } from './text.js';
import { OUTCOMES } from './request.js';
import { shortHash } from './receipt.js';

// Where anyone can paste a page's receipt and rebuild its fingerprint, with nothing to install.
export const VERIFY_URL = 'https://te-tee.github.io/asked-and-answered/#verify';

// The disclosure log entry for one answer: a Confluence page in the team's disclosure log space. It says what was asked,
// what was released and when, and never who asked: requester names, emails and organisations stay out of the page.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const longDate = (d) => (d ? formatDate(d, { year: true }) : '');

export const pageTitle = ({ key, title }) => `${key}: ${String(title).trim()}`.slice(0, 255);

/** Confluence labels: lower case, no spaces. Lets the knowledge base and search find entries by law and year. */
export function pageLabels({ law, title, text }) {
  const years = yearsIn(`${title} ${text ?? ''}`).map((y) => `year-${y.replace('/', '-')}`);
  return [...new Set(['disclosure-log', `law-${law}`, ...years])].slice(0, 12);
}

/**
 * @returns { title, storage, labels, preview }  preview = the same content as plain lines, for the officer to check
 */
export function disclosurePage({ key, title, received, law, release, asked = 1, orgName, note, receipt = null }) {
  const L = lawOf(law);
  const r = release ?? {};
  const outcome = OUTCOMES[r.outcome] ?? r.outcome ?? 'Answered';
  const docs = r.documents ?? [];
  const ex = r.exemptions ?? [];
  const preview = [
    `What was asked: ${title}`,
    `Reference ${key} · received ${longDate(received)} · answered ${longDate(r.answeredAt)} · ${L.name}`,
    `Outcome: ${outcome}`,
    ...(r.summary ? [r.summary] : []),
    ...(docs.length ? [`Documents: ${docs.map((d) => d.title).join('; ')}`] : []),
    ...(ex.length ? [`Withheld under: ${ex.join('; ')}`] : []),
    ...(asked > 1 ? [`This has been asked ${asked} times.`] : []),
    ...(receipt ? [proofLine(receipt)] : []),
  ];
  const storage = [
    `<p><strong>What was asked</strong></p>`,
    `<p>${esc(title)}</p>`,
    `<table><tbody>`,
    `<tr><th>Reference</th><td>${esc(key)}</td></tr>`,
    `<tr><th>Received</th><td>${esc(longDate(received))}</td></tr>`,
    `<tr><th>Answered</th><td>${esc(longDate(r.answeredAt))}</td></tr>`,
    `<tr><th>Law</th><td>${esc(L.name)}</td></tr>`,
    `<tr><th>Outcome</th><td>${esc(outcome)}</td></tr>`,
    `</tbody></table>`,
    `<p><strong>What we released</strong></p>`,
    r.summary ? `<p>${esc(r.summary)}</p>` : '',
    docs.length ? `<ul>${docs.map((d) => `<li>${d.url ? `<a href="${esc(d.url)}">${esc(d.title)}</a>` : esc(d.title)}</li>`).join('')}</ul>` : '',
    ex.length ? `<p><strong>Information withheld</strong></p><ul>${ex.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '',
    asked > 1 ? `<p>This information has been requested ${asked} times, so we publish it here for anyone who needs it.</p>` : '',
    `<p><em>Published by ${esc(orgName)} in its disclosure log. If you want information that isn't here, you can make a new request.</em></p>`,
    note ? `<p><em>${esc(note)}</em></p>` : '',
    receipt ? proofStorage(receipt) : '',
  ].join('');
  return { title: pageTitle({ key, title }), storage, labels: pageLabels({ law, title }), preview };
}

const removedCount = (r) => r.leaves.filter((l) => l.removed).length;

/** One line for the officer's preview. */
export function proofLine(r) {
  const n = removedCount(r);
  const where = r.log ? `release log entry ${r.log.n}, logged when the answer was ${r.when === 'published' ? 'published' : 'sent'}` : 'not in the release log';
  return `Proof of release: fingerprint ${shortHash(r.root)} (${where}). The page shows what was released word for word${n ? `, except ${n} ${n > 1 ? 'pieces' : 'piece'} marked removed` : ''}.`;
}

/** The page's proof section: what it proves in words, and the receipt itself for anyone to check. */
function proofStorage(r) {
  const n = removedCount(r);
  const except = n ? `, except ${n} ${n > 1 ? 'pieces' : 'piece'} marked removed` : '';
  const sent = r.when !== 'published';
  return [
    `<p><strong>Proof of release</strong></p>`,
    sent
      ? `<p>What we released above is word for word what we sent${except}. The reply we sent carries the same fingerprint, `
      : `<p>What we released above is word for word what we recorded${except}, and hasn't changed since it was published. Its fingerprint is `,
    `<code>${esc(r.root)}</code>${r.log ? `, entry ${esc(r.log.n)} in our release log` : ''}. `,
    `To check it, paste the receipt below at <a href="${esc(VERIFY_URL)}">${esc(VERIFY_URL)}</a>.</p>`,
    `<ac:structured-macro ac:name="code"><ac:parameter ac:name="title">Receipt</ac:parameter><ac:plain-text-body><![CDATA[${JSON.stringify(r).replace(/]]>/g, ']]]]><![CDATA[>')}]]></ac:plain-text-body></ac:structured-macro>`,
  ].join('');
}

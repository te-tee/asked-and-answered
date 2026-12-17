// Privacy check: personal details about people other than the requester, found before a letter is sent or an answer is
// published. A records team must not release third-party personal data by accident (UK GDPR, FOIA s.40; the same idea
// in EIR, FOISA and the US FOIA's exemptions 6 and 7(C)). The patterns here catch what has a shape (emails, phone
// numbers, postcodes, NI numbers, card and bank numbers, titled names); the AI check adds names and other details that
// don't (src/ai.js). Nothing is removed without the officer seeing it first.

export const LABELS = {
  email: 'email address',
  phone: 'phone number',
  address: 'street address',
  postcode: 'postcode',
  nino: 'National Insurance number',
  ssn: 'Social Security number',
  card: 'card number',
  bank: 'bank details',
  dob: 'date of birth',
  name: 'name',
  health: 'health detail',
  other: 'personal detail',
};

// Team mailboxes are not personal data: foi@, info@, enquiries@ …
const GENERIC_MAILBOX = /^(foi|eir|foia|info|information|enquiries|enquiry|contact|records|admin|hello|help|support|customer[._-]?services?|press|media|complaints|dpo|data[._-]?protection|privacy|council|office|reception|noreply|no[._-]?reply|team|requests?|publicrecords|transparency)$/i;

const luhn = (digits) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
};

const STREET = '(?:Road|Rd|Street|St|Lane|Ln|Avenue|Ave|Close|Drive|Dr|Way|Crescent|Gardens|Place|Terrace|Court|Grove|Hill|Row|Square|Mews|Walk|Park|Rise|View|Boulevard|Blvd)';

const RULES = [
  { kind: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+\b/g, keep: (m) => !GENERIC_MAILBOX.test(m.split('@')[0]) },
  // UK mobiles and landlines, international form, and North American numbers
  { kind: 'phone', re: /(?<![\w/-])(?:\+44\s?\(?0?\)?\s?|0)(?:7\d{3}\s?\d{3}\s?\d{3}|\d{2,4}\s?\d{3,4}\s?\d{3,4})(?![\w/-])/g, keep: (m) => m.replace(/\D/g, '').length >= 10 },
  { kind: 'phone', re: /(?<![\w/-])(?:\+1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?![\w/-])/g },
  { kind: 'nino', re: /\b(?!BG|GB|NK|KN|TN|NT|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/g },
  { kind: 'ssn', re: /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
  { kind: 'card', re: /\b(?:\d[ -]?){12,18}\d\b/g, keep: (m) => luhn(m.replace(/\D/g, '')) && m.replace(/\D/g, '').length >= 13 },
  { kind: 'bank', re: /\b(?:sort code:?\s*)?\d{2}-\d{2}-\d{2}\b(?:[,;]?\s*(?:account(?: number| no\.?)?:?\s*)?\d{8}\b)?/gi },
  { kind: 'address', re: new RegExp(`\\b\\d{1,4}[A-Za-z]?,?\\s+(?:[A-Z][a-z]+\\s){1,3}${STREET}\\b(?:,\\s*[A-Z][a-z]+)?`, 'g') },
  { kind: 'postcode', re: /\b(?!GIR)[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]?\s?\d[ABD-HJLNP-UW-Z]{2}\b/g },
  { kind: 'dob', re: /\b(?:born(?: on)?|date of birth:?|d\.o\.b\.?:?|DOB:?)\s+\d{1,2}(?:\s+[A-Z][a-z]+\s+|[/.-]\d{1,2}[/.-])\d{2,4}\b/gi },
  { kind: 'name', re: /\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Cllr|Councillor)\.?\s+(?:[A-Z]\.?\s+)?[A-Z][a-z'’-]+(?:[-\s][A-Z][a-z'’-]+)?\b/g },
];

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Personal details in text that a pattern can find.
 * @param allow  strings that are fine to keep: the requester's own name and email, the organisation's name
 * @returns [{ kind, label, text, index }] in text order, overlaps resolved in favour of the longer match
 */
export function findPersonal(text, { allow = [] } = {}) {
  const s = String(text ?? '');
  const ok = allow.filter(Boolean).map(norm);
  const surnames = ok.filter((a) => !a.includes('@')).map((a) => a.split(' ').at(-1)).filter((w) => w.length > 1);
  const allowed = (m, kind) => {
    const n = norm(m);
    if (ok.some((a) => a && (n === a || a.includes(n) || n.includes(a)))) return true;
    // "Ms Okafor" is the requester Jess Okafor
    return kind === 'name' && surnames.includes(n.split(' ').at(-1));
  };
  const hits = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    for (const m of s.matchAll(rule.re)) {
      const t = m[0].trim().replace(/[.,;:]+$/, '');
      if (!t || (rule.keep && !rule.keep(t)) || allowed(t, rule.kind)) continue;
      hits.push({ kind: rule.kind, label: LABELS[rule.kind], text: t, index: m.index + m[0].indexOf(t) });
    }
  }
  hits.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  const out = [];
  for (const h of hits) {
    const last = out.at(-1);
    if (last && h.index < last.index + last.text.length) continue; // inside a longer match
    out.push(h);
  }
  return out;
}

/** Findings from elsewhere (the AI check), kept only if they are really in the text and not allowed. */
export function acceptFindings(text, items, { allow = [] } = {}) {
  const s = String(text ?? '');
  const ok = allow.filter(Boolean).map(norm);
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const t = String(it?.text ?? '').trim();
    if (t.length < 3 || t.length > 120) continue;
    const index = s.indexOf(t);
    if (index < 0 || ok.some((a) => a && (norm(t) === a || a.includes(norm(t))))) continue;
    const kind = LABELS[it.kind] ? it.kind : 'other';
    out.push({ kind, label: LABELS[kind], text: t, index, why: String(it.why ?? '').slice(0, 120) || undefined, by: 'ai' });
  }
  return out;
}

/** Pattern findings first, then AI findings that add something new, one per distinct text, in text order. */
export function mergeFindings(...lists) {
  const out = [];
  for (const f of lists.flat()) {
    const k = norm(f.text);
    if (out.some((p) => norm(p.text).includes(k) || k.includes(norm(p.text)))) continue;
    out.push(f);
  }
  return out.sort((a, b) => a.index - b.index);
}

export const placeholder = (f) => `[${f.label} removed]`;

/** Replace each finding, everywhere it appears, with a placeholder that says what was removed. */
export function redact(text, findings) {
  let s = String(text ?? '');
  for (const f of [...findings].sort((a, b) => b.text.length - a.text.length)) s = s.split(f.text).join(placeholder(f));
  return s;
}

/** "2 phone numbers and 1 email address" */
export function describe(findings) {
  const n = new Map();
  for (const f of findings) n.set(f.label, (n.get(f.label) ?? 0) + 1);
  const plural = (l) => (l.endsWith('details') ? l : l.endsWith('ss') ? `${l}es` : `${l}s`);
  const parts = [...n].map(([label, c]) => `${c} ${c > 1 ? plural(label) : label}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}

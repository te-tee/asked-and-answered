// Reading a disclosure log or case-management export (CSV) into replay records. Pure: runs in the browser, so a
// council can try the replay on its own history without the file leaving the page.

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = String(text ?? '').replace(/^﻿/, '');
  // tab-separated files from spreadsheets are common too
  const firstLine = src.slice(0, src.indexOf('\n') >>> 0);
  const sep = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? '\t' : firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim())) rows.push(row);
      (row = []), (field = '');
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    if (row.some((f) => f.trim())) rows.push(row);
  }
  return rows;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, '0');
const monthOf = (w) => MONTHS[String(w).slice(0, 4).toLowerCase()] ?? MONTHS[String(w).slice(0, 3).toLowerCase()];
const valid = (y, m, d) => y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;

/** A date as YYYY-MM-DD from the formats logs use: 2025-03-14, 14/03/2025, 14-03-25, 14 Mar 2025, Mar 14, 2025. */
export function isoDate(v, { monthFirst = false } = {}) {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]) ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : null;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const [d, mo] = monthFirst ? [+m[2], +m[1]] : [+m[1], +m[2]];
    return valid(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/);
  if (m && monthOf(m[2])) {
    const mo = monthOf(m[2]);
    return valid(+m[3], mo, +m[1]) ? `${m[3]}-${pad(mo)}-${pad(m[1])}` : null;
  }
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) {
    const mo = monthOf(m[1]);
    return mo && valid(+m[3], mo, +m[2]) ? `${m[3]}-${pad(mo)}-${pad(m[2])}` : null;
  }
  return null;
}

/** Day-first unless the file plainly says otherwise (a value like 03/14/2025). */
export function guessMonthFirst(values) {
  let dayFirst = 0;
  let monthFirst = 0;
  for (const v of values) {
    const m = String(v ?? '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dayFirst++;
    if (+m[2] > 12) monthFirst++;
  }
  return monthFirst > dayFirst;
}

const FIELDS = {
  ref: [/^(case|request|foi|eir)?\s*(ref(erence)?|id|no\.?|number|case number)$/, /ref|case|^id$/],
  title: [/^(title|subject|summary|request title|case label|label|topic)$/, /title|subject|summary|label|topic/],
  text: [/^(request|description|details|request text|full request|information requested)$/, /request|descri|detail/],
  received: [/^(date )?(received|request date|date of request|date requested|submitted|opened|created)$/, /receiv|request(ed)? date|submit|open|creat/],
  answered: [/^(date )?(completed|responded|response date|date of response|answered|closed|date sent|resolved)$/, /complet|respon|answer|close|sent|resolv/],
  outcome: [/^(outcome|status|decision|result|response type)$/, /outcome|status|decision|result/],
  url: [/^(url|link|response url|disclosure url|published)$/, /url|link|http/],
};

/** Which column holds what, from the header row: exact names first, then names that contain the word. */
export function guessColumns(head) {
  const names = head.map((h) => String(h ?? '').trim().toLowerCase());
  const taken = new Set();
  const out = {};
  for (const pass of [0, 1]) {
    for (const [field, pats] of Object.entries(FIELDS)) {
      if (out[field] != null) continue;
      const i = names.findIndex((n, j) => !taken.has(j) && n && pats[pass].test(n));
      if (i >= 0) {
        out[field] = i;
        taken.add(i);
      }
    }
  }
  // a log with only a long request column and no title: use it as the title
  if (out.title == null && out.text != null) {
    out.title = out.text;
    delete out.text;
  }
  return out;
}

/** The outcome words logs use, mapped to the app's outcomes. Blank or unknown with a completed date counts as answered. */
export function outcomeOf(status, completed) {
  const s = String(status ?? '').toLowerCase();
  if (/not held|no information held|information not held/.test(s)) return 'not-held';
  if (/part|partial|some information|withheld in part|redact/.test(s)) return 'part-released';
  if (/refus|exempt|withheld|vexatious|section 1[24]\b|declin|rejected/.test(s)) return 'refused';
  if (/withdrawn|lapsed|clarification not received|abandon|cancel/.test(s)) return null;
  if (/release|granted|sent|disclosed|provided|answered|complete|closed|full|publish|already/.test(s)) return 'released';
  return completed ? 'released' : null;
}

/**
 * Rows to replay records. Returns the records and what was skipped and why, so the page can say it.
 * @param rows  parsed CSV with the header first
 * @param cols  { ref?, title, text?, received, answered?, outcome?, url? } column indexes
 */
export function recordsFromRows(rows, cols, { max = 15000 } = {}) {
  const [, ...body] = rows;
  const monthFirst = guessMonthFirst(body.slice(0, 500).flatMap((r) => [r[cols.received], r[cols.answered]]));
  const skipped = { noDate: 0, noTitle: 0, duplicate: 0, overLimit: 0 };
  const seen = new Set();
  const out = [];
  body.forEach((r, n) => {
    const ref = cols.ref != null ? String(r[cols.ref] ?? '').trim() : '';
    const title = String(r[cols.title] ?? '').replace(/\s+/g, ' ').trim();
    const received = isoDate(r[cols.received], { monthFirst });
    if (!title) return void skipped.noTitle++;
    if (!received) return void skipped.noDate++;
    const id = ref || `row ${n + 2}`;
    if (ref && seen.has(ref)) return void skipped.duplicate++;
    seen.add(ref);
    const answeredAt = cols.answered != null ? isoDate(r[cols.answered], { monthFirst }) : null;
    const outcome = outcomeOf(cols.outcome != null ? r[cols.outcome] : '', answeredAt);
    const url = cols.url != null ? String(r[cols.url] ?? '').trim() : '';
    out.push({
      key: id,
      title: title.slice(0, 300),
      text: cols.text != null ? String(r[cols.text] ?? '').slice(0, 4000) : '',
      received,
      // without a completion date, a released outcome still counts from the day after it arrived at the earliest
      release: outcome ? { outcome, answeredAt: answeredAt ?? null } : null,
      published: /^https?:\/\//.test(url) ? { url, at: answeredAt } : null,
    });
  });
  // records with an outcome but no date can't be placed in time: they never count as known earlier
  for (const r of out) if (r.release && !r.release.answeredAt) r.release = null;
  // a long log keeps its newest requests: they're the ones a team is still being asked
  if (out.length > max) {
    const newest = [...out].sort((a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : 0)).slice(-max);
    skipped.overLimit = out.length - max;
    return { records: newest, skipped, monthFirst };
  }
  return { records: out, skipped, monthFirst };
}

// The file check: what is hidden inside a file before it goes out with an answer.
//
// The worst leaks in FOI replies were files, not letters: a spreadsheet with a hidden sheet (Police Service of Northern
// Ireland, 2023: 9,483 people; the ICO fined it £750,000) or a pivot table that kept its source rows (Islington, 2013).
// This opens Excel, Word, PDF and CSV files, lists what a reader wouldn't see on the page, and can turn a workbook's
// visible cells into a plain CSV, which has nowhere to hide anything. It reports what it found, never that a file is
// safe. Three levels: 'stop' (the app won't send it), 'look' (the officer confirms), 'note' (worth knowing).

import { describe, findPersonal } from './privacy.js';
import { openZip } from './zip.js';
import { checkPdf } from './pdfcheck.js';

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 5;
export const ACCEPT = '.xlsx,.xlsm,.docx,.docm,.pdf,.csv,.txt';
const SCAN_CHARS = 400000; // enough for tens of thousands of rows; a longer text is said to be read in part

const n = (count, one, many = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`;
const short = (s, max = 60) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()];
  const c = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : '';
});
// Office files may prefix every tag (x:row, w:p): drop the prefix so one pattern reads both
const plain = (xml) => String(xml ?? '').replace(/<(\/?)[A-Za-z0-9]+:/g, '<$1');
const attr = (s, name) => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(s);
  return m ? unxml(m[1]) : null;
};
const on = (v) => v === '1' || v === 'true' || v === 'on';
const texts = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => unxml(m[1])).join('');

/** What a pattern finds in a longer text, as "36 phone numbers, 36 email addresses", or null. */
function personalIn(text, allow) {
  // a mark at each line end, so figures under one another in a column don't read as one phone number
  const found = findPersonal(String(text).slice(0, SCAN_CHARS).replace(/\n/g, ' |\n'), { allow });
  return found.length ? describe(found) : null;
}
const holds = (text, allow) => {
  const p = personalIn(text, allow);
  return p ? ` It includes ${p}.` : '';
};

async function authorNote(zip, findings) {
  const core = plain(await zip.text('docProps/core.xml'));
  const who = [...new Set([/<creator[^>]*>([^<]+)</.exec(core)?.[1], /<lastModifiedBy[^>]*>([^<]+)</.exec(core)?.[1]].filter(Boolean).map((x) => short(unxml(x), 40)))];
  if (who.length) findings.push({ level: 'note', id: 'author', title: `The file's properties name ${who.join(' and ')}`, detail: 'Anyone who opens it can see who made it.' });
}

// ---- Excel --------------------------------------------------------------------------------------------------------

const colNum = (ref) => {
  let c = 0;
  for (const ch of ref) c = c * 26 + ch.charCodeAt(0) - 64;
  return c;
};
const colName = (c) => {
  let s = '';
  for (; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s;
  return s;
};

const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
const TIME_IDS = new Set([18, 19, 20, 21, 45, 46, 47]);
/** For each cell style: 'date', 'time' or null, so dates don't leave as serial numbers. */
function dateStyles(xml) {
  const custom = new Map([...xml.matchAll(/<numFmt\s([^>]*)>/g)].map((m) => [Number(attr(m[1], 'numFmtId')), attr(m[1], 'formatCode') ?? '']));
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml)?.[1] ?? '';
  return [...xfs.matchAll(/<xf\s([^>]*)>/g)].map((m) => {
    const id = Number(attr(m[1], 'numFmtId') ?? 0);
    if (DATE_IDS.has(id)) return 'date';
    if (TIME_IDS.has(id)) return 'time';
    const code = (custom.get(id) ?? '').replace(/"[^"]*"|\\.|\[(?!h|m|s)[^\]]*\]/gi, '');
    if (/[yd]/i.test(code)) return 'date';
    return /[hs]/i.test(code) ? 'time' : null;
  });
}
function serialToText(v, kind, from1904) {
  const x = Number(v);
  if (!Number.isFinite(x) || x < 0 || x > 2958466) return v;
  const secs = Math.round((x % 1) * 86400);
  const hms = `${String(Math.floor(secs / 3600)).padStart(2, '0')}:${String(Math.floor((secs % 3600) / 60)).padStart(2, '0')}`;
  if (kind === 'time' && x < 1) return hms;
  // Excel counts a 29 February 1900 that never was: serials before 60 are a day out
  const days = Math.floor(x) + (from1904 ? 1462 : 0);
  const d = new Date(Date.UTC(1899, 11, 30) + (days < 60 ? days + 1 : days) * 86400000).toISOString().slice(0, 10);
  return secs ? `${d} ${hms}` : d;
}

/** One sheet: its filled cells, and which of them sit in hidden rows or columns. */
function readSheet(xml, { strings, styles, from1904 }) {
  const hiddenCols = [...xml.matchAll(/<col\s([^>]*)>/g)]
    .filter((m) => on(attr(m[1], 'hidden')) || attr(m[1], 'width') === '0')
    .map((m) => [Number(attr(m[1], 'min')), Number(attr(m[1], 'max'))]);
  const colHidden = (c) => hiddenCols.some(([a, b]) => c >= a && c <= b);
  const rows = [];
  let r = 0;
  for (const m of xml.matchAll(/<row(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const a = m[1] ?? '';
    r = Number(attr(a, 'r')) || r + 1;
    if (!m[2]) continue;
    const hidden = on(attr(a, 'hidden')) || attr(a, 'ht') === '0';
    const cells = [];
    let c = 0;
    for (const k of m[2].matchAll(/<c(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ca = k[1] ?? '';
      const ref = /^([A-Z]+)/.exec(attr(ca, 'r') ?? '');
      c = ref ? colNum(ref[1]) : c + 1;
      if (!k[2]) continue;
      const type = attr(ca, 't');
      const raw = /<v(?:\s[^>]*)?>([^<]*)<\/v>/.exec(k[2])?.[1];
      let value = type === 'inlineStr' ? texts(k[2]) : raw === undefined ? '' : unxml(raw);
      if (type === 's') value = strings[Number(raw)] ?? '';
      else if (type === 'b') value = raw === '1' ? 'TRUE' : 'FALSE';
      else if ((!type || type === 'n') && value !== '') {
        const kind = styles[Number(attr(ca, 's') ?? 0)];
        if (kind) value = serialToText(value, kind, from1904);
        else if (Number.isFinite(Number(value))) value = String(Number(Number(value).toPrecision(15)));
      }
      if (value.trim() !== '') cells.push({ c, value, hidden: hidden || colHidden(c) });
    }
    if (cells.length) rows.push({ r, hidden, cells });
  }
  return { rows, colHidden };
}

const csvCell = (v) => {
  // a cell starting with = + @ or a tab would run as a formula when the CSV is opened; negative numbers are left alone
  const s = /^[=+@\t\r]/.test(v) || (/^-/.test(v) && !Number.isFinite(Number(v))) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function toCsv(rows) {
  const seen = rows.filter((x) => !x.hidden).map((x) => ({ r: x.r, cells: x.cells.filter((c) => !c.hidden) })).filter((x) => x.cells.length);
  const cols = [...new Set(seen.flatMap((x) => x.cells.map((c) => c.c)))].sort((a, b) => a - b);
  return { rows: seen.length, text: seen.map((x) => cols.map((c) => csvCell(x.cells.find((k) => k.c === c)?.value ?? '')).join(',')).join('\r\n') };
}
const rowsText = (rows, keep = () => true) => rows.map((x) => x.cells.filter(keep).map((c) => c.value).join(' | ')).join('\n');
/** The first filled row, as the names of what a hidden sheet holds. */
const headings = (rows) => short((rows[0]?.cells ?? []).slice(0, 8).map((c) => c.value).join(', '), 90);

async function relTargets(zip, part) {
  const dir = part.slice(0, part.lastIndexOf('/') + 1);
  const xml = plain(await zip.text(`${dir}_rels/${part.slice(dir.length)}.rels`));
  const out = new Map();
  for (const m of xml.matchAll(/<Relationship\s([^>]*)>/g)) {
    if (attr(m[1], 'TargetMode') === 'External') continue;
    const t = attr(m[1], 'Target') ?? '';
    const path = t.startsWith('/') ? t.slice(1) : new URL(t, `http://x/${dir}`).pathname.slice(1);
    out.set(attr(m[1], 'Id'), decodeURIComponent(path));
  }
  return out;
}

async function checkWorkbook(zip, name, allow) {
  const findings = [];
  const wb = plain(await zip.text('xl/workbook.xml'));
  if (!wb) throw Object.assign(new Error('It has no workbook inside.'), { unreadable: true });
  const strings = [...plain(await zip.text('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '')));
  const ctx = { strings, styles: dateStyles(plain(await zip.text('xl/styles.xml'))), from1904: on(attr(/<workbookPr\s([^>]*)>/.exec(wb)?.[1] ?? '', 'date1904')) };
  const rels = await relTargets(zip, 'xl/workbook.xml');
  const clean = [];
  let visibleText = '';
  let sheets = 0;
  for (const m of wb.matchAll(/<sheet\s([^>]*)>/g)) {
    const title = attr(m[1], 'name') ?? 'Sheet';
    const state = attr(m[1], 'state');
    const path = rels.get(attr(m[1], '[A-Za-z0-9]+:id') ?? '');
    const xml = path ? await zip.text(path) : null;
    if (xml === null) throw Object.assign(new Error(`The sheet "${short(title, 40)}" can’t be read.`), { unreadable: true });
    sheets += 1;
    const { rows } = readSheet(plain(xml), ctx);
    if (state === 'hidden' || state === 'veryHidden') {
      const text = rowsText(rows);
      findings.push({
        level: 'stop',
        id: 'hidden-sheet',
        title: `Hidden sheet “${short(title, 40)}”${rows.length ? `: ${n(rows.length, 'row')}` : ''}`,
        detail: rows.length ? `Its first row reads: ${headings(rows)}.${holds(text, allow)}` : 'It has no filled cells, but it would still go out with the file.',
      });
      continue;
    }
    const hiddenRows = rows.filter((x) => x.hidden);
    if (hiddenRows.length) {
      findings.push({ level: 'stop', id: 'hidden-rows', title: `${n(hiddenRows.length, 'hidden row')} on “${short(title, 40)}”`, detail: `Rows hidden by hand or by a filter still go out with the file.${holds(rowsText(hiddenRows), allow)}` });
    }
    const shownRows = rows.filter((x) => !x.hidden);
    const cols = [...new Set(shownRows.flatMap((x) => x.cells.filter((c) => c.hidden).map((c) => c.c)))].sort((a, b) => a - b);
    if (cols.length) {
      const heads = cols.slice(0, 5).map((c) => {
        const top = shownRows.flatMap((x) => x.cells).find((k) => k.c === c)?.value;
        return `${colName(c)}${top ? ` (“${short(top, 30)}”)` : ''}`;
      });
      findings.push({ level: 'stop', id: 'hidden-columns', title: `${n(cols.length, 'hidden column')} on “${short(title, 40)}”`, detail: `Column ${heads.join(', ')}${cols.length > 5 ? ' and more' : ''}.${holds(rowsText(shownRows, (c) => c.hidden), allow)}` });
    }
    visibleText += `${rowsText(shownRows, (c) => !c.hidden)}\n`;
    const csv = toCsv(rows);
    if (csv.rows) clean.push({ sheet: title, ...csv });
  }

  let pivotRows = 0;
  let pivotText = '';
  let commentCount = 0;
  let commentText = '';
  let links = 0;
  for (const p of zip.names) {
    if (/^xl\/pivotCache\/pivotCacheRecords[^/]*\.xml$/i.test(p)) pivotRows += [...plain(await zip.text(p)).matchAll(/<r[\s>]/g)].length;
    else if (/^xl\/pivotCache\/pivotCacheDefinition[^/]*\.xml$/i.test(p)) pivotText += [...plain(await zip.text(p)).matchAll(/<s\s[^>]*?v="([^"]*)"/g)].map((m) => unxml(m[1])).join('\n');
    else if (/^xl\/(?:comments[^/]*|comments\/[^/]+|threadedComments\/[^/]+)\.xml$/i.test(p)) {
      const xml = plain(await zip.text(p));
      // a threaded comment also leaves a plain copy: count the plain ones
      if (!/threadedComments/i.test(p)) commentCount += [...xml.matchAll(/<comment\s/g)].length;
      commentText += ` ${texts(xml)}`;
    } else if (/^xl\/externalLinks\/externalLink[^/]*\.xml$/i.test(p) && /<v>/.test(plain(await zip.text(p)))) links += 1;
  }
  if (pivotRows) findings.push({ level: 'stop', id: 'pivot', title: `A pivot table still holds ${n(pivotRows, 'row')} of its source data`, detail: `Double-clicking the table brings the rows back, even if their sheet was deleted.${holds(pivotText, allow)}` });
  if (commentCount) findings.push({ level: 'stop', id: 'comments', title: n(commentCount, 'comment'), detail: `The first reads: “${short(commentText, 80)}”.${holds(commentText, allow)}` });
  if (links) findings.push({ level: 'stop', id: 'links', title: `Copied values from ${n(links, 'other workbook')}`, detail: 'Links to another workbook keep a copy of the cells they read.' });
  const embedded = zip.names.filter((p) => /^xl\/embeddings\/[^/]+$/.test(p)).length;
  if (embedded) findings.push({ level: 'stop', id: 'embedded', title: `${n(embedded, 'file')} embedded inside`, detail: 'An embedded file goes out whole and isn’t checked here.' });
  if (zip.names.some((p) => /^xl\/model\/item\.data$/i.test(p))) findings.push({ level: 'stop', id: 'model', title: 'A data model with its source tables', detail: 'Power Pivot keeps the full tables inside the file.' });
  if (zip.names.some((p) => /vbaProject\.bin$/i.test(p))) findings.push({ level: 'look', id: 'macro', title: 'The workbook has macros', detail: 'Macros aren’t read by this check, and many people can’t open them.' });
  visiblePersonal(visibleText, allow, findings, 'the visible cells');
  await authorNote(zip, findings);
  const stem = name.replace(/\.[^.]+$/, '');
  return {
    read: n(sheets, 'sheet'),
    findings,
    clean: clean.map((c) => ({ name: clean.length > 1 ? `${stem} - ${c.sheet.replace(/[\\/:*?"<>|]/g, ' ')}.csv` : `${stem}.csv`, rows: c.rows, text: c.text })),
  };
}

function visiblePersonal(text, allow, findings, where) {
  const p = personalIn(text, allow);
  if (p) findings.push({ level: 'look', id: 'personal', title: `Personal details in ${where}: ${p}`, detail: 'Check whether each may be released.' });
  if (text.length > SCAN_CHARS) findings.push({ level: 'look', id: 'long', title: 'Only the first part was read for personal details', detail: 'The file is long. Hidden parts were checked all the way through.' });
}

// ---- Word ---------------------------------------------------------------------------------------------------------

async function checkDocument(zip, allow) {
  const findings = [];
  if (!zip.names.includes('word/document.xml')) throw Object.assign(new Error('It has no document inside.'), { unreadable: true });
  let deleted = 0;
  let deletedText = '';
  let inserted = 0;
  let hiddenText = '';
  let blackText = '';
  let shown = '';
  for (const p of zip.names.filter((x) => /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(x))) {
    const xml = plain(await zip.text(p));
    for (const m of xml.matchAll(/<(del|moveFrom)\s[^>]*>([\s\S]*?)<\/\1>/g)) {
      const t = [...m[2].matchAll(/<(?:delText|t)(?:\s[^>]*)?>([^<]*)</g)].map((x) => unxml(x[1])).join('');
      if (!t.trim()) continue;
      deleted += 1;
      deletedText += `${t} `;
    }
    inserted += [...xml.matchAll(/<(?:ins|moveTo)\s[^>]*[^/]>\s*<r[\s>]/g)].length;
    for (const m of xml.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)) {
      for (const k of m[1].matchAll(/<r(?:\s[^>]*)?>([\s\S]*?)<\/r>/g)) {
        const t = texts(k[1]);
        if (!t) continue;
        const pr = /<rPr(?:\s[^>]*)?>([\s\S]*?)<\/rPr>/.exec(k[1])?.[1] ?? '';
        const vanish = /<vanish(\s[^>]*)?\/?>/.exec(pr);
        const hidden = vanish && !/"(?:0|false|off)"/.test(vanish[1] ?? '');
        const dark = /<highlight\s[^>]*"black"/.test(pr) || /<shd\s[^>]*[a-z]:fill="(?:000000|0D0D0D|black)"/i.test(pr);
        const pale = /<color\s[^>]*[a-z]:val="(?:F[0-9A-F]){3}"/i.test(pr);
        if (hidden) hiddenText += `${t} `;
        else if (dark && !pale) blackText += `${t} `;
        else shown += t;
      }
      shown += '\n';
    }
  }
  if (blackText.trim()) findings.push({ level: 'stop', id: 'blacked-out', title: 'Blacked-out text can still be read', detail: `Copying it shows the words: “${short(blackText)}”.${holds(blackText, allow)}` });
  if (deleted) findings.push({ level: 'stop', id: 'deleted', title: `${n(deleted, 'deleted passage')} still in the file`, detail: `Tracked changes keep them. The first reads: “${short(deletedText)}”.${holds(deletedText, allow)}` });
  else if (inserted) findings.push({ level: 'stop', id: 'inserted', title: `${n(inserted, 'tracked change')} not accepted`, detail: 'The reader would see who changed what. Accept the changes and save again.' });
  if (hiddenText.trim()) findings.push({ level: 'stop', id: 'hidden-text', title: 'Hidden text', detail: `It reads: “${short(hiddenText)}”.${holds(hiddenText, allow)}` });
  const comments = plain(await zip.text('word/comments.xml'));
  const count = [...comments.matchAll(/<comment\s/g)].length;
  if (count) findings.push({ level: 'stop', id: 'comments', title: n(count, 'comment'), detail: `The first reads: “${short(texts(comments), 80)}”.${holds(texts(comments), allow)}` });
  const embedded = zip.names.filter((p) => /^word\/embeddings\/[^/]+$/.test(p)).length;
  if (embedded) findings.push({ level: 'stop', id: 'embedded', title: `${n(embedded, 'file')} embedded inside`, detail: 'A chart pasted from Excel often carries its whole workbook.' });
  if (zip.names.some((p) => /vbaProject\.bin$/i.test(p))) findings.push({ level: 'look', id: 'macro', title: 'The document has macros', detail: 'Macros aren’t read by this check.' });
  visiblePersonal(shown, allow, findings, 'the text');
  await authorNote(zip, findings);
  return { read: 'the whole document', findings, clean: [] };
}

// ---- Any file -----------------------------------------------------------------------------------------------------

const FIX = {
  xlsx: 'Send the visible cells as CSV, or fix the workbook in Excel and add it again.',
  docx: 'In Word, use File > Info > Inspect Document, save, and add it again.',
  pdf: 'Remove it with a real redaction tool, or go back to the original document, and add the file again.',
  other: 'Save it as Excel, Word, PDF or CSV and add it again.',
};

/**
 * Check one file.
 * @param bytes  Uint8Array
 * @param allow  strings that aren't a finding (the requester, the organisation), as in findPersonal
 * @returns { name, type, size, read, findings: [{ level, id, title, detail }], clean: [{ name, rows, text }], fix, blocked }
 */
export async function checkFile(name, bytes, { allow = [] } = {}) {
  const file = String(name ?? 'file');
  const ext = /\.([a-z0-9]+)$/i.exec(file)?.[1]?.toLowerCase() ?? '';
  const done = (type, r) => {
    // worst first, and a whole hidden sheet before a column
    const rank = (f) => (f.id === 'hidden-sheet' ? -1 : { stop: 0, look: 1, note: 2 }[f.level]);
    const findings = [...r.findings].sort((a, b) => rank(a) - rank(b));
    return { name: file, type, size: bytes.length, read: r.read ?? null, findings, clean: r.clean ?? [], fix: FIX[type] ?? FIX.other, blocked: findings.some((f) => f.level === 'stop') };
  };
  const unread = (type, why) => done(type, { findings: [{ level: 'stop', id: 'unread', title: 'This file couldn’t be checked', detail: why }] });

  if (!bytes.length) return unread('other', 'It is empty.');
  if (bytes.length > MAX_BYTES) return unread('other', 'It is bigger than 10 MB.');
  const head = String.fromCharCode(...bytes.subarray(0, 1024));
  try {
    // what the file is comes from its contents, not its name
    if (head.startsWith('PK\u0003\u0004')) {
      const zip = openZip(bytes);
      if (zip.names.includes('xl/workbook.xml')) return done('xlsx', await checkWorkbook(zip, file, allow));
      if (zip.names.includes('word/document.xml')) return done('docx', await checkDocument(zip, allow));
      return unread('other', 'Only Excel, Word, PDF, CSV and text files are read.');
    }
    if (head.includes('%PDF-')) {
      const r = await checkPdf(bytes);
      visiblePersonal(r.text, allow, r.findings, 'the text');
      for (const f of r.findings) if (f.hidden) f.detail += holds(f.hidden, allow);
      return done('pdf', { ...r, findings: r.findings.map(({ hidden, ...f }) => f) });
    }
    if (head.startsWith('\u00d0\u00cf\u0011\u00e0')) return unread('other', 'It is an old Office file (.xls, .doc) or locked with a password. Save it as .xlsx or .docx without a password.');
    if (['csv', 'txt'].includes(ext) && !bytes.subarray(0, 4096).includes(0)) {
      const text = new TextDecoder().decode(bytes);
      const findings = [];
      visiblePersonal(text, allow, findings, 'the file');
      return done('csv', { read: n(text.split(/\r?\n/).filter((l) => l.trim()).length, 'line'), findings });
    }
    return unread('other', 'Only Excel, Word, PDF, CSV and text files are read.');
  } catch (e) {
    return unread('other', e?.unreadable ? e.message : 'It couldn’t be opened. It may be damaged.');
  }
}

/** The file records a send may carry, checked again on the server: only files the check read and didn't stop. */
export function cleanFiles(files) {
  const bad = (m) => { throw Object.assign(new Error(m), { user: true }); };
  if (files === undefined || files === null) return [];
  if (!Array.isArray(files) || files.length > MAX_FILES) bad(`Send at most ${MAX_FILES} files.`);
  return files.map((f) => {
    const name = String(f?.name ?? '').replace(/[\u0000-\u001f\\/]/g, ' ').trim().slice(0, 140);
    if (!name || !/^[0-9a-f]{64}$/.test(String(f?.sha256 ?? ''))) bad('A file is missing its check. Add it again.');
    if (f.blocked !== false) bad(`${name} has something hidden in it, so it wasn't sent.`);
    const temp = f.temp == null ? null : String(f.temp);
    if (temp !== null && !/^[A-Za-z0-9_.:-]{1,200}$/.test(temp)) bad(`${name} didn't upload. Add it again.`);
    return { name, sha256: f.sha256, temp };
  });
}

const stem = (t) => String(t).replace(/\.[a-z0-9]{2,5}$/i, '').trim().toLowerCase();
/** What was released, with the files that went: a sent file replaces the earlier entry of the same name. */
export function withFiles(documents, files) {
  const sent = new Set(files.map((f) => stem(f.name)));
  return [...files.map((f) => ({ title: f.name })), ...(documents ?? []).filter((d) => d.url || !sent.has(stem(d.title ?? d)))].slice(0, 20);
}

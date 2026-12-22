// The demo's spreadsheet with something hidden in it: ui/public/sample-register.xlsx, "Consultancy contracts 2025
// register.xlsx" in the Wrenmouth demo. Fourteen contracts to release, a hidden column with the day rates the council
// withheld, and a hidden sheet of staff contacts. Every company and person is invented; the phone numbers are from
// Ofcom's range for drama (07700 900000 to 900999) and .example addresses can't exist.
// Run: node scripts/make-sample-register.mjs
import { writeFileSync } from 'node:fs';
import { makeZip } from './zip-write.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const col = (i) => String.fromCharCode(65 + i);
const serial = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
const cell = (v, r, c, bold) => {
  const ref = `${col(c)}${r}`;
  if (v?.date) return `<c r="${ref}" s="1"><v>${serial(v.date)}</v></c>`;
  if (typeof v === 'number') return `<c r="${ref}" s="2"><v>${v}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${bold ? ' s="3"' : ''}><is><t>${esc(v)}</t></is></c>`;
};
const sheet = (rows, widths, hide = []) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${hide.includes(i) ? ' hidden="1"' : ''}/>`).join('')}</cols><sheetData>${rows.map((row, i) => `<row r="${i + 1}">${row.map((v, c) => cell(v, i + 1, c, i === 0)).join('')}</row>`).join('')}</sheetData></worksheet>`;

const d = (date) => ({ date });
const register = [
  ['Supplier', 'Purpose', 'Start', 'End', 'Contract value (£)', 'Day rate (£), withheld s.43(2)'],
  ['Alder & Finch Advisory', 'Adult social care review', d('2025-01-13'), d('2025-06-30'), 84000, 780],
  ['Brightwater Planning', 'Local plan evidence base', d('2025-01-27'), d('2025-12-19'), 126500, 690],
  ['Calder Digital', 'Website accessibility audit', d('2025-02-03'), d('2025-03-28'), 18750, 625],
  ['Dunmore Associates', 'Highways asset survey', d('2025-02-17'), d('2025-08-29'), 97200, 540],
  ['Eastgate Actuarial', 'Pension fund valuation support', d('2025-03-03'), d('2025-09-30'), 62000, 1150],
  ['Fernhill Consulting', 'Housing repairs process review', d('2025-03-10'), d('2025-07-11'), 45600, 760],
  ['Greyfriars Transport', 'Bus network modelling', d('2025-04-07'), d('2025-11-28'), 71400, 595],
  ['Harrow Lane Research', 'Resident survey 2025', d('2025-04-14'), d('2025-06-27'), 23900, 475],
  ['Inkwell Procurement', 'Waste contract re-tender', d('2025-05-06'), d('2026-01-30'), 138000, 920],
  ['Juniper Energy Partners', 'Civic centre heat study', d('2025-05-19'), d('2025-08-15'), 31250, 625],
  ['Kestrel Risk', 'Flood risk assessment', d('2025-06-02'), d('2025-10-31'), 54800, 685],
  ['Larkfield People', 'Senior pay benchmarking', d('2025-07-07'), d('2025-09-12'), 19600, 700],
  ['Mossbank Property', 'Office estate options', d('2025-08-11'), d('2025-12-12'), 48300, 805],
  ['Northwold Learning', 'School places forecast', d('2025-09-08'), d('2025-12-05'), 27400, 548],
];
const first = ['Aisha', 'Ben', 'Carys', 'Dev', 'Elin', 'Femi', 'Grace', 'Hugh', 'Imani', 'Jonah', 'Keira', 'Liam'];
const last = ['Marlowe', 'Okoro', 'Pryce', 'Quill', 'Rahman', 'Stokes'];
const team = ['Procurement', 'Finance', 'Highways', 'Housing', 'Planning', 'Legal'];
const contacts = [['Name', 'Team', 'Mobile', 'Email']];
for (let i = 0; i < 36; i++) {
  const f = first[i % 12];
  const l = last[(i * 5 + Math.floor(i / 12)) % 6];
  contacts.push([`${f} ${l}`, team[i % 6], `07700 900${String(500 + i * 3)}`, `${f}.${l}${i > 11 ? i : ''}@wrenmouth.example`.toLowerCase()]);
}

const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const files = {
  '[Content_Types].xml': `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${ct}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/></Types>`,
  '_rels/.rels': `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml': `${x}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Register" sheetId="1" r:id="rId1"/><sheet name="Staff contacts" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml': `${x}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
  'xl/worksheets/sheet1.xml': sheet(register, [28, 34, 12, 12, 18, 28], [5]),
  'xl/worksheets/sheet2.xml': sheet(contacts, [22, 16, 16, 34]),
};
const out = new URL('../ui/public/sample-register.xlsx', import.meta.url);
writeFileSync(out, makeZip(files));
console.log(`${register.length - 1} contracts, ${contacts.length - 1} hidden contacts`);

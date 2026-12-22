import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { makeZip } from '../scripts/zip-write.mjs';
import { checkFile, cleanFiles, withFiles, MAX_BYTES } from '../src/engine/filecheck.js';
import { inflate } from '../src/engine/zip.js';

const ids = (r) => r.findings.map((f) => f.id);
const of = (r, id) => r.findings.find((f) => f.id === id);
const check = (name, body, opts) => checkFile(name, typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body), opts);

// ---- workbooks
const book = ({ sheets, extra = {}, styles = '', wb = '', prefix = '' }) => {
  const p = prefix ? `${prefix}:` : '';
  return makeZip({
    'xl/workbook.xml': `<${p}workbook>${wb}<${p}sheets>${sheets.map((s, i) => `<${p}sheet name="${s.name}" sheetId="${i + 1}"${s.state ? ` state="${s.state}"` : ''} r:id="rId${i + 1}"/>`).join('')}</${p}sheets></${p}workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships>${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="x" Target="worksheets/s${i + 1}.xml"/>`).join('')}</Relationships>`,
    ...(styles ? { 'xl/styles.xml': styles } : {}),
    ...Object.fromEntries(sheets.map((s, i) => [`xl/worksheets/s${i + 1}.xml`, s.xml])),
    ...extra,
  });
};
const t = (ref, v) => `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
const plainSheet = `<worksheet><sheetData><row r="1">${t('A1', 'Street')}${t('B1', 'Fines')}</row><row r="2">${t('A2', 'High Street')}<c r="B2"><v>120</v></c></row></sheetData></worksheet>`;

test("the demo's register: the hidden sheet and column are found, and the clean copy holds only what shows", async () => {
  const r = await check('Consultancy contracts 2025 register.xlsx', readFileSync(new URL('../ui/public/sample-register.xlsx', import.meta.url)));
  assert.equal(r.blocked, true);
  assert.match(of(r, 'hidden-sheet').title, /Staff contacts.*37 rows/);
  assert.match(of(r, 'hidden-sheet').detail, /36 phone numbers and 36 email addresses/);
  assert.match(of(r, 'hidden-columns').detail, /Column F \(“Day rate/);
  assert.doesNotMatch(of(r, 'hidden-columns').detail, /phone/, 'day rates under one another are not a phone number');
  assert.equal(r.clean.length, 1);
  assert.equal(r.clean[0].name, 'Consultancy contracts 2025 register.csv');
  const lines = r.clean[0].text.split('\r\n');
  assert.equal(lines.length, 15);
  assert.equal(lines[1], 'Alder & Finch Advisory,Adult social care review,2025-01-13,2025-06-30,84000');
  assert.doesNotMatch(r.clean[0].text, /07700|@|Day rate/);
  const again = await check(r.clean[0].name, r.clean[0].text);
  assert.deepEqual([again.blocked, again.findings], [false, []]);
});

test('a workbook with nothing hidden is not stopped, whatever prefix its tags use', async () => {
  for (const prefix of ['', 'x']) {
    const r = await check('a.xlsx', book({ prefix, sheets: [{ name: 'Fines', xml: plainSheet }] }));
    assert.deepEqual([r.type, r.blocked, r.findings, r.read], ['xlsx', false, [], '1 sheet']);
  }
});

test('very hidden sheets, hidden rows, zero-width columns, pivot data, comments and embedded files each stop the file', async () => {
  const xml = `<worksheet><cols><col min="3" max="3" width="0"/></cols><sheetData><row r="1">${t('A1', 'Street')}${t('C1', 'Badge')}</row><row r="2" hidden="1">${t('A2', 'Low Lane')}</row><row r="3" hidden="1"/></sheetData></worksheet>`;
  const r = await check('a.xlsx', book({
    sheets: [{ name: 'Fines', xml }, { name: 'Raw', state: 'veryHidden', xml: plainSheet }],
    extra: {
      'xl/pivotCache/pivotCacheRecords1.xml': '<pivotCacheRecords><r><x v="0"/></r><r><x v="1"/></r></pivotCacheRecords>',
      'xl/pivotCache/pivotCacheDefinition1.xml': '<d><s v="pat.lee@example.com"/></d>',
      'xl/comments1.xml': '<comments><commentList><comment ref="A1"><text><t>Check with legal first</t></text></comment></commentList></comments>',
      'xl/externalLinks/externalLink1.xml': '<e><v>12</v></e>',
      'xl/embeddings/oleObject1.bin': 'x',
    },
  }));
  assert.deepEqual(new Set(ids(r)), new Set(['hidden-sheet', 'hidden-rows', 'hidden-columns', 'pivot', 'comments', 'links', 'embedded']));
  assert.match(of(r, 'hidden-rows').title, /^1 hidden row /, 'an empty hidden row holds nothing');
  assert.match(of(r, 'pivot').title, /2 rows/);
  assert.match(of(r, 'pivot').detail, /1 email address/);
  assert.equal(r.clean[0].text, 'Street');
});

test('the clean copy keeps dates as dates, doesn\'t run formulas and quotes commas', async () => {
  const styles = '<styleSheet><numFmts><numFmt numFmtId="170" formatCode="[$-809]dd mmmm yyyy"/><numFmt numFmtId="171" formatCode="&quot;days&quot; 0"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="170"/><xf numFmtId="171"/><xf numFmtId="22"/><xf numFmtId="20"/></cellXfs></styleSheet>';
  const xml = `<worksheet><sheetData><row r="1"><c r="A1" s="1"><v>45670</v></c><c r="B1" s="2"><v>45670</v></c><c r="C1" s="3"><v>45670.5</v></c><c r="D1" s="4"><v>0.25</v></c>${t('E1', '=HYPERLINK(1)')}${t('F1', 'Smith, Lee')}<c r="G1"><v>-5</v></c><c r="H1"><v>0.30000000000000004</v></c><c r="I1" t="b"><v>1</v></c></row></sheetData></worksheet>`;
  const r = await check('a.xlsx', book({ styles, sheets: [{ name: 'S', xml }] }));
  assert.equal(r.clean[0].text, `2025-01-13,45670,2025-01-13 12:00,06:00,'=HYPERLINK(1),"Smith, Lee",-5,0.3,TRUE`);
  const mac = await check('a.xlsx', book({ styles, wb: '<workbookPr date1904="1"/>', sheets: [{ name: 'S', xml: '<worksheet><sheetData><row><c s="1"><v>44208</v></c></row></sheetData></worksheet>' }] }));
  assert.equal(mac.clean[0].text, '2025-01-13');
});

test('personal details in plain sight ask the officer to look, and the requester\'s own don\'t count', async () => {
  const xml = `<worksheet><sheetData><row>${t('A1', 'jess@example.com')}</row></sheetData></worksheet>`;
  const r = await check('a.xlsx', book({ sheets: [{ name: 'S', xml }] }));
  assert.equal(r.blocked, false);
  assert.equal(of(r, 'personal').level, 'look');
  assert.deepEqual((await check('a.xlsx', book({ sheets: [{ name: 'S', xml }] }), { allow: ['jess@example.com'] })).findings, []);
});

// ---- Word
const doc = (body, extra = {}) => makeZip({ 'word/document.xml': `<w:document><w:body>${body}</w:body></w:document>`, ...extra });
const run = (text, pr = '') => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t>${text}</w:t></w:r>`;

test('Word: blacked-out words, deleted passages, hidden text, comments and embedded workbooks', async () => {
  const r = await check('a.docx', doc(
    `<w:p>${run('Signed by ')}${run('Helen Marsh', '<w:highlight w:val="black"/>')}</w:p><w:p><w:del w:id="1" w:author="B"><w:r><w:delText>the cost was a mistake</w:delText></w:r></w:del>${run('internal only', '<w:vanish/>')}</w:p>`,
    { 'word/comments.xml': '<w:comments><w:comment w:id="0"><w:p><w:r><w:t>Can we say this?</w:t></w:r></w:p></w:comment></w:comments>', 'word/embeddings/Microsoft_Excel_Sheet1.xlsx': 'x', 'docProps/core.xml': '<cp:coreProperties><dc:creator>Priya Shah</dc:creator></cp:coreProperties>' },
  ));
  assert.deepEqual(new Set(ids(r)), new Set(['blacked-out', 'deleted', 'hidden-text', 'comments', 'embedded', 'author']));
  assert.match(of(r, 'blacked-out').detail, /Helen Marsh/);
  assert.match(of(r, 'deleted').detail, /the cost was a mistake/);
  assert.equal(of(r, 'author').level, 'note');
});

test('Word: a plain letter, white-on-black headings and switched-off hiding are fine', async () => {
  const r = await check('a.docx', doc(`<w:p>${run('Heading', '<w:shd w:val="clear" w:fill="000000"/><w:color w:val="FFFFFF"/>')}${run('Body', '<w:vanish w:val="0"/>')}</w:p>`));
  assert.deepEqual([r.type, r.blocked, r.findings], ['docx', false, []]);
});

// ---- PDF
const pdf = (content, { page = '', objs = '', root = '', deflate = false, trailer = '' } = {}) => {
  const data = deflate ? deflateSync(Buffer.from(content, 'latin1')).toString('latin1') : content;
  return Buffer.from(`%PDF-1.7
1 0 obj <</Type/Catalog/Pages 2 0 R ${root}>> endobj
2 0 obj <</Type/Pages/Kids[3 0 R]/Count 1/Resources<</Font<</F1 5 0 R>>/ExtGState<</Half<</ca 0.4>>>>>>>> endobj
3 0 obj <</Type/Page/Parent 2 0 R/Contents 4 0 R ${page}>> endobj
4 0 obj <</Length ${data.length}${deflate ? '/Filter/FlateDecode' : ''}>> stream
${data}
endstream endobj
5 0 obj <</Type/Font/Subtype/Type1/BaseFont/Helvetica>> endobj
${objs}
trailer <</Root 1 0 R ${trailer}>>
%%EOF`, 'latin1');
};
const words = 'BT /F1 10 Tf 100 700 Td (Paid to Helen Marsh in May) Tj ET\n';
// Helvetica without widths counts as half an em a letter, so "Helen Marsh" runs from x=140 to 195
const black = '0 g 139 697 57 12 re f\n';

test('PDF: words under a box drawn over them are found, packed or not', async () => {
  for (const deflate of [false, true]) {
    const r = await check('a.pdf', pdf(words + black, { deflate }));
    assert.equal(r.blocked, true);
    assert.match(of(r, 'covered').title, /on page 1/);
    assert.match(of(r, 'covered').detail, /“Helen Marsh”/);
  }
});

test('PDF: a box behind the words, a see-through one, one beside them or one clipped away covers nothing', async () => {
  for (const c of [black + words, `${words}/Half gs ${black}`, `${words}0 g 300 697 57 12 re f`, `${words}q 0 0 10 10 re W n ${black} Q`]) {
    const r = await check('a.pdf', pdf(c));
    assert.deepEqual([r.type, r.blocked, r.findings], ['pdf', false, []], c);
  }
});

test('PDF: a box moved by the page\'s own coordinates still counts', async () => {
  const r = await check('a.pdf', pdf(`${words}q 1 0 0 -1 0 792 cm 0 g 139 83 57 12 re f Q`));
  assert.equal(r.blocked, true);
});

test('PDF: unapplied redactions, comments, attached files, hidden layers and boxes added as comments', async () => {
  const r = await check('a.pdf', pdf(words, {
    page: '/Annots[6 0 R 7 0 R 8 0 R]',
    root: '/OCProperties<</D<</OFF[9 0 R]>>>>',
    objs: '6 0 obj <</Type/Annot/Subtype/Redact/Rect[0 0 1 1]>> endobj\n7 0 obj <</Type/Annot/Subtype/Text/Contents(Do not release \\(yet\\))>> endobj\n8 0 obj <</Type/Annot/Subtype/Square/IC[0 0 0]/Rect[139 697 196 709]>> endobj\n9 0 obj <</Type/OCG>> endobj\n10 0 obj <</Type/Filespec/F(raw.xlsx)/EF<</F 4 0 R>>>> endobj',
  }));
  assert.deepEqual(new Set(ids(r)), new Set(['covered', 'marked', 'comments', 'embedded', 'layers']));
  assert.match(of(r, 'comments').detail, /Do not release \(yet\)/);
  assert.match(of(r, 'embedded').detail, /raw\.xlsx/);
});

test('PDF: invisible text and an earlier version ask for a look; a locked file is not sent', async () => {
  const r = await check('a.pdf', pdf(`BT 3 Tr /F1 10 Tf 10 10 Td (scanned) Tj ET`, { objs: '5 0 obj <</Type/Font/Subtype/Type1/BaseFont/Times>> endobj' }));
  assert.deepEqual([r.blocked, new Set(ids(r))], [false, new Set(['invisible', 'versions'])]);
  const locked = await check('a.pdf', pdf(words, { trailer: '/Encrypt 9 0 R' }));
  assert.equal(locked.blocked, true);
  assert.match(locked.findings[0].detail, /locked/);
});

// ---- anything else
test('what the check can\'t read is not sent, and it never throws', async () => {
  const cases = {
    'a.xlsx': 'not a workbook',
    'old.xls': Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]),
    'a.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    'cut.xlsx': book({ sheets: [{ name: 'S', xml: plainSheet }] }).subarray(0, 300),
    'a.zip': makeZip({ 'x.txt': 'hi' }),
    'broken.pdf': '%PDF-1.7 nothing here',
    'empty.csv': '',
    'big.csv': new Uint8Array(MAX_BYTES + 1),
  };
  for (const [name, body] of Object.entries(cases)) {
    const r = await check(name, body);
    assert.deepEqual([r.blocked, ids(r)], [true, ['unread']], name);
  }
});

test('a small file that unpacks into a huge one is stopped while unpacking', async () => {
  await assert.rejects(inflate(deflateSync(Buffer.alloc(5_000_000)), 'deflate', 1_000_000), /unpacks to more/);
});

test('the server takes only files the check read and didn\'t stop', () => {
  const ok = { name: 'a.csv', sha256: 'a'.repeat(64), blocked: false, temp: 'temp1' };
  assert.deepEqual(cleanFiles([ok]), [{ name: 'a.csv', sha256: 'a'.repeat(64), temp: 'temp1' }]);
  assert.deepEqual(cleanFiles(undefined), []);
  for (const f of [{ ...ok, blocked: true }, { ...ok, blocked: undefined }, { ...ok, sha256: 'x' }, { ...ok, name: '' }, { ...ok, temp: '../x' }, null]) assert.throws(() => cleanFiles([f]), { user: true });
  assert.throws(() => cleanFiles(Array(6).fill(ok)), /at most 5/);
  assert.deepEqual(withFiles([{ title: 'Register.xlsx' }, { title: 'Notes.pdf' }], [{ name: 'Register.csv' }]), [{ title: 'Register.csv' }, { title: 'Notes.pdf' }]);
});

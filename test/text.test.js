import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concepts, yearsIn, formatYears, highlight, stem, bigrams } from '../src/engine/text.js';

const cs = (t) => concepts(t).map((c) => c.c);

test('boilerplate and stop words drop out', () => {
  assert.deepEqual(cs('Dear Sir, under the Freedom of Information Act please provide a breakdown of the number of'), []);
});

test('synonyms and stems join different wordings of one subject', () => {
  assert.deepEqual(cs('consultancy spending'), cs('consultants costs'));
  assert.deepEqual(cs('interpreters'), cs('translation'));
  assert.equal(stem('libraries'), 'library');
  assert.equal(stem('addresses'), 'address');
  assert.equal(stem('analysis'), 'analysis');
});

test('phrases become one concept, so different words for the same thing match', () => {
  for (const t of ['penalty charge notices', 'parking fines', 'parking tickets', 'PCNs']) assert.deepEqual(cs(t), ['pcn'], t);
  for (const t of ['ransomware', 'cyber attacks', 'cyber-incidents']) assert.deepEqual(cs(t), ['cyberattack'], t);
  for (const t of ['ChatGPT', 'Copilot', 'generative AI']) assert.deepEqual(cs(t), ['ai'], t);
  for (const t of ['empty residential properties', 'empty homes', 'vacant dwellings']) assert.deepEqual(cs(t), ['emptyhomes'], t);
  assert.deepEqual(cs('NDAs'), cs('settlement agreements'));
});

test('money symbols count as spend', () => {
  assert.ok(cs('paid over £100,000').includes('spend'));
});

test('years: calendar, financial and ranges, kept apart', () => {
  assert.deepEqual(yearsIn('in 2025'), ['2025']);
  assert.deepEqual(yearsIn('in 2024/25'), ['2024/25']);
  assert.deepEqual(yearsIn('in 2024-25'), ['2024/25']);
  assert.deepEqual(yearsIn('in 2024/2025'), ['2024/25']);
  assert.deepEqual(yearsIn('from 2020 to 2024'), ['2020', '2021', '2022', '2023', '2024']);
  assert.deepEqual(yearsIn('2021-2025'), ['2021', '2022', '2023', '2024', '2025']);
  assert.deepEqual(yearsIn('£100,000'), []);
  assert.deepEqual(yearsIn('last year'), []);
});

test('formatYears reads like a person wrote it', () => {
  assert.equal(formatYears(['2021', '2022', '2023', '2024', '2025']), '2021–2025');
  assert.equal(formatYears(['2024', '2025']), '2024 and 2025');
  assert.equal(formatYears(['2023/24', '2024/25']), '2023/24 and 2024/25');
  assert.equal(formatYears(['2019', '2021', '2023']), '2019, 2021 and 2023');
  assert.equal(formatYears([]), '');
});

test('highlight marks the matched words in the original text', () => {
  const segs = highlight('Councillors’ allowances and Café parking fines', ['councillor', 'allowance', 'pcn']);
  assert.deepEqual(segs.filter((s) => s.hit).map((s) => s.t), ['Councillors’', 'allowances', 'parking fines']);
  assert.equal(segs.map((s) => s.t).join(''), 'Councillors’ allowances and Café parking fines');
  assert.deepEqual(highlight('nothing here', ['pcn']), [{ t: 'nothing here', hit: false }]);
});

test('bigrams pair neighbouring concepts', () => {
  assert.ok(bigrams(concepts('consultant contracts signed')).has('consultant contract'));
});

test('case references are read as references, not as years', async () => {
  const { refsIn, yearsIn } = await import('../src/engine/text.js');
  assert.deepEqual(refsIn('the planning application 2025/1375/P'), ['20251375p']);
  assert.deepEqual(yearsIn('the planning application 2025/1375/P'), []);
  assert.deepEqual(refsIn('follow on to CAM12873, PCN CU72212755'), ['cu72212755']);
  assert.deepEqual(refsIn('spending 2020-2024 and 2024/25'), []);
});

test('lettered case numbers and the years in Act names are not periods', async () => {
  const { refsIn, yearsIn } = await import('../src/engine/text.js');
  assert.deepEqual(refsIn('HMO licence HMOAA/23/67946'), ['hmoaa2367946']);
  assert.deepEqual(yearsIn('HMO licence HMOAA/23/67946'), []);
  assert.deepEqual(yearsIn('enforcement file ENF/0673/21'), []);
  assert.deepEqual(yearsIn('Housing Act 2004 improvement notices served in 2023'), ['2023']);
  assert.deepEqual(yearsIn('Children Act 1989 section 17 spend 2024/25'), ['2024/25']);
  assert.deepEqual(yearsIn('Licensing Regulations 2018'), []);
});

test('months are read from the ways recurring data requests name them', async () => {
  const { monthsIn, formatYears } = await import('../src/engine/text.js');
  assert.deepEqual(monthsIn('the data to cover the period from October 24 to December 24'), ['2024-10', '2024-11', '2024-12']);
  assert.equal(formatYears(monthsIn('For the period July to December 2024 inclusive')), 'Jul–Dec 2024');
  assert.equal(formatYears(monthsIn('vacancies between 1 August 2024 and 6 May 2026 inclusive')), 'Aug 2024–May 2026');
  assert.equal(formatYears(monthsIn('Date range: 01/03/24 to 31/03/24')), 'Mar 2024');
  assert.equal(formatYears(monthsIn('for the month of October2024.')), 'Oct 2024');
  assert.equal(formatYears(monthsIn('November 2023 to February 2024')), 'Nov 2023–Feb 2024');
  // dates that only say when a request arrived are not the period asked about
  assert.deepEqual(monthsIn('my request received in April 2024: the same for January 2024 to March 2024'), ['2024-01', '2024-02', '2024-03']);
  assert.deepEqual(monthsIn('[On 19 June 2025 you clarified your request] for the calendar month April 2025'), ['2025-04']);
  assert.deepEqual(monthsIn('Parking fines 2024'), []);
  assert.equal(formatYears(['2024', '2025']), '2024 and 2025');
});

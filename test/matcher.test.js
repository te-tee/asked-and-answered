import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, findMatches, periodOf, kindOf, whySentence, THRESHOLDS } from '../src/engine/matcher.js';
import { scenarioRequests } from '../src/seed/scenario.js';

const TODAY = '2026-12-16';
// as the loader does: rows marked to publish are on the disclosure log
const all = scenarioRequests(TODAY).map((r) => ({ ...r, key: r.id, published: r.publish ? { url: `log/${r.id}` } : null }));
const index = buildIndex(all);
const earlier = (q) => (d) => d.received < q.received;
const top = (id, opts = {}) => {
  const q = index.byKey.get(id);
  return findMatches(index, q, { filter: earlier(q), ...opts });
};

test('the demo request finds the spring answer as the same question', () => {
  const [m] = top('O01');
  assert.equal(m.key, 'P05');
  assert.equal(m.kind, 'same');
  assert.equal(m.label, 'Answered before');
  assert.equal(m.period, 'same');
  assert.deepEqual(m.yearsAsked, ['2025']);
  assert.ok(m.sharedConcepts.includes('consultant') && m.sharedConcepts.includes('contract'));
  assert.ok(m.wordsInRequest.includes('consultant') && m.wordsInMatch.includes('consultancy'));
  assert.ok(m.titleMarks.some((s) => s.hit && s.t === 'Consultancy'));
  assert.equal(m.release.outcome, 'part-released');
  assert.match(whySentence(m), /^P05 shares .*"consultancy".* Both ask about 2025\.$/);
});

test('true repeats match as the same question', () => {
  const pairs = [
    ['P02', 'P01'], ['P04', 'P03'], ['P07', 'P06'], ['P08', 'P06'], ['P11', 'P10'], ['P15', 'P14'], ['P17', 'P16'],
    ['P23', 'P22'], ['P25', 'P24'], ['P29', 'P28'], ['P36', 'P35'], ['P39', 'P38'], ['P40', 'P38'], ['P42', 'P41'],
    ['P43', 'P41'], ['P45', 'P44'], ['O03', 'P16'], ['O03', 'P17'], ['O04', 'P09'], ['O05', 'P21'], ['O07', 'P44'],
  ];
  for (const [q, d] of pairs) {
    const m = top(q, { limit: 10 }).find((x) => x.key === d);
    assert.ok(m, `${q} should match ${d}`);
    assert.equal(m.kind, 'same', `${q} → ${d} is ${m.kind} (${m.score})`);
  }
});

test('the same question for another period is told apart', () => {
  const cases = [['P09', 'P06', 'period'], ['O02', 'P03', 'period'], ['O06', 'P20', 'period'], ['P28', 'P26', 'period'], ['P55', 'P54', 'period'], ['P30', 'P28', 'period']];
  for (const [q, d, kind] of cases) {
    const m = top(q, { limit: 10 }).find((x) => x.key === d);
    assert.ok(m, `${q} should match ${d}`);
    assert.equal(m.kind, kind, `${q} → ${d}`);
  }
  const m = top('O02', { limit: 10 }).find((x) => x.key === 'P03');
  assert.match(whySentence(m), /It covered 2024\/25; this asks about 2025\/26\./);
});

test('a longer range than the earlier answer is a partial match, naming the new years', () => {
  const m = top('R01', { limit: 10 }).find((x) => x.key === 'P10');
  assert.equal(m.kind, 'partial');
  assert.deepEqual(m.yearsCovered, ['2021', '2022', '2023', '2024']);
  assert.deepEqual(m.yearsMissing, ['2025']);
  assert.match(whySentence(m), /covers 2021–2024; 2025 is new\./);
});

test('different subjects do not match as the same question', () => {
  const negatives = [
    ['O08', 'P05'], // a leisure contract is not consultancy contracts
    ['P49', 'P01'], // solicitors are not consultants
    ['P37', 'P19'], // vacancies are not agency spend
    ['P58', 'P14'], // sickness is not salaries
    ['P59', 'P24'], // the mayor's car is not councillor allowances
    ['P31', 'P15'], // gifts register is not salaries
    ['P27', 'P26'], // readings near schools, a narrower question: related at most
    ['O10', 'P33'],
  ];
  for (const [q, d] of negatives) {
    const m = top(q, { limit: 20 }).find((x) => x.key === d);
    if (m) assert.ok(m.kind === 'related' || m.kind === 'period', `${q} → ${d} should not be ${m.kind} (${m.score})`);
  }
  for (const q of ['P47', 'P57', 'P53', 'P60', 'P52']) assert.equal(top(q).filter((m) => m.kind !== 'related').length, 0, q);
});

test('nothing earlier matches the first request on a subject', () => {
  for (const q of ['P01', 'P06', 'P10', 'P16', 'P21', 'P38', 'P41', 'P44']) assert.equal(top(q).filter((m) => m.kind === 'same').length, 0, q);
});

test('matches come best first: same before period before related, then by score', () => {
  const ms = top('O04', { limit: 10 });
  assert.equal(ms[0].key, 'P09');
  const rank = { same: 0, partial: 1, period: 2, related: 3 };
  for (let i = 1; i < ms.length; i++) assert.ok(rank[ms[i - 1].kind] <= rank[ms[i].kind]);
});

test('a query that is not in the index works too, and never matches itself', () => {
  const ms = findMatches(index, { key: 'NEW', title: 'Parking tickets issued in 2025', text: 'How many parking tickets in 2025, by road?' }, { filter: (d) => !d.open });
  assert.equal(ms[0].key, 'P09');
  assert.ok(!top('P05').some((m) => m.key === 'P05'));
});

test('period relation and kinds', () => {
  assert.equal(periodOf([], ['2024']).period, 'unstated');
  assert.equal(periodOf(['2024'], ['2024']).period, 'same');
  assert.equal(periodOf(['2024', '2025'], ['2024']).period, 'partial');
  assert.equal(periodOf(['2025'], ['2024']).period, 'other');
  assert.equal(periodOf(['2024/25'], ['2025']).period, 'other');
  assert.equal(kindOf({ score: THRESHOLDS.same, period: 'unstated' }), 'same');
  assert.equal(kindOf({ score: THRESHOLDS.same, period: 'partial' }), 'partial');
  assert.equal(kindOf({ score: 0.45, period: 'other' }), 'period');
  assert.equal(kindOf({ score: 0.3, period: 'other' }), 'related');
  assert.equal(kindOf({ score: 0.1, period: 'same' }), null);
});

test('titles naming different planning applications are only related, and the same one still matches', () => {
  const index = buildIndex([
    { key: 'A', title: 'objections to planning application 2024/0030/P' },
    { key: 'B', title: 'objections to planning application 2025/1375/P' },
  ]);
  const hits = findMatches(index, { key: 'Q', title: 'objections to planning application 2024/0030P' }, { limit: 5 });
  const kind = Object.fromEntries(hits.map((h) => [h.key ?? h.item?.key ?? h.d?.key, h.kind]));
  assert.equal(kind.A, 'same');
  assert.equal(kind.B, 'related');
});

test('one shared title word is only related; a shared phrase or near-identical titles still count', () => {
  const idx = buildIndex([
    { key: 'A', title: 'Residential parking permits issued' },
    { key: 'B', title: 'Housing allocations policy and waiting list' },
    { key: 'C', title: 'Parking fines issued in 2024' },
    { key: 'D', title: 'Potholes' },
    { key: 'E', title: 'Library opening hours' },
    { key: 'F', title: 'planning application data' },
  ]);
  const kind = (title) => Object.fromEntries(findMatches(idx, { key: 'Q', title }, { limit: 6 }).map((m) => [m.key, m.kind]));
  assert.equal(kind('Housing information')['B'], 'related', 'one broad shared word');
  assert.equal(kind('Number of parking tickets in 2024')['C'], 'same', '"parking tickets" and "parking fines" are one phrase, two words');
  assert.equal(kind('Potholes')['D'], 'same', 'identical titles');
  assert.equal(kind('objections to planning application 2024/0030P')['F'], 'related', 'one case against a general question');
});

test('on a big titles-only log, one common topic word is only related; with request text the text decides', () => {
  const filler = Array.from({ length: 300 }, (_, i) => ({ key: `X${i}`, title: `${i % 7 ? 'Housing repairs' : 'Parking'} case ${i} ${['tree', 'bins', 'school', 'roads', 'staff'][i % 5]} ${i}` }));
  const idx = buildIndex([...filler, { key: 'H1', title: 'Housing Information' }, { key: 'P1', title: 'Potholes' }]);
  const kind = (q) => Object.fromEntries(findMatches(idx, q, { limit: 10 }).map((m) => [m.key, m.kind]));
  assert.equal(kind({ key: 'Q', title: 'Housing data' }).H1, 'related', '"Housing" is in far more than 1 in 100 titles');
  assert.equal(kind({ key: 'Q', title: 'Potholes' }).P1, 'same', 'a rare topic word still counts when the titles are near identical');
  const withText = buildIndex([...filler, { key: 'H1', title: 'Housing Information', text: 'How many households were placed in temporary accommodation in 2024, by month?' }]);
  const k = Object.fromEntries(findMatches(withText, { key: 'Q', title: 'Housing data', text: 'How many households were placed in temporary accommodation in 2024, by month?' }, { limit: 10 }).map((m) => [m.key, m.kind]));
  assert.equal(k.H1, 'same', 'the request text decides');
});
test('an answer that stopped part way through the period is only partly an answer', async () => {
  const { partPeriodIn, asksLatest } = await import('../src/engine/text.js');
  assert.equal(partPeriodIn('412 claims received Jan–Jun 2025'), 'Jan–Jun');
  assert.equal(partPeriodIn('803 claims in 2025 to date'), 'to date');
  assert.equal(partPeriodIn('2,960 incidents so far this year'), 'so far');
  assert.equal(partPeriodIn('Spend from April 2024 to March 2025'), null, 'a whole financial year');
  assert.equal(partPeriodIn('Please send an up to date list'), null);
  assert.equal(partPeriodIn('in so far as the council holds it'), null);
  assert.equal(asksLatest('Please send the latest list'), 'latest');
  const rows = [
    { key: 'A', title: 'Pothole compensation claims 2025', text: 'How many pothole claims in 2025?', received: '2025-08-01', release: { outcome: 'released', summary: '412 claims Jan–Jun 2025' } },
    { key: 'B', title: 'Pothole compensation claims 2025', text: 'How many pothole claims were paid in 2025?', received: '2026-03-01' },
    { key: 'C', title: 'Business rates credit balances', text: 'Please send the business rates credit balances list.', received: '2024-05-01', release: { outcome: 'released', summary: 'List as at May 2024.' } },
    { key: 'D', title: 'Business rates credit balances', text: 'Please send the latest business rates credit balances list.', received: '2026-03-01' },
  ];
  const ix = buildIndex(rows);
  const [a] = findMatches(ix, ix.byKey.get('B'), { filter: (x) => x.key === 'A' });
  assert.equal(a.kind, 'partial');
  assert.equal(a.partPeriod, 'Jan–Jun');
  const [c] = findMatches(ix, ix.byKey.get('D'), { filter: (x) => x.key === 'C' });
  assert.equal(c.kind, 'partial');
  assert.equal(c.stale, 'latest');
});

test('the same query for another month is the same question for another period, not answered before', async () => {
  const { prepare, periodBetween } = await import('../src/engine/matcher.js');
  const ask = (key, month, received) => ({ key, title: 'Prescription items re-run', text: `Please re-run the previous request for prescription items, cost and quantity, for the month of ${month}.`, received, release: { answeredAt: received, outcome: 'released' } });
  const index = buildIndex([ask('A', 'September 2024', '2024-10-20'), ask('B', 'October 2024', '2024-11-20')]);
  const [m] = findMatches(index, prepare(ask('Q', 'November 2024', '2024-12-20')));
  assert.equal(m.kind, 'period');
  assert.equal(m.label, 'Same question, other months');
  assert.match(whySentence(m), /It covered (Sep|Oct) 2024; this asks about Nov 2024\./);
  // the same month asked again is still answered before; an overlap is partly answered
  assert.equal(findMatches(index, prepare(ask('R', 'October 2024', '2024-12-21')))[0].kind, 'same');
  const p = periodBetween({ years: ['2024'], months: ['2024-10', '2024-11'] }, { years: ['2024'], months: ['2024-10'] });
  assert.equal(p.period, 'partial');
  assert.deepEqual(p.missing, ['2024-11']);
  // without months on both sides the years decide, as before
  assert.equal(periodBetween({ years: ['2024'], months: ['2024-11'] }, { years: ['2024'], months: [] }).period, 'same');
});

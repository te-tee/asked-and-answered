#!/usr/bin/env node
// Writes ui/public/sample-disclosure-log.csv: the fictional Wrenmouth history laid out the way councils export their
// FOI logs, so "Try it on your own log" can be shown without a real file. Dates are relative to 16 Dec 2026.
import { writeFileSync } from 'node:fs';
import { PAST, OPEN, ROUND_ROBIN, daysAgo } from '../src/seed/scenario.js';

const TODAY = '2026-12-16';
const dmy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const OUT = { released: 'Information released in full', 'part-released': 'Released in part (exemptions applied)', refused: 'Refused', 'not-held': 'Information not held', 'already-published': 'Already published' };
const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const rows = [['Reference', 'Date received', 'Date of response', 'Outcome', 'Request title']];
let n = 0;
const ref = () => `WCC-FOI-${String(++n).padStart(4, '0')}`;
const all = [
  ...PAST.map(([, , rec, ans, , title, , rel]) => ({ rec, ans, title, outcome: rel?.outcome })),
  ...ROUND_ROBIN.map(([, , rec, , title]) => ({ rec, ans: null, title })),
  ...OPEN.map(([, , rec, , title]) => ({ rec, ans: null, title })),
].sort((a, b) => b.rec - a.rec);
for (const r of all) rows.push([ref(), dmy(daysAgo(TODAY, r.rec)), r.ans != null ? dmy(daysAgo(TODAY, r.ans)) : '', r.ans != null ? OUT[r.outcome] ?? 'Information released in full' : 'Open', r.title]);
writeFileSync(new URL('../ui/public/sample-disclosure-log.csv', import.meta.url), rows.map((r) => r.map(cell).join(',')).join('\n') + '\n');
console.log(`${rows.length - 1} rows`);

#!/usr/bin/env node
// The pre-registered NHS BSA run (docs/proof/PREREGISTRATION-NHSBSA.md): a third body, judged on full text.
//
//   node scripts/proof/replay-nhsbsa.mjs path/to/nhsbsa-foi-log.json            replay and sample to judge
//   node scripts/proof/replay-nhsbsa.mjs path/to/nhsbsa-foi-log.json --judged   also score docs/proof/nhsbsa-judged.csv
//   --sheet=path   where to write the full-text judging sheet (default /tmp/nhsbsa-sheet.csv; not committed)
//
// The log isn't committed. The sample and judged files hold ids, dates, links to each disclosure and the verdicts.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay } from '../../src/engine/replay.js';
import { cleanSubject } from '../../src/engine/districts.js';
import { parseCsv, seededSample, wilson } from './replay-csv.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'docs/proof');
const FROM = '2024-03-01';
const SAMPLE = 60;
const SEED = 20261221;

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&lt;': '<', '&gt;': '>', '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”', '&ndash;': '–', '&mdash;': '—', '&pound;': '£' };

/** The notes as plain text: HTML and Markdown markup removed, entities decoded, one space between words. */
export function plain(notes) {
  return String(notes ?? '')
    .replace(/<!DOCTYPE[^>]*>|<head[\s\S]*?<\/head>|<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h\d|li|tr)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? ' ')
    .replace(/^#+\s*|\s#+\s|[_*]{1,3}(?=\S)|(?<=\S)[_*]{1,3}/gm, ' ')
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*/g, '\n')
    .trim();
}

const RESPONSE = [/(^|\n)\s*#*\s*Response\b/i, /received your request on/i, /I can confirm that the NHSBSA/i, /We have handled your request/i];
const LEADS = [/^\s*Thank you for your request for information about the following:?\s*/i, /^\s*#*\s*Request\b:?\s*/i, /^\s*You asked us:?\s*/i];

/** Request text and response text, split where the response starts. */
export function splitNotes(notes) {
  const t = plain(notes);
  let at = t.length;
  for (const re of RESPONSE) {
    const m = re.exec(t);
    if (m && m.index > 0 && m.index < at) at = m.index;
  }
  let request = t.slice(0, at);
  for (let k = 0; k < 3; k++) for (const re of LEADS) request = request.replace(re, '');
  return { request: request.trim(), response: t.slice(at).trim() };
}

/** "received your request on 7 May 2025" as an ISO date, or null. */
export function receivedIn(notes) {
  const m = plain(notes).match(/received (?:your request|the request|your original request)[^.]{0,20}? on (\d{1,2})(?:st|nd|rd|th)? (\w+),? (\d{4})/i);
  if (!m) return null;
  const mo = MONTHS.indexOf(m[2].toLowerCase());
  return mo < 0 ? null : `${m[3]}-${String(mo + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

/** A short summary from the first sentence of the request, by the app's own subject cleaner. */
export function summaryOf(request) {
  const first = (request.split(/(?<=[.?!])\s|\n/).find((s) => s.replace(/[^a-z]/gi, '').length >= 12) ?? request).trim();
  return cleanSubject(first).split(/\s+/).slice(0, 12).join(' ');
}

const NOT_HELD = /\b(does not hold|do not hold|not held)\b/i;
const minusDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

export function nhsbsaRecords(log) {
  const out = [];
  let guessed = 0;
  for (const e of log.entries) {
    const answeredAt = String(e.created ?? '').slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(answeredAt)) continue;
    const { request, response } = splitNotes(e.notes);
    if (request.length < 20) continue;
    let received = receivedIn(e.notes);
    if (!received || received > answeredAt) {
      received = minusDays(answeredAt, 30);
      guessed++;
    }
    out.push({
      key: String(e.ref).toUpperCase(),
      title: summaryOf(request),
      text: request.slice(0, 4000),
      response,
      received,
      open: false,
      status: 'Responded',
      release: { outcome: NOT_HELD.test(response.slice(0, 1500)) ? 'not-held' : 'released', answeredAt },
    });
  }
  return { records: out, guessed };
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const pct = (x) => `${(x * 100).toFixed(1)}%`;
export const linkOf = (key) => `https://opendata.nhsbsa.net/dataset/${String(key).toLowerCase()}`;
const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error('usage: replay-nhsbsa.mjs <nhsbsa-foi-log.json> [--judged]');
  const { records, guessed } = nhsbsaRecords(JSON.parse(readFileSync(file, 'utf8')));
  const byKey = new Map(records.map((x) => [x.key, x]));
  const t0 = Date.now();
  const r = replay(records, { from: FROM });
  const suggestions = r.pairs.filter((p) => p.best && ['same', 'partial'].includes(p.best.kind));
  const { pairs, ...summary } = r;
  const sample = seededSample(suggestions, SAMPLE, SEED);
  writeFileSync(resolve(OUT, 'nhsbsa-results.json'), `${JSON.stringify({ records: records.length, receivedGuessed: guessed, notHeld: records.filter((x) => x.release.outcome === 'not-held').length, from: FROM, seconds: (Date.now() - t0) / 1000, ...summary, sample: sample.map((p) => ({ key: p.key, source: p.best.key, kind: p.best.kind, score: p.best.score })) }, null, 1)}\n`);
  console.log(`nhsbsa: records ${records.length} (received guessed ${guessed}), reported ${r.requests} from ${FROM}, matched ${r.matched} (${r.matchedShare}%), byKind ${JSON.stringify(r.byKind)}`);

  // What the judge reads: both requests in full and the earlier response, with no score and no label. It goes to a
  // working file outside the repository (the texts are on the NHS BSA's own disclosure log); the repository keeps the
  // ids, dates and links, so anyone can read the same pages.
  const sheet = flags.find((f) => f.startsWith('--sheet='))?.slice(8) ?? '/tmp/nhsbsa-sheet.csv';
  const lines = ['n,new_request,received,new_text,earlier_request,earlier_answered,earlier_text,earlier_response,useful,reason'];
  const ids = ['n,new_request,received,new_link,earlier_request,earlier_answered,earlier_link'];
  sample.forEach((p, i) => {
    const q = byKey.get(p.key);
    const d = byKey.get(p.best.key);
    lines.push([i + 1, p.key, q.received, clip(q.text, 1500), d.key, d.release.answeredAt, clip(d.text, 1500), clip(d.response, 1500), '', ''].map(csvCell).join(','));
    ids.push([i + 1, p.key, q.received, linkOf(p.key), d.key, d.release.answeredAt, linkOf(d.key)].map(csvCell).join(','));
  });
  writeFileSync(sheet, `${lines.join('\n')}\n`);
  writeFileSync(resolve(OUT, 'nhsbsa-sample.csv'), `${ids.join('\n')}\n`);

  if (flags.includes('--judged')) {
    const judged = resolve(OUT, 'nhsbsa-judged.csv');
    if (!existsSync(judged)) throw new Error('no docs/proof/nhsbsa-judged.csv yet');
    const rows = parseCsv(readFileSync(judged, 'utf8'));
    const ui = rows[0].indexOf('useful');
    const marks = rows.slice(1).map((x) => String(x[ui] ?? '').trim().toLowerCase());
    const n = marks.filter((m) => m === 'yes' || m === 'no').length;
    const k = marks.filter((m) => m === 'yes').length;
    const [lo, hi] = wilson(k, n);
    const cov = r.matched / r.requests;
    const out = { coverage: { n: r.matched, of: r.requests, pct: +(100 * cov).toFixed(1) }, precision: { n: k, of: n, pct: Math.round((100 * k) / n), ci: [Math.round(100 * lo), Math.round(100 * hi)] }, estimate: { pct: +(100 * cov * (k / n)).toFixed(1), ci: [+(100 * cov * lo).toFixed(1), +(100 * cov * hi).toFixed(1)] } };
    writeFileSync(resolve(OUT, 'nhsbsa-scored.json'), `${JSON.stringify(out, null, 1)}\n`);
    console.log(JSON.stringify(out), `precision ${k}/${n} = ${pct(k / n)}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { cityLayout, subjectName } from '@engine/districts.js';
import { concepts } from '@engine/text.js';
import { buildIndex, findMatches } from '@engine/matcher.js';
import IssueLink from './IssueLink.jsx';
import PageLink from './PageLink.jsx';
import Publish from './Publish.jsx';
import { formatDate, num, plural } from '../format.js';

// The Repeat City: every subject asked more than once as a tower in its district. Height is how many requests were
// about it; the lit part is how many matched an earlier answer the day they arrived. The 3D view loads on its own;
// the list below it holds the same towers for keyboard and screen-reader users, and stands in if 3D can't be drawn.

const CityStage = lazy(() => import('./CityStage.jsx'));

const KIND = {
  same: ['Already answered', 'md-same'],
  partial: ['Partly answered', 'md-partial'],
  first: ['First answer', 'md-first'],
  open: ['Still open', 'md-open'],
  new: ['New', 'md-new'],
  vague: ['Title too vague to tell', 'md-new'],
};
const LIST = 12;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (iso) => `${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const SHOWN = 40;
const FEATURED = 7;

/** What a tower leads to: publishing its answer once, so the next person who asks finds it. */
function Act({ s, external }) {
  if (external) {
    return <p className="small subtlest city-act" style={{ margin: 0 }}>This log is read only here. On your own requests, this is where you publish the answer once, so the next person finds it.</p>;
  }
  if (s.published?.url) {
    return <p className="small city-act" style={{ margin: 0 }}>On the disclosure log: <PageLink url={s.published.url}>{s.published.title ?? 'published answer'}</PageLink></p>;
  }
  if (!s.firstAnswer) {
    return <p className="small muted city-act" style={{ margin: 0 }}>Not answered yet. Its first answer is the one the others will reuse.</p>;
  }
  return (
    <div className="city-act stack-xs">
      <span className="small">Publish the answer from <IssueLink issueKey={s.firstAnswer} /> once, and the next person who asks finds it.</span>
      <Publish sourceKey={s.firstAnswer} compact />
    </div>
  );
}

function Detail({ s, district, external, onClose }) {
  const [all, setAll] = useState(false);
  const rows = s.requests();
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <section className="card stack city-detail" aria-label={s.title}>
      <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 8 }}>
        <div className="stack-xs" style={{ minWidth: 0 }}>
          <span className="small subtlest">{district}</span>
          <h2 className="city-detail-title">{s.title}</h2>
        </div>
        <button type="button" className="btn btn-subtle btn-sm" style={{ flexShrink: 0 }} onClick={onClose}>Close</button>
      </div>
      <div className="city-detail-bar" aria-hidden="true">
        <span style={{ width: `${(s.lit / Math.max(1, s.n)) * 100}%` }} />
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        <span className="strong">{s.lit} of {plural(s.n, 'request')}</span> matched an earlier answer the day they arrived,
        {' '}{formatDate(rows[0]?.received)} to {formatDate(rows.at(-1)?.received)}.
      </p>
      <Act s={s} external={external} />
      <ol className="city-requests" tabIndex={0} aria-label={`Requests about ${s.title}`}>
        {shown.map((r, i) => (
          <li key={i}>
            <i className={`map-key ${KIND[r.kind]?.[1] ?? 'md-new'}`} aria-hidden="true" />
            <span className="small subtlest city-date">{formatDate(r.received)}</span>
            <span className="city-req-title">{r.key && !external ? <><IssueLink issueKey={r.key} /> </> : null}{r.title}</span>
            <span className="small subtlest city-kind">{KIND[r.kind]?.[0] ?? 'New'}</span>
          </li>
        ))}
      </ol>
      {rows.length > SHOWN && (
        <div><button type="button" className="btn btn-subtle btn-sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button></div>
      )}
    </section>
  );
}

/**
 * @param city  { subjects: [{ id, title, n, lit, requests: () => [...] }], requests, matched, once, checked? }
 */
/** Type any question; the matcher looks for it among the subjects the council was asked more than once. */
function Stump({ subjects, once, onFound }) {
  const [q, setQ] = useState('');
  const [out, setOut] = useState(null);
  const index = useRef(null);
  const ask = (e) => {
    e.preventDefault();
    const text = q.trim();
    if (text.length < 4) return;
    if (!index.current) {
      const records = [];
      subjects.forEach((s, i) => s.requests().forEach((r, j) => records.push({ key: `${i}#${j}`, title: r.title, text: '', received: r.received, i })));
      index.current = buildIndex(records);
    }
    // a typed question is short, so a close match on one subject counts here (the officer's screens stay strict)
    const [m] = findMatches(index.current, { key: 'q', title: text, text: '' }, { limit: 1 });
    if (m && (m.kind !== 'related' || m.score >= 0.45)) {
      const i = Number(m.key.split('#')[0]);
      const s = subjects[i];
      const rows = s.requests();
      setOut({
        found: true,
        text: m.kind === 'related'
          ? `Not in those words. The closest subject: "${s.title}", asked ${s.n} times. Judge for yourself.`
          : `Asked ${s.n} times, ${formatDate(rows[0]?.received)} to ${formatDate(rows.at(-1)?.received)}. For example: "${m.title}".`,
      });
      onFound(i);
    } else {
      setOut({ found: false, text: `Nothing like it among the subjects Barnet was asked more than once. You may have stumped it${once ? ` (the ${num(once)} requests asked only once aren't in this city)` : ''}.` });
      onFound(null);
    }
  };
  return (
    <form className="city-stump row" onSubmit={ask} role="search">
      <label className="sr-only" htmlFor="city-stump-q">Ask Barnet a question</label>
      <input id="city-stump-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try to stump Barnet: type any FOI question" />
      <button type="submit" className="btn btn-sm">Has it been asked?</button>
      {out && <span className={`small${out.found ? '' : ' muted'}`} role="status">{out.text}</span>}
    </form>
  );
}

/** The city through time: one month after another, as the requests arrived. */
function useTimeline(city, subjects) {
  const months = useMemo(() => (city.timeline ? monthsBetween(city.timeline.from, city.timeline.to) : []), [city]);
  const totals = useMemo(() => {
    if (!months.length) return null;
    const all = subjects.flatMap((s) => s.when ?? []).sort();
    const lit = subjects.flatMap((s) => s.litWhen ?? []).sort();
    const upTo = (arr, d) => { let lo = 0; let hi = arr.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= d) lo = mid + 1; else hi = mid; } return lo; };
    return months.map((d) => ({ date: d, n: upTo(all, d), lit: upTo(lit, d) }));
  }, [months, subjects]);
  const [at, setAt] = useState(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setAt((a) => {
      const next = a == null ? 0 : a + 1;
      if (next >= months.length - 1) { setPlaying(false); return months.length - 1; }
      return next;
    }), 140);
    return () => clearInterval(t);
  }, [playing, months.length]);
  return { months, totals, at, setAt, playing, setPlaying };
}

export default function RepeatCity({ city, external = false, caption, label }) {
  const [picked, setPicked] = useState(null); // a tower index
  const [flat, setFlat] = useState(() => typeof window !== 'undefined' && !window.WebGLRenderingContext);
  const subjects = city.subjects;
  const L = useMemo(() => cityLayout(subjects), [subjects]);
  const towers = useMemo(() => L.towers.map((t) => ({ x: t.x, z: t.z, n: subjects[t.i].n, lit: subjects[t.i].lit, when: subjects[t.i].when, litWhen: subjects[t.i].litWhen, title: subjects[t.i].title, district: t.district, i: t.i })), [L, subjects]);
  const tl = useTimeline(city, subjects);
  const now = tl.at != null && tl.totals ? tl.totals[tl.at] : null;
  // the tallest tower in each district gets a label, tallest districts first
  const featured = useMemo(() => {
    const best = new Map();
    towers.forEach((t, k) => { if (!best.has(t.district) || towers[best.get(t.district)].n < t.n) best.set(t.district, k); });
    return [...best.values()].sort((a, b) => towers[b].n - towers[a].n).slice(0, FEATURED);
  }, [towers]);
  const byTower = towers.map((t) => t.i);
  const lit = useMemo(() => subjects.reduce((a, s) => a + s.lit, 0), [subjects]);
  const s = picked != null ? subjects[byTower[picked]] : null;
  const pickSubject = (i) => {
    const k = towers.findIndex((t) => t.i === i);
    setPicked(k >= 0 ? k : null);
  };
  const share = city.requests ? Math.round((city.matched / city.requests) * 100) : 0;

  return (
    <div className="stack city">
      {city.real && !flat && <Stump subjects={subjects} once={city.once} onFound={(i) => (i == null ? setPicked(null) : pickSubject(i))} />}
      {!flat ? (
        <div className={`city-frame${s ? ' city-frame-picked' : ''}`}>
          <Suspense fallback={<div className="city-stage skeleton" aria-busy="true" />}>
            <CityStage towers={towers} districts={L.districts} featured={featured} selected={picked} onPick={setPicked} onFailed={() => setFlat(true)} at={now?.date ?? null} />
          </Suspense>
          {now ? (
            <div className="city-stat" aria-hidden="true">
              <span className="city-stat-label">{monthYear(now.date)}</span>
              <span className="city-stat-n num">{num(now.lit)}<span className="city-stat-of"> of {num(now.n)}</span></span>
              <span className="small">requests on repeated subjects so far matched an earlier answer the day they arrived</span>
            </div>
          ) : (
            <div className="city-stat" aria-hidden="true">
              {label && <span className="city-stat-label">{label}</span>}
              {city.checked ? (
                <>
                  <span className="city-stat-n num">{city.checked.share}%<span className="city-stat-of"> of {num(city.requests)}</span></span>
                  <span className="small">had been answered before, judged on a sample ({city.checked.low} to {city.checked.high}%)</span>
                  <span className="small city-stat-checked">The app suggested {num(city.matched)} ({share}%). Matches are suggestions: the officer decides.</span>
                </>
              ) : (
                <>
                  <span className="city-stat-n num">{num(city.matched)}<span className="city-stat-of"> of {num(city.requests)}</span></span>
                  <span className="small">matched an earlier answer the day they arrived ({share}%)</span>
                </>
              )}
            </div>
          )}
          {s && <Detail key={s.id} s={s} district={towers[picked].district} external={external} onClose={() => setPicked(null)} />}
        </div>
      ) : (
        <div className="card card-sunken small">This browser can't draw the 3D city, so here it is as a list.</div>
      )}
      {!flat && tl.totals && (
        <div className="city-time row">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => { setPicked(null); if (tl.playing) tl.setPlaying(false); else { if (tl.at == null || tl.at >= tl.months.length - 1) tl.setAt(0); tl.setPlaying(true); } }}>
            {tl.playing ? 'Pause' : `Watch it build, ${monthYear(tl.months[0])} to ${monthYear(tl.months.at(-1))}`}
          </button>
          <input type="range" className="city-time-range grow" min={0} max={tl.months.length - 1} value={tl.at ?? tl.months.length - 1} onChange={(e) => { tl.setPlaying(false); tl.setAt(Number(e.target.value)); }} aria-label="Month shown" aria-valuetext={formatDate(now?.date ?? tl.months.at(-1))} />
          {tl.at != null && <button type="button" className="btn btn-sm btn-subtle" onClick={() => { tl.setPlaying(false); tl.setAt(null); }}>Show all</button>}
        </div>
      )}
      {!flat && (
        <div className="city-legend small" aria-hidden="true">
          <span><i className="city-swatch city-swatch-lit" />Matched an earlier answer</span>
          <span><i className="city-swatch city-swatch-rest" />{city.vagueLit ? 'First asked, nothing to reuse, or a title too vague to tell ("Housing")' : 'First asked, or nothing to reuse'}</span>
          <span className="subtlest">Height: requests about the subject. Drag to turn, scroll or + to zoom, click a tower.</span>
        </div>
      )}
      <p className="sr-only">
        {`A city of ${num(towers.length)} subjects in ${L.districts.length} districts, ${num(city.requests)} requests in all. ${num(lit)} of the requests in the towers matched an earlier answer the day they arrived.${city.checked ? ` On a judged sample, about ${city.checked.share}% had been answered before; matches are suggestions and the officer decides.` : ''} The list below holds the tallest towers, and each one opens its requests.`}
      </p>
      {caption && <p className="small subtlest">{caption}{L.small ? ` ${num(L.small)} subjects asked twice are counted but have no tower, so the city stays readable.` : ''}</p>}

      {flat && s && <Detail key={s.id} s={s} district={towers[picked].district} external={external} onClose={() => setPicked(null)} />}

      <details className="small" open={flat || undefined}>
        <summary>Show the tallest towers as a list</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead><tr><th>Subject</th><th>District</th><th className="num">Requests</th><th className="num">Matched an earlier answer</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {subjects.slice(0, flat ? SHOWN : LIST).map((x, i) => (
                <tr key={x.id}>
                  <td>{x.title}</td>
                  <td>{towers.find((t) => t.i === i)?.district ?? '–'}</td>
                  <td className="num">{x.n}</td>
                  <td className="num">{x.lit}</td>
                  <td><button type="button" className="btn btn-subtle btn-sm" onClick={() => pickSubject(i)} aria-label={`Show the requests about ${x.title}`}>Show</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {subjects.length > LIST && <p className="subtlest" style={{ marginTop: 6 }}>{plural(subjects.length, 'subject')} asked more than once in all.{city.once ? ` ${num(city.once)} more requests were asked only once.` : ''}</p>}
      </details>
    </div>
  );
}

// the tallest first
const tallestFirst = (a, b) => b.n - a.n || b.lit - a.lit;

/** The project's own repeat map as a city. */
export function cityFromMap(m) {
  const dot = new Map(m.dots.map((d) => [d.key, d]));
  const subjects = (m.subjects ?? []).map((s) => ({
    id: s.id,
    title: subjectName(s.title, s.keys.map((k) => dot.get(k)?.title).filter(Boolean)),
    n: s.requests,
    lit: s.answered,
    firstAnswer: s.firstAnswer ?? null,
    published: s.published ?? null,
    requests: () => s.keys.map((k) => dot.get(k)).filter(Boolean).map((d) => ({ key: d.key, received: d.received, title: d.title, kind: d.kind })),
  }));
  subjects.sort(tallestFirst);
  const inTowers = subjects.reduce((a, x) => a + x.n, 0);
  return { subjects, requests: m.headline.requests, matched: m.headline.matched, once: Math.max(0, m.headline.requests - inTowers) };
}

const KIND_OF = { s: 'same', p: 'partial', f: 'first', o: 'open', n: 'new' };

// A title that is one very common word ("Housing", "Spend", "PCNs") can't tell anyone what was asked, so a match on it
// can't be judged: such requests stay grey even when the matcher linked them. The judged samples called exactly these
// wrong ("Housing information" against "Housing 2"). Common = in at least 1.5% of the log's titles.
const VAGUE_SHARE = 0.015;
const conceptsOf = (t) => [...new Set(concepts(String(t ?? '')).map((x) => x.c))];

/** Barnet's real log, from ui/src/data/barnet-city.json (scripts/proof/city.mjs). */
export function cityFromLog(d) {
  const df = new Map();
  let total = 0;
  for (const s of d.subjects) for (const r of s.r) { total++; for (const c of conceptsOf(r[1])) df.set(c, (df.get(c) ?? 0) + 1); }
  const vague = (title) => { const c = conceptsOf(title); return c.length === 1 && (df.get(c[0]) ?? 0) >= total * VAGUE_SHARE; };
  const matchedKind = (k) => k === 's' || k === 'p';
  let vagueLit = 0;
  const subjects = d.subjects.map((s, i) => {
    const rows = s.r.slice().sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const litRows = rows.filter((r) => matchedKind(r[2]) && !vague(r[1]));
    vagueLit += rows.filter((r) => matchedKind(r[2]) && vague(r[1])).length;
    return {
      id: `b${i}`,
      title: subjectName(s.t, s.r.map((r) => r[1])),
      n: s.n,
      lit: litRows.length,
      when: rows.map((r) => r[0]),
      litWhen: litRows.map((r) => r[0]),
      requests: () => s.r.map(([received, title, k]) => ({ key: null, received, title, kind: matchedKind(k) && vague(title) ? 'vague' : KIND_OF[k] ?? 'new' })),
    };
  }).sort(tallestFirst);
  return { subjects, requests: d.requests, matched: d.matched, once: d.once, checked: d.checked, vagueLit, timeline: { from: d.from, to: d.to }, real: true };
}

/** Months from `from` to `to`, as the last day shown for each (YYYY-MM-DD). */
export function monthsBetween(from, to) {
  const out = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  for (;;) {
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    out.push(last < to ? last : to);
    if (last >= to) break;
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

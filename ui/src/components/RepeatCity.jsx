import React, { Suspense, lazy, useMemo, useState } from 'react';
import IssueLink from './IssueLink.jsx';
import { formatDate, num, plural } from '../format.js';

// The Repeat City: every subject asked more than once as a tower. Height is how many requests were about it; the lit
// part is how many matched an earlier answer the day they arrived. The 3D view loads on its own; the list below it
// holds the same towers for keyboard and screen-reader users, and stands in if the browser can't draw 3D.

const CityStage = lazy(() => import('./CityStage.jsx'));

const KIND = {
  same: ['Already answered', 'md-same'],
  partial: ['Partly answered', 'md-partial'],
  first: ['First answer', 'md-first'],
  open: ['Still open', 'md-open'],
  new: ['New', 'md-new'],
};
const LIST = 12;
const SHOWN = 40;

function Detail({ s, external, onClose }) {
  const [all, setAll] = useState(false);
  const rows = s.requests();
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <section className="card stack city-detail" aria-label={s.title}>
      <div className="row-between">
        <h2 className="city-detail-title">{s.title}</h2>
        <button type="button" className="btn btn-subtle btn-sm" onClick={onClose}>Close</button>
      </div>
      <p className="small muted">
        {plural(s.n, 'request')} between {formatDate(rows[0]?.received)} and {formatDate(rows.at(-1)?.received)}.{' '}
        <span className="strong">{s.lit}</span> matched an earlier answer the day they arrived.
      </p>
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
 * @param city  { subjects: [{ id, title, n, lit, requests: () => [{ key, received, title, kind }] }] busiest first,
 *               requests, matched, once }
 */
export default function RepeatCity({ city, external = false, caption }) {
  const [picked, setPicked] = useState(null);
  const [flat, setFlat] = useState(() => typeof window !== 'undefined' && !window.WebGLRenderingContext);
  const [replay, setReplay] = useState(0);
  const subjects = city.subjects;
  const lit = useMemo(() => subjects.reduce((a, s) => a + s.lit, 0), [subjects]);
  const s = picked != null ? subjects[picked] : null;

  return (
    <div className="stack city">
      {!flat ? (
        <div className="city-frame">
          <Suspense fallback={<div className="city-stage skeleton" aria-busy="true" />}>
            <CityStage subjects={subjects} selected={picked} onPick={setPicked} onFailed={() => setFlat(true)} replayKey={replay} />
          </Suspense>
          <button type="button" className="btn btn-sm city-replay" onClick={() => setReplay((x) => x + 1)}>Build it again</button>
        </div>
      ) : (
        <div className="card card-sunken small">This browser can't draw the 3D city, so here it is as a list.</div>
      )}
      {!flat && (
        <div className="city-legend small" aria-hidden="true">
          <span><i className="city-swatch city-swatch-lit" />Matched an earlier answer</span>
          <span><i className="city-swatch city-swatch-rest" />First asked, or nothing to reuse</span>
          <span className="subtlest">Height: requests about the subject. Drag to turn, scroll to zoom, click a tower.</span>
        </div>
      )}
      <p className="sr-only">
        {`A city of ${num(subjects.length)} subjects asked more than once, ${num(city.requests)} requests in all. ${num(lit)} of the requests in the towers matched an earlier answer the day they arrived. The list below holds the tallest towers, and each one opens its requests.`}
      </p>
      {caption && <p className="small subtlest">{caption}</p>}

      {s && <Detail key={s.id} s={s} external={external} onClose={() => setPicked(null)} />}

      <details className="small" open={flat || undefined}>
        <summary>Show the tallest towers as a list</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead><tr><th>Subject</th><th className="num">Requests</th><th className="num">Matched an earlier answer</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {subjects.slice(0, flat ? SHOWN : LIST).map((x, i) => (
                <tr key={x.id}>
                  <td>{x.title}</td>
                  <td className="num">{x.n}</td>
                  <td className="num">{x.lit}</td>
                  <td><button type="button" className="btn btn-subtle btn-sm" onClick={() => setPicked(i)} aria-label={`Show the requests about ${x.title}`}>Show</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {subjects.length > LIST && <p className="subtlest" style={{ marginTop: 6 }}>{plural(subjects.length, 'subject')} in all; {city.once ? `${num(city.once)} more requests were asked only once and have no tower.` : ''}</p>}
      </details>
    </div>
  );
}

// the tallest stand in the middle
const tallestFirst = (a, b) => b.n - a.n || b.lit - a.lit;

/** The project's own repeat map as a city. */
export function cityFromMap(m) {
  const dot = new Map(m.dots.map((d) => [d.key, d]));
  const subjects = (m.subjects ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    n: s.requests,
    lit: s.answered,
    requests: () => s.keys.map((k) => dot.get(k)).filter(Boolean).map((d) => ({ key: d.key, received: d.received, title: d.title, kind: d.kind })),
  }));
  subjects.sort(tallestFirst);
  const inTowers = subjects.reduce((a, x) => a + x.n, 0);
  return { subjects, requests: m.headline.requests, matched: m.headline.matched, once: Math.max(0, m.headline.requests - inTowers) };
}

const KIND_OF = { s: 'same', p: 'partial', f: 'first', o: 'open', n: 'new' };

/** Barnet's real log, from ui/src/data/barnet-city.json (scripts/proof/city.mjs). */
export function cityFromLog(d) {
  return {
    subjects: d.subjects.map((s, i) => ({
      id: `b${i}`,
      title: s.t,
      n: s.n,
      lit: s.a,
      requests: () => s.r.map(([received, title, k], j) => ({ key: null, id: j, received, title, kind: KIND_OF[k] ?? 'new' })),
    })).sort(tallestFirst),
    requests: d.requests,
    matched: d.matched,
    once: d.once,
  };
}

import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { router } from '@forge/bridge';
import { cityLayout, subjectName } from '@engine/districts.js';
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
};
const LIST = 12;
const DAY = 864e5;
const dayOf = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthOf = (day) => {
  const d = new Date(day * DAY);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const upTo = (list, day) => {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid] <= day) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};
const MATCHED = new Set(['same', 'partial']);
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

/** The way from a tower into the work: the request in it that still needs an answer, a round-robin's lead first. */
function Next({ rows }) {
  const open = rows.filter((r) => r.open && r.key);
  if (!open.length) return null;
  const next = open.find((r) => r.lead === r.key) ?? open.at(-1);
  const rest = next.lead === next.key ? open.filter((r) => r.lead === next.key).length - 1 : 0;
  return (
    <div className="row city-next">
      <button type="button" className="btn btn-primary btn-sm" onClick={() => router.navigate(`/browse/${next.key}`).catch(() => {})}>Answer {next.key}</button>
      <span className="small muted">{rest > 0 ? `One answer covers the ${plural(rest, 'near-identical request')} sent with it.` : open.length > 1 ? `${open.length} requests here are still open.` : 'Still open.'}</span>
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
      {!external && <Next rows={rows} />}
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
export default function RepeatCity({ city, external = false, caption, label }) {
  const [picked, setPicked] = useState(null); // a tower index
  const [flat, setFlat] = useState(() => typeof window !== 'undefined' && !window.WebGLRenderingContext);
  const subjects = city.subjects;
  const L = useMemo(() => cityLayout(subjects), [subjects]);
  const towers = useMemo(
    () =>
      L.towers.map((t) => {
        const s = subjects[t.i];
        // the days its requests arrived, and the days of the matched ones, for playing the years
        const rows = s.requests();
        const when = rows.map((r) => dayOf(r.received)).filter(Number.isFinite).sort((a, b) => a - b);
        const litWhen = rows.filter((r) => MATCHED.has(r.kind)).map((r) => dayOf(r.received)).filter(Number.isFinite).sort((a, b) => a - b);
        return { x: t.x, z: t.z, n: s.n, lit: s.lit, title: s.title, district: t.district, i: t.i, when, litWhen };
      }),
    [L, subjects],
  );
  // every request in the log, towers or not, for the counter while the years play
  const timeline = useMemo(() => {
    const all = [];
    const hit = [];
    for (const r of city.timeline?.() ?? subjects.flatMap((x) => x.requests())) {
      const d = dayOf(r.received);
      if (!Number.isFinite(d)) continue;
      all.push(d);
      if (MATCHED.has(r.kind)) hit.push(d);
    }
    return { all: all.sort((a, b) => a - b), hit: hit.sort((a, b) => a - b) };
  }, [city, subjects]);
  const [now, setNow] = useState(null); // the month shown while the years play
  const month = useRef(null);
  const onTime = (day) => {
    if (day == null) {
      month.current = null;
      setNow(null);
      return;
    }
    const m = monthOf(day);
    if (m === month.current) return;
    month.current = m;
    setNow({ month: m, requests: upTo(timeline.all, day), matched: upTo(timeline.hit, day) });
  };
  // one label per district: the tower where most requests matched an earlier answer. The tallest one is often a title too
  // broad to reuse ("Housing": 148 requests on Barnet's log, 4 matched), which isn't a question asked again.
  const featured = useMemo(() => {
    const best = new Map();
    const lit = (a, b) => b.lit - a.lit || b.n - a.n;
    towers.forEach((t, k) => { if (!best.has(t.district) || lit(towers[best.get(t.district)], t) > 0) best.set(t.district, k); });
    return [...best.values()].sort((a, b) => lit(towers[a], towers[b])).slice(0, FEATURED);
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
      {!flat ? (
        <div className={`city-frame${s ? ' city-frame-picked' : ''}`}>
          <Suspense fallback={<div className="city-stage skeleton" aria-busy="true" />}>
            <CityStage towers={towers} districts={L.districts} featured={featured} selected={picked} onPick={setPicked} onFailed={() => setFlat(true)} precision={city.precision ? city.precision.share / 100 : null} onTime={onTime} />
          </Suspense>
          <div className="city-stat" aria-hidden="true">
            {label && <span className="city-stat-label">{label}</span>}
            {now ? (
              <>
                <span className="city-stat-n num">{num(now.matched)}<span className="city-stat-of"> of {num(now.requests)}</span></span>
                <span className="small">{city.checked ? 'got a suggested match' : 'matched an earlier answer'} by <span className="strong">{now.month}</span></span>
              </>
            ) : city.checked ? (
              <>
                <span className="city-stat-n num">{city.checked.share}%</span>
                <span className="small">of requests had truly been answered before, in a judged sample ({city.checked.low}% to {city.checked.high}%)</span>
              </>
            ) : (
              <>
                <span className="city-stat-n num">{num(city.matched)}<span className="city-stat-of"> of {num(city.requests)}</span></span>
                <span className="small">matched an earlier answer the day they arrived ({share}%)</span>
              </>
            )}
            {city.checked && !now && <span className="small city-stat-checked">The app suggested a match for {num(city.matched)} of {num(city.requests)}. The officer decides.</span>}
          </div>
          {s && <Detail key={s.id} s={s} district={towers[picked].district} external={external} onClose={() => setPicked(null)} />}
        </div>
      ) : (
        <div className="card card-sunken small">This browser can't draw the 3D city, so here it is as a list.</div>
      )}
      {!flat && (
        <div className="city-legend small" aria-hidden="true">
          {city.precision ? (
            <>
              <span><i className="city-swatch city-swatch-lit" />Matched, likely right</span>
              <span><i className="city-swatch city-swatch-maybe" />Matched, may not be the same</span>
            </>
          ) : (
            <span><i className="city-swatch city-swatch-lit" />Matched an earlier answer</span>
          )}
          <span><i className="city-swatch city-swatch-rest" />First asked, or nothing to reuse</span>
          <span className="subtlest">Height: requests about the subject.{city.precision ? ` About ${Math.round(city.precision.share / 10)} in 10 matches were right in a judged sample, shown evenly on every tower.` : ''} Drag to turn, scroll or + to zoom, click a tower.</span>
        </div>
      )}
      <p className="sr-only">
        {`A city of ${num(towers.length)} subjects in ${L.districts.length} districts, ${num(city.requests)} requests in all. ${num(lit)} of the requests in the towers matched an earlier answer the day they arrived.${city.checked ? ` In a judged sample, about ${city.checked.share}% had truly been answered before; matches are suggestions and the officer decides.` : ''} The list below holds the tallest towers, and each one opens its requests.`}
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
    requests: () => s.keys.map((k) => dot.get(k)).filter(Boolean).map((d) => ({ key: d.key, received: d.received, title: d.title, kind: d.kind, open: !!d.open, lead: d.roundRobin?.lead ?? null })),
  }));
  subjects.sort(tallestFirst);
  const inTowers = subjects.reduce((a, x) => a + x.n, 0);
  return { subjects, requests: m.headline.requests, matched: m.headline.matched, once: Math.max(0, m.headline.requests - inTowers), timeline: () => m.dots.map((d) => ({ received: d.received, kind: d.kind })) };
}

const KIND_OF = { s: 'same', p: 'partial', f: 'first', o: 'open', n: 'new' };

/** Barnet's real log, from ui/src/data/barnet-city.json (scripts/proof/city.mjs). */
export function cityFromLog(d) {
  return {
    subjects: d.subjects.map((s, i) => ({
      id: `b${i}`,
      title: subjectName(s.t, s.r.map((r) => r[1])),
      n: s.n,
      lit: s.a,
      requests: () => s.r.map(([received, title, k]) => ({ key: null, received, title, kind: KIND_OF[k] ?? 'new' })),
    })).sort(tallestFirst),
    requests: d.requests,
    matched: d.matched,
    once: d.once,
    checked: d.checked,
    precision: d.precision ?? null,
    timeline: () => [...d.subjects.flatMap((s) => s.r), ...(d.others ?? [])].map(([received, , k]) => ({ received, kind: KIND_OF[k] ?? 'new' })),
  };
}

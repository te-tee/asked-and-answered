import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@forge/bridge';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import PageLink from '../components/PageLink.jsx';
import Publish from '../components/Publish.jsx';
import ImportMap from '../components/ImportMap.jsx';
import RepeatCity, { cityFromMap, cityFromLog } from '../components/RepeatCity.jsx';
import StumpBarnet from '../components/StumpBarnet.jsx';
import { ASKED_AGAIN, MATCHES_RIGHT, REAL_DATA } from '../proofResults.js';
import { formatDate, num, plural } from '../format.js';

// The repeat map: a year of requests on one timeline, one row per subject people keep asking about, with a thread
// from each repeat back to the earlier answer that already covered it the day it arrived.

const W = 1000;
const LABEL = 270;
const PAD_R = 18;
const ROW = 54;
const TOP = 30;
const AXIS = 44;
const GAP = 11; // least space between two dots in a row
const PLAY_MS = 7000;
const DAY = 864e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DOT = {
  first: { label: 'First answer', short: 'First answer', cls: 'md-first' },
  same: { label: 'Already answered when it arrived', short: 'Already answered', cls: 'md-same' },
  partial: { label: 'Partly answered when it arrived', short: 'Partly answered', cls: 'md-partial' },
  open: { label: 'Still open', short: 'Still open', cls: 'md-open' },
  new: { label: 'Nothing earlier to reuse', short: 'New', cls: 'md-new' },
};
const LEGEND = ['first', 'same', 'partial', 'open', 'new'];

const t = (d) => Date.parse(`${d}T00:00:00Z`);

export function hoursText(h) {
  const whole = Math.floor(h);
  const min = Math.round((h - whole) * 60);
  if (!whole) return `${min} min`;
  return min ? `${whole} h ${min} min` : `${whole} h`;
}

function what(d) {
  if (d.kind === 'same') return `Already answered by ${d.source} when it arrived`;
  if (d.kind === 'partial') return `Partly answered by ${d.source} when it arrived`;
  if (d.kind === 'first') return 'First answer; later requests reused it';
  if (d.kind === 'open') return 'Still open';
  return 'Nothing earlier could answer it';
}

/** A round-robin (one sender, many near-identical requests) is drawn as one dot with a count, at its lead request. */
const hidden = (d) => d.roundRobin && d.roundRobin.lead !== d.key;
const shown = (m) => m.dots.filter((d) => !hidden(d));

/** Lay the dots out: x by date, y by row, nudged apart where requests land on the same days, kept inside the chart. */
function layout(m) {
  const t0 = t(m.ticks[0] ?? m.from);
  const lastTick = m.ticks.at(-1) ?? m.to;
  const t1 = Math.max(t(m.to), new Date(Date.UTC(Number(lastTick.slice(0, 4)), Number(lastTick.slice(5, 7)), 1)).getTime() - DAY);
  const span = Math.max(DAY, t1 - t0);
  const xMax = W - PAD_R + 6;
  const xOf = (d) => LABEL + ((t(d) - t0) / span) * (W - LABEL - PAD_R);
  const rows = m.lanes.length + (m.others.requests ? 1 : 0);
  const rowOf = (lane) => (lane < 0 ? m.lanes.length : lane);
  const yOf = (lane) => TOP + rowOf(lane) * ROW + ROW - 16;
  const pos = new Map();
  const byRow = new Map();
  for (const d of shown(m)) {
    const r = rowOf(d.lane);
    if (!byRow.has(r)) byRow.set(r, []);
    byRow.get(r).push(d);
  }
  const dense = new Set();
  for (const [r, list] of byRow) {
    list.sort((a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : 0));
    // a long log puts hundreds of requests in one row: let them sit closer rather than run off the chart
    const gap = Math.min(GAP, (xMax - LABEL - 4) / Math.max(1, list.length));
    if (list.length > 25) dense.add(r); // too many to label round-robins without overlap
    const xs = [];
    let last = -Infinity;
    for (const d of list) {
      last = Math.max(xOf(d.received), last + gap);
      xs.push(last);
    }
    // a crowd near today would run off the right edge: walk back and pull it left
    let next = Infinity;
    for (let i = xs.length - 1; i >= 0; i--) {
      xs[i] = Math.max(LABEL + 4, Math.min(xs[i], xMax, next - gap));
      next = xs[i];
    }
    list.forEach((d, i) => pos.set(d.key, { x: xs[i], y: yOf(d.lane) }));
  }
  for (const d of m.dots) if (hidden(d) && pos.has(d.roundRobin.lead)) pos.set(d.key, pos.get(d.roundRobin.lead));
  const height = TOP + rows * ROW + AXIS;
  // past a few hundred, "everything else" is drawn as a bar per few days instead of a dot per request
  const strip = m.others.requests > STRIP_OVER ? stripOf(m, xOf, yOf(-1)) : null;
  return { xOf, pos, height, t0, span, rows, dense, rowOf, strip };
}

const STRIP_OVER = 300;
const BIN = 4;
function stripOf(m, xOf, y) {
  const bins = new Map();
  for (const d of m.dots) {
    if (d.lane >= 0) continue;
    const x = LABEL + Math.floor((xOf(d.received) - LABEL) / BIN) * BIN;
    const b = bins.get(x) ?? { x, matched: 0, other: 0 };
    if (d.kind === 'same' || d.kind === 'partial') b.matched++;
    else b.other++;
    bins.set(x, b);
  }
  const top = Math.max(1, ...[...bins.values()].map((b) => b.matched + b.other));
  const h = ROW - 22;
  return { y, bins: [...bins.values()].map((b) => ({ x: b.x, matched: (b.matched / top) * h, all: ((b.matched + b.other) / top) * h })) };
}

/** Threads to the members of a round-robin all land on its one dot: keep one. */
function threadsOf(m) {
  const byKey = new Map(m.dots.map((d) => [d.key, d]));
  const lead = (k) => (hidden(byKey.get(k) ?? {}) ? byKey.get(k).roundRobin.lead : k);
  const seen = new Set();
  const out = [];
  for (const th of m.threads) {
    const from = lead(th.from);
    const to = lead(th.to);
    const id = `${from}-${to}`;
    if (from === to || seen.has(id)) continue;
    seen.add(id);
    out.push({ ...th, from, to });
  }
  return out;
}

function arc(a, b) {
  const h = Math.min(ROW - 22, 10 + Math.abs(b.x - a.x) * 0.18);
  const mx = (a.x + b.x) / 2;
  return `M${a.x.toFixed(1)} ${a.y} Q${mx.toFixed(1)} ${(a.y - h * 2).toFixed(1)} ${b.x.toFixed(1)} ${b.y}`;
}

const short = (s, n = 34) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** A subject on at most two balanced lines, broken between words, so its name reads whole instead of cut off. */
export function wrap(s, n = 36) {
  if (s.length <= n) return [s];
  const words = s.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const worst = Math.max(a.length, b.length);
    if (a.length <= n && (!best || worst < best.worst)) best = { a, b, worst };
  }
  return best ? [best.a, short(best.b, n)] : [short(s, n)];
}

function MapSvg({ m, play, onPick, picked, hover, setHover, external }) {
  const L = useMemo(() => layout(m), [m]);
  const until = play == null ? Infinity : L.t0 + play * L.span;
  const seen = (d) => t(d.received) <= until;
  const byKey = useMemo(() => new Map(m.dots.map((d) => [d.key, d])), [m]);
  const threads = useMemo(() => threadsOf(m), [m]);
  const dots = useMemo(() => (L.strip ? shown(m).filter((d) => d.lane >= 0) : shown(m)), [m, L]);
  const playX = play == null ? null : LABEL + play * (W - LABEL - PAD_R);
  return (
    <svg className="map-svg" viewBox={`0 0 ${W} ${L.height}`} role="group" aria-label={`Repeat map: ${m.headline.requests} requests, ${m.threads.length} repeats drawn back to the answer that already covered them`}>
      {m.ticks.map((d) => {
        const x = L.xOf(d);
        const mo = Number(d.slice(5, 7));
        const n = m.ticks.length;
        // past a year and a half, only some months get a name and a line, or they run into each other
        const every = n > 48 ? 12 : n > 18 ? 3 : 1;
        if ((mo - 1) % every && d !== m.ticks[0]) return null;
        return (
          <g key={d} aria-hidden="true">
            <line className="map-grid" x1={x} x2={x} y1={TOP - 6} y2={L.height - AXIS + 4} />
            {every < 12 && <text className="map-tick" x={x + 3} y={L.height - AXIS + 20}>{MONTHS[mo - 1]}</text>}
            {(mo === 1 || d === m.ticks[0]) && <text className={`map-tick${every < 12 ? ' map-tick-year' : ''}`} x={x + 3} y={L.height - AXIS + (every < 12 ? 36 : 20)}>{d.slice(0, 4)}</text>}
          </g>
        );
      })}
      {m.lanes.map((lane, i) => {
        const y = TOP + i * ROW;
        const on = picked === i;
        // the accessible name repeats the visible words, so voice control users can say what they see
        const meta = `Asked ${lane.asks}×${lane.requests > lane.asks ? ` (${lane.requests} requests)` : ''}${lane.published ? ' · published' : ''}`;
        const warn = !lane.published && lane.shouldPublish && (!external || m.publishedKnown);
        return (
          <g key={lane.id} className={`map-lane${on ? ' map-lane-on' : ''}`} onClick={() => onPick(on ? null : i)} role="button" tabIndex={0} aria-pressed={on}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(on ? null : i))}
            aria-label={`${lane.title} ${meta}${warn ? ' · not published' : ''}`}>
            <rect className="map-lane-bg" x={0} y={y} width={W} height={ROW} rx={6} />
            {(() => {
              const lines = wrap(lane.title);
              const two = lines.length > 1;
              return (
                <>
                  <text className="map-lane-title" x={8} y={y + (two ? 17 : 22)}>
                    {lines.map((l, j) => <tspan key={j} x={8} dy={j ? 14 : 0}>{l + ' '}</tspan>)}
                  </text>
                  <text className="map-lane-meta" x={8} y={y + (two ? 47 : 40)}>
                    {meta}
                    {warn && <tspan className="map-lane-warn"> · not published</tspan>}
                  </text>
                </>
              );
            })()}
          </g>
        );
      })}
      {m.others.requests > 0 && (
        <g aria-hidden="true">
          <text className="map-lane-title map-lane-muted" x={8} y={TOP + m.lanes.length * ROW + 22}>Everything else</text>
          <text className="map-lane-meta" x={8} y={TOP + m.lanes.length * ROW + 40}>{plural(m.others.requests, 'request')}</text>
        </g>
      )}
      {L.strip && (
        <g className="map-strip" aria-hidden="true">
          {L.strip.bins.filter((b) => playX == null || b.x <= playX).map((b) => (
            <g key={b.x}>
              <rect className="map-strip-all" x={b.x} y={L.strip.y + 6 - b.all} width={BIN - 1} height={Math.max(1, b.all)} />
              {b.matched > 0 && <rect className="map-strip-matched" x={b.x} y={L.strip.y + 6 - b.matched} width={BIN - 1} height={b.matched} />}
            </g>
          ))}
        </g>
      )}
      <g className={`map-threads${threads.length > 150 ? ' map-threads-many' : ''}`} aria-hidden="true">
        {threads.map((th) => {
          const a = L.pos.get(th.from);
          const b = L.pos.get(th.to);
          if (!a || !b || !seen(byKey.get(th.to))) return null;
          const lit = hover && (hover === th.to || hover === th.from);
          return <path key={`${th.from}-${th.to}`} d={arc(a, b)} pathLength="1" className={`map-thread map-thread-${th.kind}${lit ? ' map-thread-lit' : ''}`} />;
        })}
      </g>
      <g className="map-dots">
        {dots.map((d) => {
          if (!seen(d)) return null;
          const p = L.pos.get(d.key);
          const dot = (
            <circle
              key={d.key}
              cx={p.x}
              cy={p.y}
              r={(d.kind === 'first' ? 6.5 : d.kind === 'new' ? 4 : 5.5) * (d.lane < 0 ? 0.72 : 1)}
              className={`map-dot ${DOT[d.kind].cls}${d.lane < 0 ? ' map-dot-other' : ''}${hover === d.key ? ' map-dot-on' : ''}`}
              tabIndex={d.lane >= 0 ? 0 : -1}
              role={external ? 'img' : 'link'}
              onMouseEnter={() => setHover(d.key)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(d.key)}
              onBlur={() => setHover(null)}
              onClick={external ? undefined : () => router.navigate(`/browse/${d.key}`).catch(() => {})}
              aria-label={`${d.key}, ${formatDate(d.received, { year: true })}: ${what(d)}${d.roundRobin ? `, one of ${d.roundRobin.size} near-identical requests` : ''}`}
            />
          );
          if (!d.roundRobin || L.dense.has(L.rowOf(d.lane))) return dot;
          return (
            <g key={d.key}>
              <circle className="map-stack" cx={p.x + 3} cy={p.y - 3} r={d.kind === 'first' ? 6.5 : 5.5} aria-hidden="true" />
              {dot}
              <text className="map-count" x={p.x + 10} y={p.y - 7} aria-hidden="true">{`×${d.roundRobin.size}`}</text>
            </g>
          );
        })}
      </g>
      {playX != null && play < 1 && (
        <g className="map-playhead" aria-hidden="true">
          <line x1={playX} x2={playX} y1={TOP - 10} y2={L.height - AXIS + 4} />
          <text className="map-playdate" x={playX} y={TOP - 14} textAnchor={playX > W - 90 ? 'end' : 'middle'}>
            {formatDate(new Date(L.t0 + play * L.span).toISOString().slice(0, 10), { year: true })}
          </text>
        </g>
      )}
      {hover && L.pos.get(hover) && <circle className="map-halo" cx={L.pos.get(hover).x} cy={L.pos.get(hover).y} r={11} aria-hidden="true" />}
    </svg>
  );
}

function Tip({ m, hover }) {
  const L = useMemo(() => layout(m), [m]);
  const d = m.dots.find((x) => x.key === hover);
  if (!d) return null;
  const p = L.pos.get(d.key);
  const left = (p.x / W) * 100;
  const top = (p.y / L.height) * 100;
  const edge = left > 75 ? ' map-tip-end' : left < 35 ? ' map-tip-start' : '';
  return (
    <div className={`map-tip${edge}`} style={{ left: `${left}%`, top: `${top}%` }} role="status">
      <div className="row small" style={{ gap: 6 }}>
        <span className="strong">{d.key}</span>
        <span className="subtlest">{formatDate(d.received, { year: true })}</span>
        {d.roundRobin && <span className="lozenge lz-info">Round-robin of {d.roundRobin.size}</span>}
      </div>
      <div className="small">{d.title}</div>
      <div className="row small" style={{ gap: 6 }}><i className={`map-key ${DOT[d.kind].cls}`} />{what(d)}</div>
    </div>
  );
}

/** A request reference: a Jira link for this project's requests, plain text for a log someone brought in. */
const Ref = ({ id, external }) => (external ? <span className="strong">{id}</span> : <IssueLink issueKey={id} />);

function LaneDetail({ m, lane, onClose, external }) {
  const dots = m.dots.filter((d) => lane.keys.includes(d.key));
  return (
    <section className="card map-detail stack" aria-label={lane.title}>
      <div className="row-between">
        <div className="stack-xs">
          <h2 className="map-detail-title">{lane.title}</h2>
          <span className="small muted">
            Asked {lane.asks} times since {formatDate(lane.firstReceived, { year: true })}
            {lane.firstAnswer ? <>, first answered in <Ref id={lane.firstAnswer} external={external} /></> : ', never answered'}
            {lane.repeatsAnswered ? `. ${plural(lane.repeatsAnswered, 'later request')} could reuse that answer.` : '.'}
          </span>
        </div>
        <button type="button" className="btn btn-subtle btn-sm" onClick={onClose}>Close</button>
      </div>
      <ol className="map-chain">
        {dots.map((d) => (
          <li key={d.key}>
            <i className={`map-key ${DOT[d.kind].cls}`} aria-hidden="true" />
            <span className="small"><Ref id={d.key} external={external} /> <span className="subtlest">{formatDate(d.received, { year: true })}</span></span>
            <span className="small muted">{what(d)}</span>
          </li>
        ))}
      </ol>
      {lane.published ? (
        <span className="small">On the disclosure log: <PageLink url={lane.published.url}>{lane.published.title ?? 'published answer'}</PageLink></span>
      ) : lane.shouldPublish && external ? (
        <span className="small">{m.publishedKnown ? `Asked ${lane.asks} times and not on the disclosure log.` : `Asked ${lane.asks} times. Publishing it once would answer the next ask.`}</span>
      ) : lane.shouldPublish ? (
        <div className="banner banner-warn stack-xs">
          <span className="small">Asked {lane.asks} times and not on the disclosure log. Publishing it lets the next requester be pointed there.</span>
          <span className="small subtlest">{ASKED_AGAIN}</span>
          <Publish sourceKey={lane.firstAnswer} compact />
        </div>
      ) : null}
    </section>
  );
}

/** The same subjects as a city, with Barnet's real log one press away. */
function CityPanel({ m, external, source, barnet, error }) {
  const mine = useMemo(() => cityFromMap(m), [m]);
  const real = useMemo(() => (barnet ? cityFromLog(barnet) : null), [barnet]);
  const city = source === 'barnet' ? real : mine;
  return (
    <div className="stack">
      {error && <div className="banner banner-error">{error}</div>}
      {city ? (
        <RepeatCity
          key={source}
          city={city}
          external={external || source === 'barnet'}
          label={source === 'barnet' ? 'Barnet’s real log' : external ? 'Your log' : m.demo ? 'Wrenmouth, the demo council' : 'Your requests'}
          caption={source === 'barnet'
            ? `${barnet.attribution} Requests from ${formatDate(barnet.from)} to ${formatDate(barnet.to)}, titles only; addresses and other details in titles are removed. Lit parts are the app’s suggestions; a judged sample puts the true share lower. Districts are grouped by words in each title.`
            : 'Each tower is a subject asked more than once, in a district grouped by words in its title. Its height is how many requests were about it, and the lit part is how many matched an earlier answer the day they arrived.'}
        />
      ) : !error && <div className="city-stage skeleton" aria-busy="true" />}
      {source === 'barnet' && barnet && <StumpBarnet log={barnet} />}
    </div>
  );
}

export function MapView({ m, autoplay = true, external = false }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [play, setPlay] = useState(autoplay && !reduced ? 0 : null);
  const [hover, setHover] = useState(null);
  const [picked, setPicked] = useState(null);
  // the city first: it's the picture that shows the problem, and each tower leads into a request
  const [view, setView] = useState(() => ((m.subjects?.length ?? 0) > 0 ? 'city' : 'timeline'));
  const [source, setSource] = useState('project');
  const [barnet, setBarnet] = useState(null);
  const [barnetError, setBarnetError] = useState(null);
  const raf = useRef(0);
  // the sandbox tour can turn the city to a council's own requests or Barnet's
  useEffect(() => {
    const on = (e) => {
      if (e.detail !== 'project' && e.detail !== 'barnet') return;
      setView('city');
      setSource(e.detail);
    };
    window.addEventListener('aa-map-source', on);
    return () => window.removeEventListener('aa-map-source', on);
  }, []);
  const onBarnet = view === 'city' && !external && source === 'barnet';
  useEffect(() => {
    if (!onBarnet || barnet) return;
    import('../data/barnet-city.json').then((x) => setBarnet(x.default), () => setBarnetError('Barnet’s log could not be loaded.'));
  }, [onBarnet, barnet]);

  const start = () => {
    cancelAnimationFrame(raf.current);
    const began = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - began) / PLAY_MS);
      setPlay(p);
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => {
    if (play === 0) start();
    return () => cancelAnimationFrame(raf.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const L = useMemo(() => layout(m), [m]);
  const until = play == null ? Infinity : L.t0 + play * L.span;
  const shown = m.dots.filter((d) => t(d.received) <= until);
  const matchedNow = shown.filter((d) => d.kind === 'same' || d.kind === 'partial').length;
  const h = m.headline;
  const running = play != null && play < 1 && !onBarnet;
  // with Barnet's city on screen, the banner speaks for Barnet's log, not the demo council
  const bh = onBarnet && barnet ? {
    matched: barnet.matched,
    requests: barnet.requests,
    hours: Math.round(barnet.requests * (barnet.checked.share / 100) * h.hoursPerRequest),
    subjects: barnet.subjects.filter((x) => x.n >= 3).length,
  } : null;

  return (
    <div className="stack map">
      <div className="map-hero">
        <div className="map-hero-main">
          {bh ? (
            <>
              <span className="map-hero-n num" aria-live="off">{num(bh.matched)}<span className="map-hero-of"> of {num(bh.requests)}</span></span>
              <span className="map-hero-text">real Barnet requests matched an earlier answer the day they arrived.</span>
              <span className="map-hero-real small">In a judged sample, about {barnet.checked.share}% had truly been answered before ({barnet.checked.low} to {barnet.checked.high}%).</span>
            </>
          ) : (
            <>
              <span className="map-hero-n num" aria-live="off">{num(running ? matchedNow : h.matched)}<span className="map-hero-of"> of {num(running ? shown.length : h.requests)}</span></span>
              <span className="map-hero-text">{external ? 'requests matched an earlier answer the day they arrived.' : 'requests had already been answered the day they arrived.'}</span>
              {m.demo && REAL_DATA && <span className="map-hero-real small">{REAL_DATA.line}</span>}
              {external && <span className="map-hero-real small">{MATCHES_RIGHT}</span>}
            </>
          )}
        </div>
        <div className="map-hero-side">
          <div className="stack-xs">
            <span className="map-stat num">{num(bh ? bh.hours : running ? Math.round(matchedNow * h.hoursPerRequest) : h.hours)} h</span>
            <span className="small muted">{bh ? `of officer time on requests answered before, at the judged ${barnet.checked.share}%*` : external ? 'of officer time on requests that matched*' : 'of officer time went into questions already answered*'}</span>
          </div>
          <div className="stack-xs">
            {bh ? (
              <>
                <span className="map-stat num map-stat-warn">{num(bh.subjects)}</span>
                <span className="small muted">subjects asked 3+ times</span>
              </>
            ) : external && !m.publishedKnown ? (
              <>
                <span className="map-stat num map-stat-warn">{num(h.askedThrice)}</span>
                <span className="small muted">{h.askedThrice === 1 ? 'subject' : 'subjects'} asked 3+ times</span>
              </>
            ) : (
              <>
                <span className="map-stat num map-stat-warn">{h.unpublished}</span>
                <span className="small muted">{h.unpublished === 1 ? 'subject' : 'subjects'} asked {h.askedThrice > 0 ? '3+ times' : 'often'} and not published</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="row-between map-toolbar">
        {(m.subjects?.length ?? 0) > 0 ? (
          <div className="seg" role="group" aria-label="View">
            <button type="button" className={`seg-btn${view === 'timeline' ? ' seg-on' : ''}`} aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M1 12l4-5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>Timeline
            </button>
            <button type="button" className={`seg-btn${view === 'city' ? ' seg-on' : ''}`} aria-pressed={view === 'city'} onClick={() => setView('city')}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 14V8h3v6M6.5 14V3h3v11M11 14V6h3v8M1 14.5h14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>City
            </button>
          </div>
        ) : <span />}
        {view === 'city' ? (
          !external && (
            <div className="seg" role="group" aria-label="Whose requests">
              <button type="button" className={`seg-btn${source === 'project' ? ' seg-on' : ''}`} aria-pressed={source === 'project'} onClick={() => setSource('project')}>{m.demo ? 'Demo council' : 'Your requests'}</button>
              <button type="button" className={`seg-btn${source === 'barnet' ? ' seg-on' : ''}`} aria-pressed={source === 'barnet'} onClick={() => setSource('barnet')}>Barnet’s real log</button>
            </div>
          )
        ) : (
          <button type="button" className="btn btn-sm map-play" onClick={() => { setPlay(0); start(); }} disabled={running}>
            {running ? 'Replaying…' : t(m.to) - t(m.from) > 400 * DAY ? 'Replay it' : 'Replay the year'}
          </button>
        )}
      </div>

      {view === 'city' ? <CityPanel m={m} external={external} source={external ? 'project' : source} barnet={barnet} error={barnetError} /> : <>
      <figure className="map-figure">
        <div className="row-between map-bar">
          <div className="map-legend small" aria-label="Legend">
            {LEGEND.map((k) => <span key={k}><i className={`map-key ${DOT[k].cls}`} />{DOT[k].short}</span>)}
            <span><i className="map-key-thread" />Line to the answer it could reuse</span>
          </div>
        </div>
        <div className="map-canvas">
          <MapSvg m={m} play={play} onPick={setPicked} picked={picked} hover={hover} setHover={setHover} external={external} />
          {hover && <Tip m={m} hover={hover} />}
        </div>
        <figcaption className="small subtlest">
          Each row is a subject asked more than once. Each line runs back to the earlier answer a request could have
          reused, counting only answers given before it arrived.
        </figcaption>
      </figure>

      {picked != null && m.lanes[picked] && <LaneDetail m={m} lane={m.lanes[picked]} onClose={() => setPicked(null)} external={external} />}

      <details className="small">
        <summary>Show as a table</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead><tr><th>Subject</th><th className="num">Times asked</th><th>First answer</th><th className="num">Could reuse it</th><th>Disclosure log</th></tr></thead>
            <tbody>
              {m.lanes.map((l) => (
                <tr key={l.id}>
                  <td>{l.title}</td>
                  <td className="num">{l.asks}{l.requests > l.asks ? ` (${l.requests})` : ''}</td>
                  <td>{l.firstAnswer ? <Ref id={l.firstAnswer} external={external} /> : '–'}</td>
                  <td className="num">{l.repeatsAnswered}</td>
                  <td>{l.published ? 'Published' : l.shouldPublish ? 'Not published' : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      </>}
      <p className="cite">
        * At {hoursText(h.hoursPerRequest)} a request
        {h.hoursPerRequest === 5.35 ? ', the average for public authorities outside central government (Ipsos MORI for the Ministry of Justice, 2012)' : ''}.
        You can change it in the app's settings.{m.demo ? ' Demo data: Wrenmouth City Council is fictional.' : ''}
      </p>
    </div>
  );
}

export default function RepeatMap({ projectKey }) {
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('repeatMap', { projectKey }).then(setM, (e) => setError(errorText(e)));
  }, [projectKey]);
  if (error) return <div className="banner banner-error">{error}</div>;
  if (!m) return <div className="skeleton" style={{ height: 420, borderRadius: 8 }} aria-busy="true" />;
  return (
    <div className="stack-lg">
      {m.dots.length ? <MapView m={m} /> : <div className="card card-sunken small">No requests yet. The map fills in as requests arrive.</div>}
      <ImportMap sample={m.demo} hoursPerRequest={m.headline?.hoursPerRequest} />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { formatDate, plural } from '../format.js';
import { REAL_DATA } from '../proofResults.js';

// The proof page: the project's own history replayed request by request, using only answers given before each
// request arrived. On the demo it illustrates the method; the real-data result is shown beside it, as measured.

const DOT = { same: 'var(--ok-bold)', partial: 'var(--accent-bold)', period: 'var(--border-bold)', related: 'var(--border-bold)' };
const DAY = 864e5;
const t = (d) => Date.parse(`${d}T00:00:00Z`);
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '0%');

function Timeline({ points }) {
  if (!points.length) return null;
  const W = 720;
  const H = 64;
  const start = t(points[0].received);
  const end = Math.max(t(points.at(-1).received), start + DAY);
  const x = (d) => 8 + ((t(d) - start) / (end - start)) * (W - 16);
  // stack requests that arrived on nearby days so a round-robin reads as a column
  const used = new Map();
  const dots = points.map((p) => {
    const col = Math.round(x(p.received) / 7);
    const n = used.get(col) ?? 0;
    used.set(col, n + 1);
    return { ...p, cx: col * 7, cy: H - 10 - n * 7 };
  });
  const years = [];
  for (let y = new Date(start).getUTCFullYear() + 1; t(`${y}-01-01`) <= end; y++) years.push(y);
  return (
    <figure className="proof-timeline">
      <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={`${points.length} requests over time; green and purple ones had an earlier answer when they arrived`}>
        {years.map((y) => (
          <g key={y}>
            <line x1={x(`${y}-01-01`)} x2={x(`${y}-01-01`)} y1={4} y2={H} stroke="var(--border)" />
            <text x={x(`${y}-01-01`) + 3} y={H + 12} fontSize="10" fill="var(--subtlest)">{y}</text>
          </g>
        ))}
        {dots.map((d) => (
          <circle key={d.key} cx={d.cx} cy={Math.max(d.cy, 4)} r={3} fill={DOT[d.kind] ?? 'var(--neutral-bg)'} stroke={d.kind ? 'none' : 'var(--border-bold)'} strokeWidth={0.6}>
            <title>{`${d.key}, ${formatDate(d.received, { year: true })}${d.source ? `: answered before as ${d.source}` : ''}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="row small muted">
        <span><i className="dot" style={{ background: DOT.same }} /> Asked and answered</span>
        <span><i className="dot" style={{ background: DOT.partial }} /> Partly answered</span>
        <span><i className="dot" style={{ background: DOT.period }} /> Same subject, other years, or related</span>
        <span><i className="dot dot-empty" /> New subject</span>
      </figcaption>
    </figure>
  );
}

function RealData() {
  if (!REAL_DATA) {
    return (
      <div className="card card-sunken stack-xs">
        <span className="strong">Real data: pre-registered, not run yet</span>
        <span className="small">
          The same replay on five years of a London council's published FOI log is written down before it is run: data,
          method, measures and the hand-check. The result goes here as measured, whatever it is.
        </span>
      </div>
    );
  }
  const r = REAL_DATA;
  return (
    <div className="card stack">
      <div className="stack-xs">
        <span className="strong">Real data: {r.source}</span>
        <span className="small muted">{r.period} · {r.requests.toLocaleString('en-GB')} requests replayed · pre-registered before the run</span>
      </div>
      <div className="kpis">
        <div className="kpi kpi-static kpi-ok"><span className="kpi-n">{r.estimate}</span><span className="kpi-label">already answered once, by hand-check ({r.interval})</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{r.precision}</span><span className="kpi-label">of {r.judged} suggestions checked were useful</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{r.baseline}</span><span className="kpi-label">found by exact title match alone</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{r.afterThird.toLocaleString('en-GB')}</span><span className="kpi-label">arrived after their subject's third ask</span></div>
      </div>
      <p className="cite">{r.note}</p>
    </div>
  );
}

export default function Proof({ projectKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('proof', { projectKey }).then(setData, (e) => setError(errorText(e)));
  }, [projectKey]);

  if (error) return <div className="banner banner-error">{error}</div>;
  if (!data) return <div className="stack"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 120 }} /></div>;

  const d = data;
  return (
    <div className="stack-lg">
      <p>
        Every request in {d.projectKey}, replayed on the day it arrived, using only answers given <em>before</em> that day.
        Nothing later is known to it.
      </p>
      {d.demo && (
        <div className="banner banner-info">
          This project is the Wrenmouth demo, which is made up. Here the replay shows how the method works; it proves
          nothing. The real-data result is below.
        </div>
      )}
      <div className="kpis">
        <div className="kpi kpi-static kpi-ok"><span className="kpi-n">{pct(d.matched, d.requests)}</span><span className="kpi-label">{d.matched} of {plural(d.requests, 'request')} had an earlier answer the day they arrived</span></div>
        <div className="kpi kpi-static kpi-info"><span className="kpi-n">{d.pointToPublished}</span><span className="kpi-label">could have been pointed to a published answer</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{d.roundRobins.requests}</span><span className="kpi-label">came in {plural(d.roundRobins.groups, 'round-robin')}, answerable once each</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{d.repeats.subjects}</span><span className="kpi-label">subjects reached three asks</span></div>
      </div>
      <Timeline points={d.timeline} />
      {!!d.examples.length && (
        <section className="stack">
          <h2 className="section-title">What it would have said</h2>
          <ul className="list">
            {d.examples.map((e) => (
              <li key={e.key} className="card stack-xs">
                <span><IssueLink issueKey={e.key} /> {e.title} <span className="small muted">· arrived {formatDate(e.received, { year: true })}</span></span>
                <span className="small">
                  {e.best.kind === 'partial' ? 'Partly answered' : 'Asked and answered'} as <IssueLink issueKey={e.best.key} /> {e.best.title},{' '}
                  {plural(Math.round((t(e.received) - t(e.best.answeredOn)) / DAY), 'day')} before.
                  {e.best.publishedThen ? ' Already on the disclosure log.' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <RealData />
    </div>
  );
}

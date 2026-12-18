import React from 'react';
import IssueLink from './IssueLink.jsx';
import PageLink from './PageLink.jsx';
import Publish from './Publish.jsx';
import { formatDate } from '../format.js';
import { SEASONS } from '../proofResults.js';

const DAY = 86_400_000;
const ms = (iso) => Date.parse(`${iso}T00:00:00Z`);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (iso) => `${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/**
 * The last three years stacked, each row a year centred on the expected date, so asks at the same time of year line
 * up in one column. The ring is where the next one is expected.
 */
export function YearStrip({ asked, expected, today, width = 260, tolerance = 45 }) {
  const ROW = 16;
  const left = 34;
  const right = 6;
  const half = 182;
  const H = ROW * 3 + 16;
  const center = ms(expected);
  const w = width - left - right;
  const x = (off) => left + ((off + half) / (half * 2)) * w;
  const rows = [2, 1, 0].map((k, i) => {
    const mid = center - k * 365 * DAY;
    const y = 8 + i * ROW;
    const dots = asked.map((d) => (ms(d) - mid) / DAY).filter((off) => Math.abs(off) <= half);
    return { k, y, year: new Date(mid).getUTCFullYear(), dots };
  });
  const shown = asked.filter((d) => ms(d) >= center - (2 * 365 + half) * DAY);
  const label = `Asked ${shown.map(monthYear).join(', ')}. Expected around ${formatDate(expected)}.`;
  const monthAt = (off) => MON[new Date(center + off * DAY).getUTCMonth()];
  const tOff = today ? (ms(today) - center) / DAY : null;
  return (
    <svg className="year-strip" viewBox={`0 0 ${width} ${H}`} width="100%" height={H} role="img" aria-label={label}>
      <rect x={x(-tolerance)} y={1} width={x(tolerance) - x(-tolerance)} height={ROW * 3} rx={4} className="ys-band" />
      {rows.map((r) => (
        <g key={r.k}>
          <text x={0} y={r.y + 4} className="ys-year">{r.year}</text>
          <line x1={x(-half)} x2={x(half)} y1={r.y} y2={r.y} className="ys-base" />
          {r.dots.map((off) => <circle key={off} cx={x(off)} cy={r.y} r={4.5} className="ys-ask" />)}
          {r.k === 0 && tOff !== null && Math.abs(tOff) <= half && Math.abs(tOff) > 3 && (
            <line x1={x(tOff)} x2={x(tOff)} y1={r.y - 6} y2={r.y + 6} className="ys-today" />
          )}
          {r.k === 0 && <circle cx={x(0)} cy={r.y} r={5.5} className="ys-next" />}
        </g>
      ))}
      {[-half + 15, 0, half - 15].map((off) => (
        <text key={off} x={x(off)} y={H - 1} textAnchor="middle" className="ys-year">{monthAt(off)}</text>
      ))}
    </svg>
  );
}

export default function LikelySoon({ items, today, onPublished }) {
  if (!items?.length) return null;
  return (
    <section className="stack" aria-labelledby="likely-title">
      <h2 className="desk-h2" id="likely-title">Likely soon</h2>
      <p className="small subtlest rail-why">Asked at this time of year in each of the last two years.</p>
      <ul className="list">
        {items.map((s) => {
          const soon = Math.round((ms(s.expected) - ms(today)) / DAY);
          const when = soon <= 7 ? 'Expected about now' : `Expected around ${formatDate(s.expected, { year: s.expected.slice(0, 4) !== today.slice(0, 4) })}`;
          return (
            <li key={s.key} className="card stack rail-card">
              <span className="strong">{s.title}</span>
              <YearStrip asked={s.asked} expected={s.expected} today={today} />
              <span className="small muted">
                {when}.{' '}
                {s.source && (s.source.published
                  ? <>Last answer: <PageLink url={s.source.published.url}>{s.source.published.title ?? s.source.title}</PageLink>.</>
                  : <>Last answer: <IssueLink issueKey={s.source.key} />, not published.</>)}
              </span>
              {s.source && !s.source.published && <Publish sourceKey={s.source.key} compact onPublished={onPublished} />}
            </li>
          );
        })}
      </ul>
      <p className="small subtlest">{SEASONS}</p>
    </section>
  );
}

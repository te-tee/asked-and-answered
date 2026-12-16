import React, { useEffect, useState } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { formatDate, plural } from '../format.js';
import { REAL_DATA } from '../proofResults.js';
import { lz } from '../components/kinds.js';
import PageLink from '../components/PageLink.jsx';
import ImportReplay from '../components/ImportReplay.jsx';

// The proof page: the project's own history replayed request by request, using only answers given before each
// request arrived. On the demo it illustrates the method; the real-data result is shown beside it, as measured.

const DAY = 864e5;
const t = (d) => Date.parse(`${d}T00:00:00Z`);
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '0%');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SERIES = [
  { k: 'same', label: 'Answered before', cls: 'bar-same' },
  { k: 'partial', label: 'Partly answered before', cls: 'bar-partial' },
  { k: 'other', label: 'New question', cls: 'bar-other' },
];

const periodName = (id, unit, long = false) => {
  const [y, rest] = id.split('-');
  if (unit === 'quarter') return `${rest} ${y}`;
  return long ? `${MONTHS[Number(rest) - 1]} ${y}` : MONTHS[Number(rest) - 1];
};

/** Requests per month, stacked by what was already answered the day each arrived. */
function MonthChart({ buckets }) {
  const [hover, setHover] = useState(null);
  const rows = buckets.rows;
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.map((r) => r.same + r.partial + r.other));
  const step = max > 20 ? 10 : max > 8 ? 5 : 2;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const per = buckets.unit === 'quarter' ? 'quarter' : 'month';
  const h = rows[hover];
  return (
    <figure className="chart" aria-label={`Requests per ${per}, by whether they had been answered before`}>
      <div className="chart-legend small">
        {SERIES.map((s) => <span key={s.k}><i className={`swatch ${s.cls}`} />{s.label}</span>)}
      </div>
      <div className="chart-plot">
        <div className="chart-y" aria-hidden="true">
          {ticks.slice().reverse().map((v) => <span key={v}>{v}</span>)}
        </div>
        <div className="chart-area">
          {ticks.map((v) => <i key={v} className="chart-grid" style={{ bottom: `${(v / top) * 100}%` }} />)}
          <div className="chart-bars" style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }} onMouseLeave={() => setHover(null)}>
            {rows.map((r, i) => {
              const total = r.same + r.partial + r.other;
              return (
                <button
                  type="button"
                  key={r.id}
                  className={`chart-col${hover === i ? ' chart-col-on' : ''}`}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${periodName(r.id, buckets.unit, true)}: ${total} requests, ${r.same} answered before, ${r.partial} partly`}
                >
                  <span className="chart-stack" style={{ height: `${(total / top) * 100}%` }}>
                    {SERIES.map((s) => r[s.k] > 0 && <i key={s.k} className={`bar ${s.cls}`} style={{ flexGrow: r[s.k] }} />)}
                  </span>
                </button>
              );
            })}
          </div>
          {h && (
            <div className={`chart-tip${hover > rows.length * 0.7 ? ' chart-tip-end' : hover < rows.length * 0.3 ? ' chart-tip-start' : ''}`} role="status" style={{ left: `${((hover + 0.5) / rows.length) * 100}%` }}>
              <div className="strong">{periodName(h.id, buckets.unit, true)}</div>
              {SERIES.map((s) => <div key={s.k} className="chart-tip-row"><span><i className={`swatch ${s.cls}`} />{s.label}</span><span className="strong num">{h[s.k]}</span></div>)}
            </div>
          )}
        </div>
      </div>
      <div className="chart-x small subtlest" style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }} aria-hidden="true">
        {rows.map((r, i) => {
          const m = r.id.split('-')[1];
          const show = buckets.unit === 'quarter' ? m === 'Q1' || i === 0 : i === 0 || m === '01' || (rows.length <= 14) || ['04', '07', '10'].includes(m);
          return <span key={r.id}>{show ? (m === '01' || m === 'Q1' || i === 0 ? periodName(r.id, buckets.unit, true) : periodName(r.id, buckets.unit)) : ''}</span>;
        })}
      </div>
      <details className="small">
        <summary>Show as a table</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead><tr><th>{per === 'quarter' ? 'Quarter' : 'Month'}</th>{SERIES.map((s) => <th key={s.k} className="num">{s.label}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{periodName(r.id, buckets.unit, true)}</td>{SERIES.map((s) => <td key={s.k} className="num">{r[s.k]}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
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

/** A request reference: a Jira link for this project's requests, plain text (or its published page) for an imported log. */
function Ref({ id, external, url }) {
  if (!external) return <IssueLink issueKey={id} />;
  return url ? <PageLink url={url}><span className="replay-ref">{id}</span></PageLink> : <span className="replay-ref">{id}</span>;
}

/** The replay's results, for this project's own history or for a log someone brought in. */
export function ProofView({ d, external = false, scope }) {
  const [all, setAll] = useState(false);
  const examples = all ? d.examples : d.examples.slice(0, 4);
  return (
    <div className="stack-lg">
      <section className="proof-hero">
        <div className="proof-hero-n">{pct(d.matched, d.requests)}</div>
        <div className="stack-xs">
          <h2 className="proof-hero-title">{d.matched} of {plural(d.requests, 'request')} had already been answered the day they arrived</h2>
          <p className="muted">
            Every request in {scope}, replayed in the order it came in, with only the answers given before that day.
            Each of these {d.matched} would have started from a draft instead of a search.
          </p>
        </div>
      </section>
      <div className="kpis">
        {!external || d.pointToPublished ? (
          <div className="kpi kpi-static kpi-info"><span className="kpi-n">{d.pointToPublished}</span><span className="kpi-label">could have been pointed to an answer already on the disclosure log</span></div>
        ) : null}
        <div className="kpi kpi-static"><span className="kpi-n">{d.roundRobins.requests}</span><span className="kpi-label">came in {plural(d.roundRobins.groups, 'round-robin')}, so {plural(d.roundRobins.groups, 'answer')} could have covered them</span></div>
        <div className="kpi kpi-static"><span className="kpi-n">{d.repeats.subjects}</span><span className="kpi-label">subjects were asked three times, the point to publish them</span></div>
        {external && <div className="kpi kpi-static"><span className="kpi-n">{d.repeats.afterThird}</span><span className="kpi-label">requests came after their subject's third ask, when a published answer could have served them</span></div>}
      </div>
      <section className="card stack">
        <h2 className="section-title">Each {d.buckets?.unit === 'quarter' ? 'quarter' : 'month'}, what had been answered before</h2>
        {d.buckets && <MonthChart buckets={d.buckets} />}
      </section>
      {!!d.examples.length && (
        <section className="stack">
          <h2 className="section-title">What it would have said</h2>
          <ul className="replay-list">
            {examples.map((e) => {
              const days = Math.round((t(e.received) - t(e.best.answeredOn)) / DAY);
              return (
                <li key={e.key} className="replay-row">
                  <div className="stack-xs replay-q">
                    <span><Ref id={e.key} external={external} /> {e.title}</span>
                    <span className="small subtlest">Arrived {formatDate(e.received, { year: true })}</span>
                  </div>
                  <span className="replay-arrow" aria-hidden="true">→</span>
                  <div className="stack-xs replay-a">
                    <span className="row" style={{ gap: 6 }}>
                      <span className={lz(e.best.kind === 'partial' ? 'accent' : 'ok')}>{e.best.kind === 'partial' ? 'Partly answered' : 'Answered'}</span>
                      <span><Ref id={e.best.key} external={external} url={e.best.url} /> {e.best.title}</span>
                    </span>
                    <span className="small subtlest">{plural(days, 'day')} earlier{e.best.publishedThen ? ', already on the disclosure log' : ''}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {d.examples.length > 4 && !all && <button type="button" className="btn btn-subtle" onClick={() => setAll(true)}>Show {d.examples.length - 4} more</button>}
        </section>
      )}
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
  if (!data) return <div className="stack"><div className="skeleton" style={{ height: 96 }} /><div className="skeleton" style={{ height: 220 }} /></div>;
  return (
    <div className="stack-lg">
      {data.demo && (
        <div className="banner banner-info small">
          Wrenmouth is a made-up council, so this replay shows how the method works and proves nothing. Try it on a real
          log at the end of this page.
        </div>
      )}
      <ProofView d={data} scope={data.projectKey} />
      <ImportReplay sample={data.demo} View={ProofView} />
      <RealData />
    </div>
  );
}

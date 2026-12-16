import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { KIND_TONE, lz } from '../components/kinds.js';
import { formatDate, plural } from '../format.js';

const TONE_PILL = { ok: 'pill pill-ok', warn: 'pill pill-warn', danger: 'pill pill-danger', paused: 'pill pill-paused', done: 'pill pill-ok', late: 'pill pill-warn' };
const FILTERS = [
  ['all', 'All open'],
  ['week', 'Due in 7 days'],
  ['asked', 'Asked before'],
  ['rr', 'Round-robin'],
];

function Kpi({ n, label, tone, onClick, active }) {
  return (
    <button type="button" className={`kpi${tone ? ` kpi-${tone}` : ''}${active ? ' kpi-active' : ''}`} onClick={onClick} aria-pressed={active}>
      <span className="kpi-n">{n}</span>
      <span className="kpi-label">{label}</span>
    </button>
  );
}

export default function Desk({ context }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(() => call('desk', { projectKey: context?.extension?.project?.key }).then(setData, (e) => setError(errorText(e))), [context]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="desk"><div className="banner banner-error">{error}</div></div>;
  if (!data) return <div className="desk"><div className="skeleton" style={{ width: 240, height: 28 }} /><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { stats, open, roundRobins, publishCandidates } = data;
  const weekEnd = new Date(Date.parse(`${data.today}T00:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
  const shown = open.filter((o) => {
    if (filter === 'week') return o.clock.state !== 'paused' && o.clock.dueDate && o.clock.dueDate <= weekEnd;
    if (filter === 'asked') return o.best && (o.best.kind === 'same' || o.best.kind === 'partial');
    if (filter === 'rr') return !!o.roundRobin;
    return true;
  });
  // A round-robin reads as one request: show its first request and fold the rest in, unless that's the filter.
  const rows = filter === 'rr' ? shown : shown.filter((o) => !o.roundRobin || o.roundRobin.isLead);
  const toggle = (f) => () => setFilter(filter === f ? 'all' : f);

  return (
    <div className="desk">
      <header className="stack">
        <h1>Records desk</h1>
        <p className="muted">{data.config.orgName} · {data.projectKey} · {formatDate(data.today, { weekday: true, year: true })}</p>
      </header>

      <div className="kpis">
        <Kpi n={stats.open} label="open requests" onClick={() => setFilter('all')} active={filter === 'all'} />
        <Kpi n={stats.overdue + stats.dueThisWeek} label={`due in 7 days${stats.overdue ? `, ${stats.overdue} overdue` : ''}`} tone={stats.overdue ? 'danger' : 'warn'} onClick={toggle('week')} active={filter === 'week'} />
        <Kpi n={stats.askedBefore} label="asked and answered before" tone="ok" onClick={toggle('asked')} active={filter === 'asked'} />
        <Kpi n={stats.inRoundRobin} label={`in ${plural(roundRobins.length, 'round-robin')}`} tone="info" onClick={toggle('rr')} active={filter === 'rr'} />
      </div>

      {!!publishCandidates.length && (
        <section className="stack">
          <h2 className="section-title">Asked three times or more, nothing published</h2>
          <ul className="list">
            {publishCandidates.map((c) => (
              <li key={c.keys.join()} className="card row-between">
                <div className="stack grow">
                  <span className="strong">{c.sourceTitle}</span>
                  <span className="small muted">
                    Asked {plural(c.count, 'time')} since {formatDate(c.first, { year: true })}: {c.keys.map((k, i) => <React.Fragment key={k}>{i ? ', ' : ''}<IssueLink issueKey={k} /></React.Fragment>)}
                  </span>
                </div>
                <span className="lozenge lz-warn">Publish candidate</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!roundRobins.length && (
        <section className="stack">
          <h2 className="section-title">Round-robins</h2>
          <ul className="list">
            {roundRobins.map((g) => (
              <li key={g.lead} className="card row-between">
                <div className="stack grow">
                  <span className="strong">{g.title}</span>
                  <span className="small muted">
                    {g.size} near-identical requests from {plural(g.requesters, 'requester')}, {formatDate(g.firstReceived)} to {formatDate(g.lastReceived)}. First: <IssueLink issueKey={g.lead} />
                  </span>
                </div>
                <span className="lozenge lz-info">Answer once</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack">
        <div className="row-between">
          <h2 className="section-title">Open requests by legal deadline</h2>
          <div className="row" role="group" aria-label="Filter">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" className={`btn btn-sm${filter === id ? ' btn-selected' : ' btn-subtle'}`} onClick={() => setFilter(id)} aria-pressed={filter === id}>{label}</button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Request</th><th>Received</th><th>Deadline</th><th>Asked before</th></tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.key}>
                  <td>
                    <div className="stack-xs">
                      <span><IssueLink issueKey={o.key} /> {o.title}</span>
                      {o.roundRobin?.isLead && filter !== 'rr' ? (
                        <span className="row small">
                          <span className="lozenge lz-info">Round-robin of {o.roundRobin.size}</span>
                          <button type="button" className="btn btn-link small" onClick={() => setFilter('rr')}>Show all {o.roundRobin.size}</button>
                        </span>
                      ) : (
                        <span className="small muted">{o.requester?.name}{o.requester?.org ? `, ${o.requester.org}` : ''}{o.roundRobin ? ` · round-robin of ${o.roundRobin.size}` : ''}</span>
                      )}
                    </div>
                  </td>
                  <td className="nowrap small">{formatDate(o.received)}</td>
                  <td className="nowrap">
                    <div className="stack-xs">
                      <span className={TONE_PILL[o.clock.badge.tone] ?? 'pill'}>{o.clock.badge.text}</span>
                      {o.clock.dueDate && o.clock.state !== 'paused' && <span className="small muted">{formatDate(o.clock.dueDate, { weekday: true })}</span>}
                    </div>
                  </td>
                  <td>
                    {o.best ? (
                      <div className="stack-xs">
                        <span className={lz(KIND_TONE[o.best.kind])}>{o.best.label}</span>
                        <span className="small"><IssueLink issueKey={o.best.key} /> {o.best.title}</span>
                      </div>
                    ) : (
                      <span className="small subtlest">New subject</span>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={4} className="muted">Nothing here.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="cite">Deadlines are operational, worked out from each law's rules and your settings. They are not legal advice.</p>
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { KIND_TONE, lz } from '../components/kinds.js';
import { formatDate, plural } from '../format.js';
import Publish from '../components/Publish.jsx';
import PageLink from '../components/PageLink.jsx';
import Proof from './Proof.jsx';
import RepeatMap from './RepeatMap.jsx';
import Compliance from './Compliance.jsx';
import AnswerDraft from '../components/AnswerDraft.jsx';
import { OUTCOME } from '../components/kinds.js';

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

const TABS = ['desk', 'map', 'compliance', 'proof'];
const draftable = (o) => o.best && (o.best.kind === 'same' || o.best.kind === 'partial') && (!o.roundRobin || o.roundRobin.isLead);

/** One request an earlier answer covers: the request, the earlier answer, the deadline, and the draft inline. */
function ReadyRow({ o, onDone }) {
  const [open, setOpen] = useState(false);
  const b = o.best;
  return (
    <li className={`ready${open ? ' ready-open' : ''}`}>
      <div className="ready-row">
        <div className="stack-xs ready-req">
          <span className="ready-title"><IssueLink issueKey={o.key} /> {o.title}</span>
          <span className="small muted">
            {o.requester?.name}{o.requester?.org ? `, ${o.requester.org}` : ''}
            {o.roundRobin ? <> · <span className="lozenge lz-info">Round-robin of {o.roundRobin.size}</span></> : null}
          </span>
        </div>
        <div className="stack-xs ready-src">
          <span className="row small" style={{ gap: 6 }}>
            <span className={lz(KIND_TONE[b.kind])}>{b.label}</span>
            {b.published?.url && <span className="lozenge lz-ok">Published</span>}
          </span>
          <span className="small"><IssueLink issueKey={b.key} /> {b.title}</span>
          <span className="small subtlest">{b.periodNote ?? (b.answeredAt ? `${OUTCOME[b.outcome] ?? 'Answered'} ${formatDate(b.answeredAt, { year: true })}` : '')}</span>
        </div>
        <div className="stack-xs ready-due">
          <span className={TONE_PILL[o.clock.badge.tone] ?? 'pill'}>{o.clock.badge.text}</span>
          {o.clock.dueDate && o.clock.state !== 'paused' && <span className="small muted">Due {formatDate(o.clock.dueDate, { weekday: true })}</span>}
        </div>
        <div className="ready-act">
          {!open && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
              {o.roundRobin ? `Answer all ${o.roundRobin.size}` : 'Draft answer'}
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="ready-draft">
          <AnswerDraft
            issueKey={o.key}
            sourceKey={b.key}
            requester={o.requester}
            roundRobin={o.roundRobin}
            onCancel={() => setOpen(false)}
            onDone={(mode) => onDone(o, mode)}
          />
        </div>
      )}
    </li>
  );
}

export default function Desk({ context }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [tab, setTab] = useState(() => {
    try {
      const t = window.sessionStorage?.getItem('aa-desk-tab');
      if (t) window.sessionStorage.removeItem('aa-desk-tab');
      return TABS.includes(t) ? t : 'desk';
    } catch {
      return 'desk';
    }
  });
  useEffect(() => {
    const onTab = (e) => TABS.includes(e.detail) && setTab(e.detail);
    window.addEventListener('aa-desk-tab', onTab);
    return () => window.removeEventListener('aa-desk-tab', onTab);
  }, []);
  const [notice, setNotice] = useState(null);
  const [all, setAll] = useState(false);

  const load = useCallback(() => call('desk', { projectKey: context?.extension?.project?.key }).then(setData, (e) => setError(errorText(e))), [context]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="desk"><div className="banner banner-error">{error}</div></div>;
  if (!data) {
    return (
      <div className="desk" aria-busy="true">
        <div className="skeleton" style={{ width: 220, height: 28 }} />
        <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 78, borderRadius: 8 }} />)}</div>
        <div className="skeleton" style={{ height: 200, borderRadius: 8 }} />
      </div>
    );
  }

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
  const ready = open.filter(draftable);
  const answeredOne = (o, mode) => {
    setNotice(mode === 'note' ? `Saved a draft on ${o.key} as an internal note.` : o.roundRobin ? `Answered ${o.key} and the other ${o.roundRobin.size - 1} requests in its round-robin from ${o.best.key}.` : `Answered ${o.key} from ${o.best.key}.`);
    load();
  };
  const rrWithoutAnswer = roundRobins.filter((g) => !ready.some((o) => o.key === g.lead));

  return (
    <div className="desk">
      <header className="row-between desk-head">
        <div className="stack" style={{ gap: 4 }}>
          <h1>Records desk</h1>
          <p className="muted">{data.config.orgName} · {formatDate(data.today, { weekday: true, year: true })}</p>
        </div>
        {stats.answeredToday > 0 && <span className="pill pill-ok">{plural(stats.answeredToday, 'request')} answered today</span>}
      </header>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" className="tab" aria-selected={tab === 'desk'} onClick={() => setTab('desk')}>Open requests</button>
        <button type="button" role="tab" className="tab" aria-selected={tab === 'map'} onClick={() => setTab('map')}>Repeat map</button>
        <button type="button" role="tab" className="tab" aria-selected={tab === 'compliance'} onClick={() => setTab('compliance')}>Deadlines</button>
        <button type="button" role="tab" className="tab" aria-selected={tab === 'proof'} onClick={() => setTab('proof')}>Replay: what it would have found</button>
      </div>
      {tab === 'map' ? <RepeatMap projectKey={data.projectKey} /> : tab === 'compliance' ? <Compliance projectKey={data.projectKey} /> : tab === 'proof' ? <Proof projectKey={data.projectKey} /> : <>

      <div className="kpis">
        <Kpi n={stats.open} label="open requests" onClick={() => setFilter('all')} active={filter === 'all'} />
        <Kpi n={stats.overdue + stats.dueThisWeek} label={`due in 7 days${stats.overdue ? `, ${stats.overdue} overdue` : ''}`} tone={stats.overdue ? 'danger' : 'warn'} onClick={toggle('week')} active={filter === 'week'} />
        <Kpi n={stats.askedBefore} label="can be answered from an earlier answer" tone="ok" onClick={toggle('asked')} active={filter === 'asked'} />
        <Kpi n={stats.inRoundRobin} label={`requests in ${plural(roundRobins.length, 'round-robin')}`} tone="info" onClick={toggle('rr')} active={filter === 'rr'} />
      </div>

      <div className="desk-grid">
        <div className="stack-lg desk-main">
          <section className="stack" aria-labelledby="ready-title">
            <div className="row-between">
              <h2 id="ready-title" className="desk-h2">Ready to answer from an earlier answer</h2>
              {!!ready.length && <span className="small muted">{plural(ready.length, 'request')}, soonest deadline first</span>}
            </div>
            {notice && <div className="banner banner-ok" role="status">{notice}</div>}
            {ready.length ? (
              <ul className="ready-list">{ready.map((o) => <ReadyRow key={o.key} o={o} onDone={answeredOne} />)}</ul>
            ) : (
              <div className="empty">
                <span className="strong">Nothing waiting that an earlier answer covers.</span>
                <span className="small muted">New requests that repeat an answered one show up here.</span>
              </div>
            )}
          </section>

          <section className="stack" aria-labelledby="all-title">
            <div className="row-between">
              <h2 id="all-title" className="desk-h2">All open requests by legal deadline</h2>
              <div className="row" role="group" aria-label="Filter">
                {FILTERS.map(([id, label]) => (
                  <button key={id} type="button" className={`btn btn-sm${filter === id ? ' btn-selected' : ' btn-subtle'}`} onClick={() => setFilter(id)} aria-pressed={filter === id}>{label}</button>
                ))}
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Request</th><th>Deadline</th><th>Asked before</th></tr>
                </thead>
                <tbody>
                  {(all ? rows : rows.slice(0, 8)).map((o) => (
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
                            <span className="small muted">{o.requester?.name}{o.requester?.org ? `, ${o.requester.org}` : ''} · received {formatDate(o.received)}{o.roundRobin ? ` · round-robin of ${o.roundRobin.size}` : ''}</span>
                          )}
                        </div>
                      </td>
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
                    <tr><td colSpan={3} className="muted">No open requests match this filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {rows.length > 8 && (
              <div><button type="button" className="btn btn-subtle btn-sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button></div>
            )}
          </section>
        </div>

        <aside className="stack-lg desk-rail" aria-label="Publish and round-robins">
          <section className="stack">
            <h2 className="desk-h2">Publish next</h2>
            {publishCandidates.length ? (
              <ul className="list">
                {publishCandidates.map((c) => (
                  <li key={c.keys.join()} className="card stack rail-card">
                    <span className="strong">{c.sourceTitle}</span>
                    <span className="small muted">
                      Asked {plural(c.count, 'time')} since {formatDate(c.first, { year: true })} and never published: {c.keys.map((k, i) => <React.Fragment key={k}>{i ? ', ' : ''}<IssueLink issueKey={k} /></React.Fragment>)}
                    </span>
                    <Publish sourceKey={c.source} compact onPublished={load} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">Nothing has been asked {data.config.ruleOfThree} times without being published.</p>
            )}
          </section>

          {!!rrWithoutAnswer.length && (
            <section className="stack">
              <h2 className="desk-h2">Round-robins</h2>
              <ul className="list">
                {rrWithoutAnswer.map((g) => (
                  <li key={g.lead} className="card stack rail-card">
                    <span className="strong">{g.title}</span>
                    <span className="small muted">{g.size} near-identical requests from {plural(g.requesters, 'requester')}, {formatDate(g.firstReceived)} to {formatDate(g.lastReceived)}. Answer <IssueLink issueKey={g.lead} /> once and send it to all.</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.disclosure && (
            <section className="stack">
              <h2 className="desk-h2">Disclosure log</h2>
              <div className="card stack rail-card">
                <span><span className="strong">{plural(data.disclosure.published, 'answer')}</span> published{data.disclosure.spaceKey ? ` in the ${data.disclosure.spaceKey} space` : ''}.</span>
                <ul className="rail-links">
                  {data.disclosure.recent.map((p) => (
                    <li key={p.key} className="small"><PageLink url={p.url}>{p.title}</PageLink> <span className="subtlest">· {formatDate(p.at, { year: true })}</span></li>
                  ))}
                </ul>
                <div className="small muted rail-foot">
                  {data.disclosure.portal.shown
                    ? `On the portal, published answers were shown to ${plural(data.disclosure.portal.shown, 'person', 'people')} while they wrote a request; ${plural(data.disclosure.portal.opened, 'answer')} opened${data.disclosure.portal.helped ? `, and ${plural(data.disclosure.portal.helped, 'person', 'people')} found what they needed without sending a request` : ''}.`
                    : 'Requesters see these answers on the portal as they type. Nobody has seen one yet.'}
                </div>
              </div>
            </section>
          )}
        </aside>
      </div>
      <p className="cite">Deadlines are operational, worked out from each law's rules and your settings. They are not legal advice.</p>
      </>}
    </div>
  );
}

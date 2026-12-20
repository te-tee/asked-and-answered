import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { KIND_TONE, lz } from '../components/kinds.js';
import { formatDate, plural } from '../format.js';
import Publish from '../components/Publish.jsx';
import PageLink from '../components/PageLink.jsx';
import RepeatMap from './RepeatMap.jsx';
import Compliance from './Compliance.jsx';
import AnswerDraft from '../components/AnswerDraft.jsx';
import { OUTCOME } from '../components/kinds.js';
import { clockPill } from '../components/Clock.jsx';
import { ASKED_AGAIN } from '../proofResults.js';
import LikelySoon from '../components/LikelySoon.jsx';

const FILTERS = [
  ['fresh', 'Needs a fresh answer'],
  ['week', 'Due in 7 days'],
  ['rr', 'Round-robin'],
  ['all', 'All open'],
];

const REDUCED = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts up to n once, quickly, so the numbers land with the page rather than pop in. */
function useCountUp(n, ms = 600) {
  const [v, setV] = useState(REDUCED ? n : 0);
  useEffect(() => {
    if (REDUCED || !n) { setV(n); return undefined; }
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(n * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return v;
}

function Count({ n }) {
  return <span aria-label={String(n)}>{useCountUp(n)}</span>;
}

/** The desk's opening line: how many open requests are already answered, and one press to draft them all. */
function DeskHero({ stats, ready, rr, hours, batch, onDraftAll, onFilter }) {
  const left = ready.filter((o) => !o.drafted).length;
  // Requests covered, counting every member of a round-robin its lead answers.
  const covered = ready.reduce((n, o) => n + (o.roundRobin ? o.roundRobin.size : 1), 0);
  const saved = Math.round(covered * (hours ?? 5.35));
  const due = stats.overdue + stats.dueThisWeek;
  return (
    <section className={`desk-hero${covered ? '' : ' desk-hero-none'}`} aria-label="Summary">
      <div className="desk-hero-main">
        {covered ? (
          <>
            <span className="desk-hero-n"><Count n={covered} /> <span className="desk-hero-of">of {stats.open}</span></span>
            <span className="desk-hero-text">open requests can be answered from an earlier answer.</span>
            {saved > 0 && <span className="small muted">That's about {saved} officer hours if each were answered from scratch.</span>}
            {stats.officerChecks?.checked > 0 && (
              <span className="small muted">
                Officers confirmed {stats.officerChecks.confirmed} of the {stats.officerChecks.checked} suggestions they checked, by answering from them or saying so.
              </span>
            )}
          </>
        ) : (
          <>
            <span className="desk-hero-text">No open request repeats an earlier answer.</span>
            <span className="small muted">When one does, it shows here with its draft ready.</span>
          </>
        )}
      </div>
      <div className="desk-hero-side">
        {!!ready.length && (left ? (
          <div className="desk-hero-cta">
            <button type="button" className="btn btn-primary btn-lg" onClick={onDraftAll} disabled={!!batch}>
              Draft all {left}
            </button>
            {covered > left && left === ready.length && <span className="small muted">{left} drafts answer all {covered}</span>}
          </div>
        ) : (
          <span className="pill pill-ok">Drafts saved for all {ready.length}</span>
        ))}
        <div className="desk-hero-facts">
          {due > 0 && <button type="button" className="chip" onClick={() => onFilter('week')}><span className={`dot ${stats.overdue ? 'dot-danger' : 'dot-warn'}`} />{due} due in 7 days{stats.overdue ? `, ${stats.overdue} overdue` : ''}</button>}
          {rr.length > 0 && <button type="button" className="chip" onClick={() => onFilter('rr')}><span className="dot dot-info" />{plural(rr.length, 'round-robin')} of {stats.inRoundRobin}</button>}
        </div>
      </div>
    </section>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

const TABS = ['desk', 'map', 'compliance'];
// the replay now lives on the repeat map; an old link to it opens the map
const tabOf = (t) => (t === 'proof' ? 'map' : TABS.includes(t) ? t : null);
/** "Ashmere" for "Ashmere Borough Council": the desk's column is narrow. */
const shortCouncil = (n) => n.replace(/\s+(metropolitan |royal )?(borough|district|city|county)?\s*council$/i, '').trim() || n;
const draftable = (o) => o.best && (o.best.kind === 'same' || o.best.kind === 'partial') && (!o.roundRobin || o.roundRobin.isLead);

/** One request an earlier answer covers: the request, the earlier answer, the deadline, and the draft inline. */
function ReadyRow({ o, onDone, i = 0 }) {
  const [open, setOpen] = useState(false);
  const b = o.best;
  return (
    <li className={`ready${open ? ' ready-open' : ''}`} style={{ '--i': i }}>
      <div className="ready-row">
        <div className="stack-xs ready-req">
          <span className="ready-title"><IssueLink issueKey={o.key} /> {o.title}</span>
          <span className="small muted">
            {o.roundRobin ? <span className="lozenge lz-info">Round-robin of {o.roundRobin.size}</span> : o.requester?.name}
            {o.isNew && <span className="lozenge lz-new">New today</span>}
          </span>
        </div>
        <div className="stack-xs ready-src">
          <span className={lz(KIND_TONE[b.kind])}>{b.label}</span>
          <span className="small muted">
            <IssueLink issueKey={b.key} />{' '}
            {b.periodNote ?? (b.answeredAt ? `${(OUTCOME[b.outcome] ?? 'Answered').toLowerCase()}, ${monthYear(b.answeredAt)}` : '')}
          </span>
        </div>
        <div className="ready-due" title={o.clock.dueDate && o.clock.state !== 'paused' ? `Due ${formatDate(o.clock.dueDate, { weekday: true, year: true })}` : undefined}>
          <span className={clockPill(o.clock.badge.tone)}>{o.clock.badge.text}</span>
        </div>
        <div className="ready-act">
          {o.drafted && !open && <span className="lozenge lz-ok ready-drafted">Draft saved</span>}
          {!open && (
            <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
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

/** "Draft all": a draft from the earlier answer on every ready request, saved as internal notes after one yes. */
function DraftAll({ batch, setBatch, onSaved }) {
  useEffect(() => {
    if (batch.step !== 'loading') return;
    call('readyPreview').then(
      (r) => setBatch({ step: 'confirm', items: r.items.filter((x) => !x.drafted) }),
      (e) => setBatch({ step: 'error', error: errorText(e) }),
    );
  }, [batch.step]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    setBatch({ ...batch, step: 'saving' });
    call('saveReadyDrafts', { keys: batch.items.map((x) => x.key) }).then(
      (r) => onSaved(r.saved.length),
      (e) => setBatch({ ...batch, step: 'confirm', error: errorText(e) }),
    );
  };
  if (batch.step === 'loading') return <div className="card batch batch-loading" aria-busy="true"><span className="ai-spin" aria-hidden="true" />Drafting from earlier answers and checking each for personal details…</div>;
  if (batch.step === 'error') return <div className="banner banner-error">{batch.error} <button type="button" className="btn btn-link" onClick={() => setBatch(null)}>Close</button></div>;
  const flagged = batch.items.filter((x) => x.privacy).length;
  return (
    <div className="card batch" role="dialog" aria-label="Draft all ready requests">
      <div className="stack-xs">
        <span className="strong">Save {plural(batch.items.length, 'draft')} as internal notes?</span>
        <span className="small muted">Each draft reuses the earlier answer. The requesters see nothing: you still read and send each one.</span>
      </div>
      <ul className="batch-list">
        {batch.items.map((x) => (
          <li key={x.key}>
            <span><IssueLink issueKey={x.key} /> {x.title}</span>
            <span className="small muted">from {x.from}{x.roundRobin ? `, answers all ${x.roundRobin}` : ''}</span>
            {x.privacy ? <span className="lozenge lz-warn">{x.privacy}</span> : x.needsEdit ? <span className="lozenge lz-info">Gaps to fill in</span> : x.namesChecked === false ? <span className="lozenge lz-warn" title="Names have no fixed pattern and the AI check is off">Names not checked</span> : <span className="lozenge lz-ok">Clean</span>}
          </li>
        ))}
      </ul>
      {flagged > 0 && <p className="small">{flagged === 1 ? 'One draft has' : `${flagged} drafts have`} personal details about someone else. The privacy check will ask to remove them when you send.</p>}
      {batch.error && <div className="banner banner-error small">{batch.error}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={save} disabled={batch.step === 'saving'}>{batch.step === 'saving' ? 'Saving…' : `Save ${plural(batch.items.length, 'draft')}`}</button>
        <button type="button" className="btn btn-subtle" onClick={() => setBatch(null)} disabled={batch.step === 'saving'}>Cancel</button>
      </div>
    </div>
  );
}

export default function Desk({ context }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('fresh');
  const [tab, setTab] = useState(() => {
    try {
      const t = window.sessionStorage?.getItem('aa-desk-tab');
      if (t) window.sessionStorage.removeItem('aa-desk-tab');
      return tabOf(t) ?? 'desk';
    } catch {
      return 'desk';
    }
  });
  useEffect(() => {
    const onTab = (e) => tabOf(e.detail) && setTab(tabOf(e.detail));
    window.addEventListener('aa-desk-tab', onTab);
    return () => window.removeEventListener('aa-desk-tab', onTab);
  }, []);
  const [notice, setNotice] = useState(null);
  const [all, setAll] = useState(false);
  const [batch, setBatch] = useState(null);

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
  const ready = open.filter(draftable);
  // Everything an earlier answer already covers sits in "Ready to answer"; the list below starts with the rest.
  const coveredKeys = new Set(open.filter((o) => ready.some((r) => r.key === o.key || (o.roundRobin && r.key === o.roundRobin.lead))).map((o) => o.key));
  const freshCount = open.length - coveredKeys.size;
  const shown = open.filter((o) => {
    if (filter === 'week') return o.clock.state !== 'paused' && o.clock.dueDate && o.clock.dueDate <= weekEnd;
    if (filter === 'fresh') return !coveredKeys.has(o.key);
    if (filter === 'rr') return !!o.roundRobin;
    return true;
  });
  // A round-robin reads as one request: show its first request and fold the rest in, unless that's the filter.
  const rows = filter === 'rr' ? shown : shown.filter((o) => !o.roundRobin || o.roundRobin.isLead);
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
      </div>
      {tab === 'map' ? <RepeatMap projectKey={data.projectKey} /> : tab === 'compliance' ? <Compliance projectKey={data.projectKey} /> : <>

      <DeskHero stats={stats} ready={ready} rr={roundRobins} hours={data.config.hoursPerRequest} batch={batch} onDraftAll={() => setBatch({ step: 'loading' })} onFilter={(f) => { setFilter(f); document.getElementById('all-title')?.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); }} />

      <section className="stack" aria-labelledby="ready-title">
        <div className="row-between">
          <h2 id="ready-title" className="desk-h2">Ready to answer</h2>
          {!!ready.length && <span className="small muted">Soonest deadline first</span>}
        </div>
        {notice && <div className="banner banner-ok" role="status">{notice}</div>}
        {ready.length ? (
          <>
            {batch && <DraftAll batch={batch} setBatch={setBatch} onSaved={(n) => { setBatch(null); setNotice(`Saved ${plural(n, 'draft')} as internal notes. The requesters see nothing until you send each one.`); load(); }} />}
            <ul className="ready-list">{ready.map((o, i) => <ReadyRow key={o.key} o={o} i={i} onDone={answeredOne} />)}</ul>
          </>
        ) : (
          <div className="empty">
            <span className="strong">Nothing waiting that an earlier answer covers.</span>
            <span className="small muted">New requests that repeat an answered one show up here.</span>
          </div>
        )}
      </section>

      <div className="desk-grid">
        <div className="stack-lg desk-main">
          <section className="stack" aria-labelledby="all-title">
            <div className="row-between">
              <h2 id="all-title" className="desk-h2">Open requests</h2>
              <div className="row" role="group" aria-label="Filter">
                {FILTERS.map(([id, label]) => (
                  <button key={id} type="button" className={`btn btn-sm${filter === id ? ' btn-selected' : ' btn-subtle'}`} onClick={() => setFilter(id)} aria-pressed={filter === id}>{id === 'fresh' ? `${label} (${freshCount})` : id === 'all' ? `All ${open.length}` : label}</button>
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
                            <span className="small muted">{o.requester?.name} · received {formatDate(o.received, { year: false })}</span>
                          )}
                        </div>
                      </td>
                      <td className="nowrap" title={o.clock.dueDate && o.clock.state !== 'paused' ? `Due ${formatDate(o.clock.dueDate, { weekday: true, year: true })}` : undefined}>
                        <span className={clockPill(o.clock.badge.tone)}>{o.clock.badge.text}</span>
                      </td>
                      <td>
                        {!coveredKeys.has(o.key) && o.elsewhere?.length ? (
                          <div className="stack-xs">
                            <span className="lozenge lz-info">Answered elsewhere</span>
                            <span className="small muted">
                              {shortCouncil(o.elsewhere[0].council)}: {(OUTCOME[o.elsewhere[0].outcome] ?? 'answered').toLowerCase()}, {monthYear(o.elsewhere[0].answeredAt)}
                              {o.elsewhere.length > 1 ? ` · ${plural(o.elsewhere.length - 1, 'more council')}` : ''}
                            </span>
                          </div>
                        ) : o.best ? (
                          <div className="stack-xs">
                            <span className={lz(KIND_TONE[o.best.kind])}>{o.best.label}</span>
                            <span className="small muted"><IssueLink issueKey={o.best.key} />{o.best.answeredAt ? `, ${monthYear(o.best.answeredAt)}` : ''}</span>
                          </div>
                        ) : (
                          <span className="small subtlest">New subject</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!rows.length && (
                    <tr><td colSpan={3} className="muted">{filter === 'fresh' ? 'Every open request has an earlier answer to start from.' : 'No open requests match this filter.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {rows.length > 8 && (
              <div><button type="button" className="btn btn-subtle btn-sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button></div>
            )}
          </section>
        </div>

        <aside className="stack-lg desk-rail" aria-label="Publish, likely soon and round-robins">
          <section className="stack">
            <h2 className="desk-h2">Publish next</h2>
            {publishCandidates.length ? (
              <>
              <p className="small subtlest rail-why">{ASKED_AGAIN}</p>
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
              </>
            ) : (
              <p className="small muted">Nothing has been asked {data.config.ruleOfThree} times without being published.</p>
            )}
          </section>

          <LikelySoon items={data.likelySoon} today={data.today} onPublished={load} />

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
                  {data.disclosure.recent.slice(0, 3).map((p) => (
                    <li key={p.key} className="small"><PageLink url={p.url}>{p.title}</PageLink></li>
                  ))}
                </ul>
                <div className="small muted rail-foot">
                  {data.disclosure.portal.shown
                    ? `On the portal, published answers were shown to ${plural(data.disclosure.portal.shown, 'person', 'people')} while they wrote a request; ${plural(data.disclosure.portal.opened, 'answer')} opened${data.disclosure.portal.helped ? `, and ${plural(data.disclosure.portal.helped, 'person', 'people')} found what they needed without sending a request` : ''}.`
                    : 'Shown on the portal as people type a request.'}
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

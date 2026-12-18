import React, { useEffect, useState } from 'react';
import { router } from '@forge/bridge';
import { call, errorText } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import { formatDate, plural } from '../format.js';

// Compliance: the share of requests answered within the legal deadline over twelve months, rated with the ICO's
// bands, what this week's open requests would do to it, and every deadline for the next twenty working days.

const pct = (r) => (r == null ? '–' : `${Math.round(r * 1000) / 10}%`.replace('.0%', '%'));
const BAND_LABEL = { good: 'Good', adequate: 'Adequate', unsatisfactory: 'Unsatisfactory' };
const BAND_TONE = { good: 'ok', adequate: 'warn', unsatisfactory: 'danger' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (m) => MONTHS[Number(m.slice(5, 7)) - 1];
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();

export const FORECAST = {
  late: { label: 'Late already', cls: 'fc-late' },
  'at-risk': { label: 'At risk: nothing earlier to reuse', short: 'At risk', cls: 'fc-risk' },
  ready: { label: 'Earlier answer to start from', short: 'Earlier answer ready', cls: 'fc-ready' },
  'on-track': { label: 'On track', cls: 'fc-track' },
};

function Band({ band }) {
  if (!band) return null;
  return <span className={`pill pill-${BAND_TONE[band]} cmp-band`}>{BAND_LABEL[band]}</span>;
}

/** The ICO's three bands as one bar from 70% to 100%, with where the rate is now and where this week could take it. */
function Gauge({ c }) {
  const lo = Math.min(0.85, Math.floor((Math.min(c.rate ?? 1, c.forecast.riskLate.rate ?? 1) - 0.03) * 20) / 20);
  const x = (r) => `${Math.max(0, Math.min(100, ((r - lo) / (1 - lo)) * 100))}%`;
  const marks = [
    { id: 'now', r: c.rate, label: `Now ${pct(c.rate)}` },
    ...(c.forecast.riskLate.total > c.answered && c.counts.atRisk ? [{ id: 'risk', r: c.forecast.riskLate.rate, label: `If ${plural(c.counts.atRisk, 'request')} at risk go late` }] : []),
  ];
  return (
    <div className="cmp-gauge" aria-hidden="true">
      <div className="cmp-gauge-track">
        <span className="cmp-zone cmp-zone-unsatisfactory" style={{ left: 0, width: x(0.9) }}><b>Unsatisfactory</b></span>
        <span className="cmp-zone cmp-zone-adequate" style={{ left: x(0.9), width: `calc(${x(0.95)} - ${x(0.9)})` }}><b>Adequate</b></span>
        <span className="cmp-zone cmp-zone-good" style={{ left: x(0.95), right: 0 }}><b>Good</b></span>
        {marks.map((m) => m.r != null && <i key={m.id} className={`cmp-mark cmp-mark-${m.id}`} style={{ left: x(m.r) }} />)}
      </div>
      <div className="cmp-gauge-scale small">
        <span style={{ left: 0 }}>{Math.round(lo * 100)}%</span>
        <span style={{ left: x(0.9) }}>90%</span>
        <span style={{ left: x(0.95) }}>95%</span>
        <span style={{ left: '100%' }}>100%</span>
      </div>
      <div className="cmp-gauge-keys small">
        {marks.map((m) => m.r != null && <span key={m.id}><i className={`cmp-key cmp-mark-${m.id}`} />{m.label}{m.id === 'risk' ? `: ${pct(m.r)}` : ''}</span>)}
      </div>
    </div>
  );
}

function Hero({ c }) {
  const openSource = (e) => {
    e.preventDefault();
    router.open(c.bandSource.url).catch(() => {});
  };
  return (
    <div className={`cmp-hero cmp-hero-${c.band ?? 'none'}`}>
      <div className="stack-xs">
        <div className="row" style={{ gap: 12, alignItems: 'baseline' }}>
          <span className="cmp-rate num">{pct(c.rate)}</span>
          <Band band={c.band} />
        </div>
        <span className="cmp-hero-text">of requests answered within the legal deadline in the last 12 months</span>
        <span className="small muted">{c.onTime} of {c.answered} on time{c.medianWorkingDays != null ? `, usually in ${plural(c.medianWorkingDays, 'working day')}` : ''}. Bands from the <a href={c.bandSource.url} onClick={openSource}>ICO's FOI self-assessment toolkit</a>.</span>
      </div>
      <Gauge c={c} />
    </div>
  );
}

/** What needs doing this week to hold the band, in the order it matters. */
function ThisWeek({ c }) {
  const late = c.open.filter((o) => o.forecast === 'late');
  const risk = c.open.filter((o) => o.forecast === 'at-risk');
  const g = c.forecast.group;
  const bandDrops = c.forecast.riskLate.band !== c.forecast.allOnTime.band;
  const firstRiskDue = risk[0]?.dueDate;
  return (
    <div className="cmp-week">
      <div className="card cmp-act">
        <div className="section-title">This week</div>
        {risk.length ? (
          <p className="cmp-act-lead">
            {bandDrops
              ? <>Answer {risk.length === 1 ? `${risk[0].key} by ${formatDate(firstRiskDue, { weekday: true, year: false })}` : (risk.length <= 3 ? `${risk.slice(0, -1).map((o) => o.key).join(', ')} and ${risk.at(-1).key} on time` : `these ${risk.length} requests on time`)} to stay {BAND_LABEL[c.forecast.allOnTime.band]}.</>
              : <>{plural(risk.length, 'request')} {risk.length === 1 ? 'is' : 'are'} due within {c.atRiskDays} working days with nothing earlier to reuse.</>}
          </p>
        ) : <p className="cmp-act-lead">Nothing is at risk this week.</p>}
        <ul className="cmp-list">
          {[...late, ...risk].map((o) => (
            <li key={o.key} className={`cmp-item ${FORECAST[o.forecast].cls}`}>
              <i className="cmp-dot" />
              <span className="cmp-item-main"><IssueLink issueKey={o.key} /> {o.title}</span>
              <span className="small cmp-item-when">{o.forecast === 'late' ? `${plural(-o.daysLeft, 'working day')} overdue` : o.daysLeft === 0 ? 'Due today' : `${plural(o.daysLeft, 'working day')} left`}</span>
            </li>
          ))}
        </ul>
        {bandDrops && <p className="small muted">If {risk.length === 1 ? 'it goes' : 'they go'} late, the rate falls to {pct(c.forecast.riskLate.rate)}: {BAND_LABEL[c.forecast.riskLate.band]}. {late.length ? `${late[0].key} is already late and counts either way.` : ''}</p>}
      </div>
      {g && (
        <div className="card cmp-act cmp-act-group">
          <div className="section-title">After the holidays</div>
          <p className="cmp-act-lead">{g.size} requests from one round-robin are due {formatDate(g.firstDue, { year: false })} to {formatDate(g.lastDue, { year: false })}.</p>
          <p className="small">{g.source ? <>Answered once, reusing <IssueLink issueKey={g.source} />, all {g.size} go out on time.</> : <>Answered once, all {g.size} go out on time.</>} If they slipped, the rate would fall to <b>{pct(g.ifLate.rate)}</b>.</p>
          <div className="row" style={{ marginTop: 'auto' }}><button type="button" className="btn btn-sm" onClick={() => router.navigate(`/browse/${g.lead}`).catch(() => {})}>Open {g.lead}, the lead request</button></div>
        </div>
      )}
    </div>
  );
}

/** Every calendar day to the 20th working day, each open request in the column of its deadline. */
function Strip({ c }) {
  const [tip, setTip] = useState(null);
  const by = new Map();
  for (const o of c.open) if (o.dueDate && o.forecast !== 'late') by.set(o.dueDate, [...(by.get(o.dueDate) ?? []), o]);
  const late = c.open.filter((o) => o.forecast === 'late');
  const later = c.open.filter((o) => o.dueDate && o.dueDate > c.strip.to).length;
  const paused = c.counts.paused;
  const cols = c.strip.days;
  const monthStart = new Set();
  for (const d of cols) if (d.working && ![...monthStart].some((m) => m.slice(0, 7) === d.date.slice(0, 7))) monthStart.add(d.date);
  return (
    <figure className="cmp-strip-fig">
      <div className="row-between">
        <div className="section-title">Deadlines, next {c.strip.workingDays} working days</div>
        <div className="map-legend small" aria-label="Legend">
          {['late', 'at-risk', 'ready', 'on-track'].map((k) => <span key={k}><i className={`cmp-key-chip ${FORECAST[k].cls}`} />{FORECAST[k].short ?? FORECAST[k].label}</span>)}
          <span><i className="cmp-key-chip cmp-key-off" />Weekend or bank holiday</span>
        </div>
      </div>
      <div className="cmp-strip" style={{ gridTemplateColumns: `${late.length ? '64px ' : ''}${cols.map((d) => (d.working ? 'minmax(34px, 1fr)' : d.holiday ? '22px' : '10px')).join(' ')}` }}>
        {late.length > 0 && (
          <div className="cmp-col cmp-col-late">
            <span className="cmp-col-head small">Overdue</span>
            <div className="cmp-chips">{late.map((o) => <Chip key={o.key} o={o} setTip={setTip} />)}</div>
          </div>
        )}
        {cols.map((d, i) => {
          const items = by.get(d.date) ?? [];
          const first = monthStart.has(d.date);
          return (
            <div key={d.date} className={`cmp-col${d.working ? '' : ' cmp-col-off'}${d.holiday ? ' cmp-col-hol' : ''}${i === 0 ? ' cmp-col-today' : ''}`} title={d.holiday ?? undefined}>
              <span className="cmp-col-head small">
                {d.working ? <><b>{Number(d.date.slice(8))}</b><span>{i === 0 ? 'Today' : WEEKDAY[dow(d.date)]}</span></> : null}
              </span>
              {first && <span className="cmp-col-month small">{monthLabel(d.date)}</span>}
              {d.holiday && <span className="cmp-col-holname">{d.holiday.replace(' (substitute day)', '')}</span>}
              <div className="cmp-chips">{items.map((o) => <Chip key={o.key} o={o} setTip={setTip} />)}</div>
            </div>
          );
        })}
        {tip && (
          <div className="map-tip cmp-tip" style={{ left: tip.x, top: tip.y }} role="tooltip">
            <b>{tip.o.key}: {tip.o.title}</b>
            <span className="small">{tip.o.law} · {tip.o.forecast === 'late' ? `${plural(-tip.o.daysLeft, 'working day')} overdue` : `due ${formatDate(tip.o.dueDate, { weekday: true })}`}</span>
            <span className={`small cmp-tip-fc ${FORECAST[tip.o.forecast].cls}`}><i className="cmp-dot" />{FORECAST[tip.o.forecast].label}{tip.o.source ? `: ${tip.o.source}` : ''}</span>
            {tip.o.roundRobin && <span className="small muted">One of {tip.o.roundRobin.size} in a round-robin led by {tip.o.roundRobin.lead}</span>}
          </div>
        )}
      </div>
      <figcaption className="small muted">
        {later > 0 && `${plural(later, 'more request')} due after ${formatDate(c.strip.to, { year: false })}. `}
        {paused > 0 && `${plural(paused, 'request')} paused, waiting on the requester. `}
      </figcaption>
    </figure>
  );
}

function Chip({ o, setTip }) {
  const show = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const host = e.currentTarget.closest('.cmp-strip').getBoundingClientRect();
    setTip({ o, x: box.left - host.left + box.width / 2, y: box.top - host.top });
  };
  const open = () => router.navigate(`/browse/${o.key}`).catch(() => {});
  return (
    <button type="button" className={`cmp-chip ${FORECAST[o.forecast].cls}`} onMouseEnter={show} onFocus={show} onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)} onClick={open}
      aria-label={`${o.key} ${o.title}: ${FORECAST[o.forecast].label}`}>
      {o.key.replace(/^[A-Z0-9_]+-/, '')}
    </button>
  );
}

/** Answered each month, on time and late, with the late answers listed beside it. */
function Months({ c }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...c.months.map((m) => m.onTime + m.late));
  const H = 120;
  return (
    <div className="cmp-history">
      <figure className="card cmp-months">
        <div className="row-between">
          <div className="section-title">Answered each month</div>
          <div className="map-legend small"><span><i className="cmp-key-bar cmp-bar-ok" />On time</span><span><i className="cmp-key-bar cmp-bar-late" />Late</span></div>
        </div>
        <div className="cmp-bars" style={{ height: H + 22 }} onMouseLeave={() => setHover(null)}>
          {c.months.map((m) => {
            const n = m.onTime + m.late;
            return (
              <div key={m.month} className={`cmp-barcol${hover === m.month ? ' is-on' : ''}`} onMouseEnter={() => setHover(m.month)} tabIndex={0} onFocus={() => setHover(m.month)}
                aria-label={`${monthLabel(m.month)} ${m.month.slice(0, 4)}: ${m.onTime} on time, ${m.late} late`}>
                <div className="cmp-bar" style={{ height: (n / max) * H }}>
                  {m.late > 0 && <span className="cmp-bar-late" style={{ flexGrow: m.late }} />}
                  {m.onTime > 0 && <span className="cmp-bar-ok" style={{ flexGrow: m.onTime }} />}
                </div>
                <span className="cmp-bar-label small">{monthLabel(m.month)}</span>
                {hover === m.month && (
                  <div className="map-tip cmp-bar-tip" role="tooltip">
                    <b>{monthLabel(m.month)} {m.month.slice(0, 4)}</b>
                    <span className="small">{n ? `${m.onTime} of ${n} on time` : 'Nothing answered'}{m.late ? `, ${m.late} late` : ''}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </figure>
      <div className="card cmp-lost">
        <div className="section-title">Answered late</div>
        {c.lateAnswers.length ? (
          <ul className="cmp-list">
            {c.lateAnswers.map((l) => (
              <li key={l.key} className="cmp-item fc-late">
                <i className="cmp-dot" />
                <span className="cmp-item-main"><IssueLink issueKey={l.key} /> {l.title}</span>
                <span className="small cmp-item-when">{plural(l.lateBy, 'working day')} late</span>
              </li>
            ))}
          </ul>
        ) : <p className="small muted">None in the last 12 months.</p>}
      </div>
    </div>
  );
}

/** Answers already sent that disagree with an earlier answer to the same question: the ones a complaint would find. */
function Consistency({ c }) {
  const k = c.consistency;
  if (!k?.count) return null;
  return (
    <div className="card cmp-consist">
      <div className="row-between">
        <div className="section-title">Answers that disagree with an earlier one</div>
        <span className="small muted">Last 12 months</span>
      </div>
      <ul className="cmp-list">
        {k.items.map((x) => (
          <li key={x.key} className={`cmp-item cmp-consist-item ${x.check.tone === 'danger' ? 'fc-late' : 'fc-risk'}`}>
            <i className="cmp-dot" />
            <span className="cmp-item-main">
              <span><IssueLink issueKey={x.key} /> {x.title}</span>
              <span className="small cmp-consist-why">{saidOf(x)} on {formatDate(x.answeredAt, { year: false })}, but <IssueLink issueKey={x.check.key} /> {x.check.title.replace(/^\S+ /, '')}.</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted">Information released once is released to anyone who asks, so these are the answers a complaint to the ICO would test first.</p>
    </div>
  );
}

const OUTCOME_SAID = { refused: 'Refused', 'not-held': 'Said not held', released: 'Released in full', 'part-released': 'Part released' };
const saidOf = (x) => (x.check.tone === 'danger' && /cost/i.test(x.check.text) ? `${x.outcome === 'refused' ? 'Refused' : 'Partly refused'} on cost` : OUTCOME_SAID[x.outcome] ?? 'Answered');

export function ComplianceView({ c }) {
  return (
    <div className="stack-lg cmp">
      <Hero c={c} />
      <ThisWeek c={c} />
      <Strip c={c} />
      <Months c={c} />
      <Consistency c={c} />
    </div>
  );
}

export default function Compliance({ projectKey }) {
  const [c, setC] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('compliance', { projectKey }).then(setC, (e) => setError(errorText(e)));
  }, [projectKey]);
  if (error) return <div className="banner banner-error">{error}</div>;
  if (!c) return <div className="skeleton" style={{ height: 420, borderRadius: 8 }} aria-busy="true" />;
  if (!c.answered && !c.open.length) return <div className="card card-sunken small">No requests yet. The rate fills in once requests are answered.</div>;
  return <ComplianceView c={c} />;
}

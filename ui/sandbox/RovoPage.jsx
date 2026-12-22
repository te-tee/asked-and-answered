import React, { useEffect, useRef, useState } from 'react';
import { site } from './site.js';
import { formatDate } from '../src/format.js';
import { nav } from './nav.js';
import { findAskedBeforeTool, deskSummaryTool, requestClockTool, draftResponseTool, searchAnswersTool, deadlineForecastTool, readyDraftsTool, saveReadyDraftsTool, privacyCheckTool, checkConsistencyTool } from '../../src/rovo.js';

// Rovo itself isn't in the sandbox. This page runs the Records Officer's real actions on the demo site and lays out
// what they return, so judges can see exactly what the agent works from. In Jira, Rovo writes the reply.

const ctx = { principal: { accountId: 'acc-sandbox' } };
const Key = ({ k }) => (
  <button type="button" className="btn btn-link" onClick={() => nav.set({ kind: 'issue', key: k })}>{k}</button>
);

function DeskSummary({ r }) {
  return (
    <div className="stack">
      <p>
        <strong>{r.counts.overdue} overdue and {r.counts.dueInWindow} due by {formatDate(r.window.split(' to ')[1], { weekday: true })}</strong> out of {r.counts.open} open requests.
      </p>
      <ul className="sb-rovo-list">
        {r.due.map((d) => (
          <li key={d.key}><Key k={d.key} /> {d.title}: <span className="strong">{d.deadline}</span>{d.askedBefore ? <>, asked before as <Key k={d.askedBefore.key} /></> : null}</li>
        ))}
      </ul>
      <p className="strong">Already answered once ({r.askedBefore.length})</p>
      <ul className="sb-rovo-list">
        {r.askedBefore.slice(0, 4).map((a) => (
          <li key={a.key}><Key k={a.key} /> {a.title} → <Key k={a.answeredBefore} /> {a.earlierTitle} ({a.match}{a.published ? ', on the disclosure log' : ''})</li>
        ))}
      </ul>
      {r.askedBefore.length > 4 && <p className="small muted">And {r.askedBefore.length - 4} more on the records desk.</p>}
      {!!r.roundRobins.length && (
        <>
          <p className="strong">Round-robins</p>
          <ul className="sb-rovo-list">{r.roundRobins.map((g) => <li key={g.lead}><Key k={g.lead} /> {g.title}: {g.size} near-identical requests, answer once</li>)}</ul>
        </>
      )}
      {!!r.publishNext.length && (
        <>
          <p className="strong">Publish next</p>
          <ul className="sb-rovo-list">{r.publishNext.map((p) => <li key={p.answer}><Key k={p.answer} /> {p.title}: asked {p.askedTimes} times</li>)}</ul>
        </>
      )}
    </div>
  );
}

function AskedBefore({ r }) {
  if (!r.matches.length) return <p>{r.note}</p>;
  return (
    <div className="stack">
      <ul className="sb-rovo-list">
        {r.matches.slice(0, 3).map((m) => (
          <li key={m.key}>
            <span className="strong">{m.match}:</span> <Key k={m.key} /> {m.title}. {m.why}
            {m.answer && <div className="small muted">Released: {m.answer.summary}</div>}
          </li>
        ))}
      </ul>
      {r.roundRobin && <p>Part of a round-robin of {r.roundRobin.size}, led by <Key k={r.roundRobin.lead} />.</p>}
      {!!r.otherCouncils?.length && (
        <p>
          Other councils: {r.otherCouncils.map((c, i) => <React.Fragment key={c.council}>{i ? '; ' : ''}<span className="strong">{c.council}</span> {c.inTheirWords ? c.inTheirWords.charAt(0).toLowerCase() + c.inTheirWords.slice(1) : c.outcome} ({formatDate(c.answered, { year: true })})</React.Fragment>)}.
        </p>
      )}
    </div>
  );
}

function Clock({ r }) {
  return (
    <div className="stack">
      <p><Key k={r.issueKey} /> {r.title}: <strong>{r.deadline}</strong>{r.dueDate ? `, due ${formatDate(r.dueDate, { weekday: true, year: true })}` : ''}.</p>
      <ol className="sb-rovo-list">{r.why.map((l, i) => <li key={i}>{formatDate(l.date, { year: true })}: {l.what}{l.cite ? <span className="cite"> ({l.cite})</span> : null}</li>)}</ol>
      {!!r.extensionsAvailable.length && <p className="small">Extensions still available: {r.extensionsAvailable.map((x) => `${x.label} (${x.cite})`).join('; ')}.</p>}
    </div>
  );
}

function Draft({ r }) {
  if (!r.letter) return <p>{r.note}</p>;
  return (
    <div className="stack">
      <p>From <Key k={r.from.key} /> {r.from.title}{r.match ? ` (${r.match.kind})` : ''}.</p>
      <pre className="sb-letter">{r.letter}</pre>
      <p className="small muted">Nothing has been sent.</p>
    </div>
  );
}

function Forecast({ r }) {
  const y = r.lastTwelveMonths;
  const w = r.thisWeek;
  return (
    <div className="stack">
      <p><strong>{y.rate} of requests were answered on time in the last 12 months: {y.band}</strong> ({y.onTime} of {y.answered}).</p>
      {!!w.atRisk.length && (
        <p>
          {w.atRisk.map((o, i) => <React.Fragment key={o.key}>{i ? ' and ' : ''}<Key k={o.key} /></React.Fragment>)} {w.atRisk.length === 1 ? 'has' : 'have'} {w.atRisk.length === 1 ? `${w.atRisk[0].workingDaysLeft} working days` : 'a few working days'} left and nothing earlier to reuse.
          {' '}If they go late the rate falls to {w.ifAtRiskGoLate.rate}: {w.ifAtRiskGoLate.band}.
        </p>
      )}
      {!!w.overdue.length && <p>{w.overdue.map((o) => <Key key={o.key} k={o.key} />)} is already overdue and counts as late either way.</p>}
      {r.roundRobin && <p>The {r.roundRobin.requests}-request round-robin led by <Key k={r.roundRobin.lead} /> is due {formatDate(r.roundRobin.firstDue, { year: false })} to {formatDate(r.roundRobin.lastDue, { year: false })}. One answer from <Key k={r.roundRobin.earlierAnswer} /> covers it.</p>}
      <p className="small muted">Bands from the ICO's self-assessment toolkit. The team's own count, not a regulator's finding.</p>
    </div>
  );
}

function ReadyDrafts({ r, ask }) {
  const [asked, setAsked] = useState(false);
  const keys = r.drafts.filter((d) => !d.hasDraftNote).map((d) => d.issueKey);
  const flagged = r.drafts.filter((d) => r.checks[d.issueKey]?.found).map((d) => ({ key: d.issueKey, summary: r.checks[d.issueKey].summary }));
  return (
    <div className="stack">
      <p><strong>{r.ready} open requests can be answered from an earlier answer.</strong> I drafted {r.shown} and checked each for personal details:</p>
      <ul className="sb-rovo-list">
        {r.drafts.map((d) => {
          const c = r.checks[d.issueKey];
          return (
            <li key={d.issueKey}>
              <Key k={d.issueKey} /> {d.title}, from <Key k={d.from.key} />{d.roundRobin ? ` (${d.roundRobin})` : ''}.
              {c?.found ? <> <span className="sb-flag">{c.summary}.</span></> : null}
              {d.needsEdit && <span className="muted"> New years to fill in.</span>}
              {d.hasDraftNote && <span className="muted"> Already has a draft note.</span>}
            </li>
          );
        })}
      </ul>
      {flagged.length < r.drafts.length && <p className="small muted">{flagged.length ? `No personal details in the other ${r.drafts.length - flagged.length}.` : 'No personal details in any of them.'}</p>}
      {keys.length > 0 && (
        <>
          <p>Save {keys.length === 1 ? 'this draft' : `these ${keys.length} drafts`} as internal notes on {keys.join(', ')}? The requesters see nothing.</p>
          {!asked && (
            <div className="row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setAsked(true); ask({ q: 'Yes, save them', tool: 'save-ready-drafts', run: async () => ({ ...(await saveReadyDraftsTool({ issueKeys: keys.join(', ') }, ctx)), flagged }), View: Saved }); }}>Yes, save them</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Saved({ r }) {
  return (
    <div className="stack">
      <p><strong>Saved {r.saved.length} {r.saved.length === 1 ? 'draft' : 'drafts'} as internal notes</strong>: {r.saved.map((x, i) => <React.Fragment key={x.issueKey}>{i ? ', ' : ''}<Key k={x.issueKey} /></React.Fragment>)}.</p>
      {!!r.skipped.length && <p className="small muted">Skipped {r.skipped.map((x) => `${x.issueKey} (${x.why.replace(/\.$/, '').toLowerCase()})`).join('; ')}.</p>}
      <p>Nothing went to any requester. Each draft is waiting in its request for the officer to read and send.</p>
      {r.flagged?.map((f) => <p key={f.key} className="small"><Key k={f.key} />'s draft still has {f.summary.replace(' about someone other than the requester', '')}: the privacy check will flag them when the officer sends it.</p>)}
    </div>
  );
}

function Privacy({ r }) {
  return (
    <div className="stack">
      <p><strong>{r.summary}.</strong></p>
      {!!r.findings.length && (
        <ul className="sb-rovo-list">{r.findings.map((f) => <li key={f.text}><span className="strong">{f.kind}:</span> <s>{f.text}</s> <span className="muted small">({f.foundBy})</span></li>)}</ul>
      )}
      {r.withTheseRemoved && <><p>With them removed:</p><pre className="sb-letter">{r.withTheseRemoved}</pre></>}
    </div>
  );
}

function Search({ r }) {
  return (
    <ul className="sb-rovo-list">
      {r.matches.slice(0, 4).map((m) => <li key={m.key}><span className="strong">{m.match}:</span> <Key k={m.key} /> {m.title}{m.answer ? `. ${m.answer.summary}` : ''}</li>)}
    </ul>
  );
}

function Consistency({ r }) {
  if (r.consistent) return <p>No earlier answer to the same question released this, so the planned answer agrees with the record.</p>;
  return (
    <div className="stack">
      <p><strong>Refusing it would contradict <Key k={r.earlier} />, answered {formatDate(r.earlierAnsweredAt)}.</strong> {r.finding.split('. ').slice(1).join('. ')}</p>
      <ul className="sb-rovo-list">
        {r.comparedWith.slice(0, 3).map((m) => <li key={m.key}><span className="strong">{m.match}:</span> <Key k={m.key} /> {m.answer?.summary}</li>)}
      </ul>
      <p className="small muted">{r.principle}</p>
    </div>
  );
}

// The questions shown first: drafting the ready pile, asked-before, a search. The rest sit behind "More questions".
const STARTERS = [2, 8, 4, 0];

export default function RovoPage() {
  const k = site.hero.consultants;
  const pot = site.hero.potholes;
  const ASKS = [
    { q: "What's due this week, and what's been asked before?", tool: 'desk-summary', run: () => deskSummaryTool({}, ctx), View: DeskSummary },
    { q: 'Are we on track with our deadlines?', tool: 'deadline-forecast', run: () => deadlineForecastTool({}, ctx), View: Forecast },
    {
      q: "Draft everything that's ready from earlier answers",
      tool: 'ready-drafts, then privacy-check on each',
      run: async () => {
        const r = await readyDraftsTool({}, ctx);
        if (r.error) return r;
        const checks = {};
        for (const d of r.drafts) checks[d.issueKey] = await privacyCheckTool({ text: d.letter, issueKey: d.issueKey }, ctx);
        return { ...r, checks };
      },
      View: ReadyDrafts,
    },
    {
      q: `Check the ${k} draft for personal details`,
      tool: 'draft-response, then privacy-check',
      run: async () => {
        const d = await draftResponseTool({ issueKey: k }, ctx);
        return d.letter ? privacyCheckTool({ text: d.letter, issueKey: k }, ctx) : d;
      },
      View: Privacy,
    },
    { q: `Has ${k} been asked before?`, tool: 'find-asked-before', run: () => findAskedBeforeTool({ issueKey: k }, ctx), View: AskedBefore },
    { q: `When is ${k} due, and why?`, tool: 'request-clock', run: () => requestClockTool({ issueKey: k }, ctx), View: Clock },
    { q: `Draft a reply to ${k} from the earlier answer`, tool: 'draft-response', run: () => draftResponseTool({ issueKey: k }, ctx), View: Draft },
    { q: 'Has anyone asked about parking fines?', tool: 'search-answers', run: () => searchAnswersTool({ query: 'parking fines' }, ctx), View: Search },
    {
      q: `Can we refuse ${pot} on cost?`,
      tool: 'check-consistency',
      run: () => checkConsistencyTool({ issueKey: pot, outcome: 'refused', exemptions: 'FOIA s.12 Cost of compliance exceeds the appropriate limit' }, ctx),
      View: Consistency,
    },
  ];
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(null);
  const [more, setMore] = useState(false);
  const ask = async (a, scroll = true) => {
    setBusy(a.q);
    const r = await a.run().catch((e) => ({ error: e.message }));
    setTurns((t) => [...t, { ...a, r }]);
    setBusy(null);
    if (scroll) setTimeout(() => [...document.querySelectorAll('.sb-turn')].at(-1)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
  };
  // Open on one question already answered, as a Rovo chat someone started, so the page shows what the agent does.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    ask(ASKS[1], false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const askedQs = new Set(turns.map((t) => t.q));
  const left = ASKS.filter((a) => !askedQs.has(a.q));
  const shown = more ? left : left.filter((a) => STARTERS.includes(ASKS.indexOf(a)));
  return (
    <div className="sb-rovo">
      <div className="sb-rovo-head">
        <span className="sb-rovo-avatar" aria-hidden="true">RO</span>
        <div className="stack" style={{ gap: 2 }}>
          <h1>Records Officer</h1>
          <span className="small muted">Rovo agent from Asked &amp; Answered. Reads your deadlines and earlier answers, and drafts. Sending stays with you.</span>
        </div>
      </div>
      <p className="small subtlest sb-rovo-note">In the sandbox each reply shows what the agent's actions return on the demo site; in Jira, Rovo writes the reply from it.</p>
      {!turns.length && busy && <div className="skeleton" style={{ height: 120, borderRadius: 8 }} />}
      {turns.map((t, i) => (
        <div key={i} className="stack sb-turn">
          <div className="sb-bubble sb-bubble-me">{t.q}</div>
          <div className="row" style={{ alignItems: 'flex-start', gap: 10, flexWrap: 'nowrap' }}>
            <span className="sb-rovo-avatar sb-rovo-avatar-sm" aria-hidden="true">RO</span>
            <div className="sb-bubble grow">
              <div className="small subtlest">Used {t.tool}</div>
              {t.r.error ? <p className="banner banner-error">{t.r.error}</p> : <t.View r={t.r} ask={ask} />}
              <details className="small"><summary>What the action returned</summary><pre className="sb-json">{JSON.stringify(t.r, null, 2)}</pre></details>
            </div>
          </div>
        </div>
      ))}
      {busy && !!turns.length && (
        <div className="stack sb-turn">
          <div className="sb-bubble sb-bubble-me">{busy}</div>
          <div className="row small subtlest" style={{ gap: 10 }}><span className="sb-rovo-avatar sb-rovo-avatar-sm" aria-hidden="true">RO</span>Working on it…</div>
        </div>
      )}
      <div className="sb-composer">
        <div className="small subtlest">Ask the Records Officer</div>
        <div className="row sb-starters">
          {shown.map((a) => (
            <button key={a.q} type="button" className="sb-chip" disabled={!!busy} onClick={() => ask(a)}>{a.q}</button>
          ))}
          {!more && left.length > shown.length && <button type="button" className="btn btn-subtle btn-sm" onClick={() => setMore(true)}>More questions</button>}
        </div>
      </div>
    </div>
  );
}

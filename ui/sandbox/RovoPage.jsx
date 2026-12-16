import React, { useState } from 'react';
import { site } from './site.js';
import { formatDate } from '../src/format.js';
import { nav } from './nav.js';
import { findAskedBeforeTool, deskSummaryTool, requestClockTool, draftResponseTool, searchAnswersTool } from '../../src/rovo.js';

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
        {r.askedBefore.map((a) => (
          <li key={a.key}><Key k={a.key} /> {a.title} → <Key k={a.answeredBefore} /> {a.earlierTitle} ({a.match}{a.published ? ', on the disclosure log' : ''})</li>
        ))}
      </ul>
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
      <p className="cite">{r.note}</p>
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
      <p className="cite">{r.note}</p>
    </div>
  );
}

function Clock({ r }) {
  return (
    <div className="stack">
      <p><Key k={r.issueKey} /> {r.title}: <strong>{r.deadline}</strong>{r.dueDate ? `, due ${formatDate(r.dueDate, { weekday: true, year: true })}` : ''}.</p>
      <ol className="sb-rovo-list">{r.why.map((l, i) => <li key={i}>{formatDate(l.date, { year: true })}: {l.what}{l.cite ? <span className="cite"> ({l.cite})</span> : null}</li>)}</ol>
      {!!r.extensionsAvailable.length && <p className="small">Extensions still available: {r.extensionsAvailable.map((x) => `${x.label} (${x.cite})`).join('; ')}.</p>}
      <p className="cite">{r.note}</p>
    </div>
  );
}

function Draft({ r }) {
  if (!r.letter) return <p>{r.note}</p>;
  return (
    <div className="stack">
      <p>From <Key k={r.from.key} /> {r.from.title}{r.match ? ` (${r.match.kind})` : ''}.</p>
      <pre className="sb-letter">{r.letter}</pre>
      <p className="strong">{r.note}</p>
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

export default function RovoPage() {
  const k = site.hero.consultants;
  const ASKS = [
    { q: "What's due this week, and what's been asked before?", tool: 'desk-summary', run: () => deskSummaryTool({}, ctx), View: DeskSummary },
    { q: `Has ${k} been asked before?`, tool: 'find-asked-before', run: () => findAskedBeforeTool({ issueKey: k }, ctx), View: AskedBefore },
    { q: `When is ${k} due, and why?`, tool: 'request-clock', run: () => requestClockTool({ issueKey: k }, ctx), View: Clock },
    { q: `Draft a reply to ${k} from the earlier answer`, tool: 'draft-response', run: () => draftResponseTool({ issueKey: k }, ctx), View: Draft },
    { q: 'Has anyone asked about parking fines?', tool: 'search-answers', run: () => searchAnswersTool({ query: 'parking fines' }, ctx), View: Search },
  ];
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const ask = async (a) => {
    setBusy(true);
    const r = await a.run();
    setTurns((t) => [...t, { ...a, r }]);
    setBusy(false);
    setTimeout(() => window.scrollTo?.({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
  };
  return (
    <div className="sb-rovo">
      <div className="sb-rovo-head">
        <span className="sb-rovo-avatar" aria-hidden="true">RO</span>
        <div className="stack" style={{ gap: 2 }}>
          <h1>Records Officer</h1>
          <span className="small muted">Rovo agent from Asked &amp; Answered. Answers from your own records: deadlines, earlier answers, drafts.</span>
        </div>
      </div>
      <div className="banner banner-info small">
        Rovo itself isn't in the sandbox. Each question below runs the agent's real action on the demo site and shows what it
        returns; in Jira, Rovo writes its reply from exactly this. The agent reads and drafts. Sending and publishing stay with the officer.
      </div>
      {turns.map((t, i) => (
        <div key={i} className="stack">
          <div className="sb-bubble sb-bubble-me">{t.q}</div>
          <div className="row" style={{ alignItems: 'flex-start', gap: 10, flexWrap: 'nowrap' }}>
            <span className="sb-rovo-avatar sb-rovo-avatar-sm" aria-hidden="true">RO</span>
            <div className="sb-bubble grow">
              <div className="small subtlest">Used the action “{t.tool}”</div>
              {t.r.error ? <p className="banner banner-error">{t.r.error}</p> : <t.View r={t.r} />}
              <details className="small"><summary>What the action returned</summary><pre className="sb-json">{JSON.stringify(t.r, null, 2)}</pre></details>
            </div>
          </div>
        </div>
      ))}
      <div className="sb-composer">
        <div className="small subtlest">{turns.length ? 'Ask something else' : 'Try one of these'}</div>
        <div className="row sb-starters">
          {ASKS.map((a) => (
            <button key={a.q} type="button" className="sb-chip" disabled={busy} onClick={() => ask(a)}>{a.q}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

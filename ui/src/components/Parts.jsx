import React, { useState } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';
import { formatDate } from '../format.js';

/**
 * A request of several questions, one row each: answered before (and by which request), or new. A new question goes
 * to the team that usually holds it as a sub-task of this request, with the question only and an internal due date.
 */
export default function Parts({ issueKey, parts, summary, open, onAsked }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const ask = async (n) => {
    setBusy(n);
    setError(null);
    try {
      const out = await call('askTeam', { issueKey, n });
      onAsked?.(`Question ${n} sent to ${out.ask.team}${out.ask.due ? `, due back ${formatDate(out.ask.due)}` : ''}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const known = summary.answered + summary.partly;
  return (
    <section className="card stack parts" aria-label="Questions in this request">
      <h2 className="parts-title">
        <span className="num">{known} of {summary.total}</span> questions answered before
        {summary.new > 0 && <span className="muted"> · {summary.new} new</span>}
      </h2>
      <ol className="parts-list">
        {parts.map((p) => (
          <li key={p.n} className={`part part-${p.status}`}>
            <span className="part-n" aria-hidden="true">{p.n}</span>
            <div className="stack-xs grow">
              <span className="part-text">{p.text}</span>
              <span className="small row part-meta">
                {p.status === 'answered' && <><span className="lozenge lz-ok">Answered before</span> <IssueLink issueKey={p.match.key} /></>}
                {p.status === 'partly' && <><span className="lozenge lz-accent">Partly answered</span> <IssueLink issueKey={p.match.key} /></>}
                {p.status === 'new' && <span className="lozenge">New</span>}
                {p.ask ? (
                  p.ask.back ? (
                    <span className="lozenge lz-ok">Back from {p.ask.team}</span>
                  ) : (
                    <span className="muted">
                      With {p.ask.team}{p.ask.due ? ` · due back ${formatDate(p.ask.due)}` : ''}{p.ask.task ? <> · <IssueLink issueKey={p.ask.task} /></> : ''}
                    </span>
                  )
                ) : (
                  p.team && open && (
                    <button type="button" className="btn btn-sm" disabled={busy !== null} onClick={() => ask(p.n)}>
                      {busy === p.n ? 'Sending…' : `Send to ${p.team}`}
                    </button>
                  )
                )}
              </span>
            </div>
          </li>
        ))}
      </ol>
      {error && <div className="banner banner-error small">{error}</div>}
      <p className="small muted">
        The draft answers each question from its earlier answer and leaves a gap for the new ones. A team gets the question only, never who asked.
      </p>
    </section>
  );
}

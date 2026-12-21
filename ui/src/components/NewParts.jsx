import React, { useEffect, useState } from 'react';
import { call, errorText, announceChange, refreshIssueView } from '../api.js';
import IssueLink from './IssueLink.jsx';
import { formatDate } from '../format.js';

/**
 * The parts of a request no earlier answer covers: one button sends each to the team that holds it as a Jira
 * sub-task, then each part shows its sub-task, team, date and status here on the request.
 */
export default function NewParts({ issueKey, sourceKey = null, parts, sent = [], open = true, whole = false, overdue = false }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const anySent = sent.length > 0 || (status?.parts?.length ?? 0) > 0;
  useEffect(() => {
    if (!sent.length) return undefined;
    let live = true;
    call('partsStatus').then((s) => live && setStatus(s), () => {});
    return () => {
      live = false;
    };
  }, [sent.length]);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await call('askTeams', sourceKey ? { sourceKey } : {}));
      if (issueKey) announceChange(issueKey);
      // the new sub-tasks show in Jira's own child issues list only after the issue view reloads
      refreshIssueView(issueKey);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const byText = new Map((status?.parts ?? sent).map((p) => [p.text, p]));
  const waiting = parts.filter((t) => !byText.has(t));
  if (!parts.length) return null;
  return (
    <div className="new-parts stack" aria-label="New parts">
      {anySent && (
        <ul className="new-parts-list">
          {parts.filter((t) => byText.has(t)).map((t) => {
            const p = byText.get(t);
            return (
              <li key={t}>
                <span className="np-text">{whole ? 'Sent to the team' : t}</span>
                <span className="np-meta small">
                  Sub-task <IssueLink issueKey={p.key} />
                  {p.team ? ` · ${p.team}` : ' · no team yet'}
                  {p.due ? ` · due ${formatDate(p.due, { year: false })}` : ''}
                </span>
                {p.gone ? <span className="lozenge">Removed</span> : p.done ? <span className="lozenge lz-ok">Done</span> : <span className="lozenge lz-info">{p.status || 'Open'}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {open && waiting.length > 0 && (
        <div className="row">
          <button type="button" className="btn btn-sm" onClick={ask} disabled={busy}>
            {busy ? 'Sending…' : whole ? 'Ask the team that holds it' : `Ask the teams for the ${waiting.length === 1 ? 'new part' : `${waiting.length} new parts`}`}
          </button>
          <span className="small subtlest">
            {whole ? `It goes to them as a sub-task of ${issueKey ?? 'this request'}, not a new request, ` : `Each goes to its team as a sub-task of ${issueKey ?? 'this request'}, not a new request, `}
            {overdue ? 'due today: the legal date has passed.' : 'due before the legal date.'}
          </span>
        </div>
      )}
      {error && <div className="small danger-text" role="alert">{error}</div>}
    </div>
  );
}

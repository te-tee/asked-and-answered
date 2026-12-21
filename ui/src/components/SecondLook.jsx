import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import { formatDate } from '../format.js';
import AiCheck, { Spark, byLine } from './AiCheck.jsx';
import IssueLink from './IssueLink.jsx';

/** Which everyday words were read as official ones, when only the second look found the match. */
export function ReadAs({ swaps }) {
  if (!swaps?.length) return null;
  return (
    <p className="small muted" style={{ margin: 0 }}>
      Found by a second look: {swaps.map((s, i) => <React.Fragment key={s.official}>{i ? ', ' : ''}“{s.said}” read as <span className="strong">{s.official}</span></React.Fragment>)}.
    </p>
  );
}

/** Nothing matched: Claude suggests the words a council would use and the app searches again. Silent without AI. */
export default function SecondLook({ issueKey, onDraft, drafting }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let live = true;
    setR(null);
    call('aiSecondLook').then((x) => live && setR(x), () => live && setR({ available: false }));
    return () => {
      live = false;
    };
  }, [issueKey]);
  if (!r) return <div className="ai-check ai-loading" aria-live="polite"><div className="ai-head"><Spark /><span className="ai-label">Second look</span><span className="small subtlest">trying other words…</span></div></div>;
  if (!r.available) return null;
  const m = r.match;
  if (!m)
    return (
      <p className="small muted" style={{ margin: 0 }} title={byLine(r.model)} aria-live="polite">
        <Spark /> Second look: also searched for {r.terms.join(', ')}. No earlier answer found.
      </p>
    );
  return (
    <div className="stack-xs" aria-live="polite">
      <div className="small">
        <Spark /> <span className="strong">Second look, searching for “{m.term}”:</span> <IssueLink issueKey={m.key} /> {m.title}
        {m.answeredAt ? `, answered ${formatDate(m.answeredAt, { year: true })}` : ''}. Check it before relying on it.
      </div>
      <AiCheck sourceKey={m.key} kind={m.kind} compact issueKey={issueKey} />
      {onDraft && <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => onDraft(m.key)} disabled={drafting}>Draft answer from {m.key}</button></div>}
    </div>
  );
}

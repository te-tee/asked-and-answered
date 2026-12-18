import React, { useState } from 'react';
import { call } from '../api.js';
import { historyOf, peopleIn } from '@engine/history.js';
import { formatDate } from '../format.js';


/** What happened to this request and who did it, collapsed until someone needs it (an internal review, the regulator). */
export default function History({ doc }) {
  const lines = historyOf(doc);
  const [names, setNames] = useState(null);
  if (lines.length < 2) return null;
  const onToggle = (e) => {
    if (!e.currentTarget.open || names) return;
    const ids = peopleIn(lines);
    setNames({});
    if (ids.length) call('peopleNames', { ids }).then(setNames, () => {});
  };
  const thisYear = String(new Date().getFullYear());
  const years = lines.some((l) => l.at.slice(0, 4) !== thisYear);
  const day = (at) => formatDate(at.slice(0, 10), { year: years });
  const who = (by) => (by === 'app' ? 'Asked & Answered' : by ? names?.[by] ?? null : null);
  return (
    <details className="small history" onToggle={onToggle}>
      <summary>History ({lines.length})</summary>
      <ol className={`history-list${years ? ' history-years' : ''}`}>
        {lines.map((l, i) => (
          <li key={i} className={l.tone ? `history-${l.tone}` : undefined}>
            <span className="history-day num">{day(l.at)}</span>
            <span className="history-what">
              {l.what}
              {who(l.by) && <span className="history-who"> · {who(l.by)}</span>}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

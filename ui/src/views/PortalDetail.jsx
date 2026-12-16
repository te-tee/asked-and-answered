import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import PageLink from '../components/PageLink.jsx';

/** On a request in the portal: where it stands and when to expect a reply, in plain words. */
export default function PortalDetail() {
  const [s, setS] = useState(null);
  useEffect(() => {
    call('portalStatus').then(setS, () => setS({ enabled: false }));
  }, []);
  if (!s) return <div className="skeleton" style={{ height: 96 }} />;
  if (!s.enabled) return null;
  const answered = s.state === 'answered';
  const paused = s.state === 'paused';
  const late = s.state === 'overdue';
  const steps = [
    { label: 'Received', note: s.received, done: true },
    { label: paused ? 'Waiting for you' : 'Being answered', note: paused ? 'The time limit restarts when we hear back' : answered ? null : s.daysLeft != null ? `${s.daysLeft} working day${s.daysLeft === 1 ? '' : 's'} left` : null, done: answered, now: !answered, warn: paused || late },
    { label: answered ? 'Answered' : late ? 'Reply was due' : 'Reply due', note: answered ? s.answered : s.due, done: answered },
  ];
  return (
    <div className="portal stack">
      <ol className="portal-steps" aria-label="Your request">
        {steps.map((st) => (
          <li key={st.label} className={`${st.done ? 'is-done' : ''}${st.now ? ' is-now' : ''}${st.warn ? ' is-warn' : ''}`}>
            <span className="portal-step-dot" aria-hidden="true">{st.done ? '✓' : ''}</span>
            <span className="strong small">{st.label}</span>
            {st.note && <span className="small subtlest">{st.note}</span>}
          </li>
        ))}
      </ol>
      <p>{s.text}</p>
      {s.published && (
        <p className="small">
          The answer is also on our disclosure log: <PageLink url={s.published.url}>{s.published.title}</PageLink>
        </p>
      )}
    </div>
  );
}

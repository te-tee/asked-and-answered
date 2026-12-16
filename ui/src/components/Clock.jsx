import React, { useState } from 'react';
import { formatDate, plural } from '../format.js';

const TONE = { ok: 'calm', warn: 'warn', danger: 'danger', paused: 'paused', done: 'done', late: 'late' };

/** A deadline badge stays quiet while there's time; colour starts at 5 working days left. */
export const clockPill = (tone) => `pill pill-${TONE[tone] ?? 'calm'}`;

function Meter({ clock }) {
  if (!clock.period) return null;
  const used = Math.min(clock.period, clock.workingDaysUsed ?? (clock.workingDaysTaken ?? clock.period));
  const cells = Array.from({ length: clock.period }, (_, i) => i < used);
  const tone = clock.badge.tone === 'danger' ? 'danger' : clock.badge.tone === 'warn' ? 'warn' : 'ok';
  return (
    <div className={`meter ${tone}`} role="img" aria-label={`${used} of ${clock.period} working days used`}>
      {cells.map((u, i) => <i key={i} className={u ? 'used' : ''} />)}
    </div>
  );
}

function headline(clock) {
  switch (clock.state) {
    case 'paused':
      return `Clock stopped on ${formatDate(clock.pausedSince, { weekday: true })}`;
    case 'answered':
    case 'answered-late':
      return `Answered ${formatDate(clock.answeredAt, { weekday: true })}`;
    default:
      return `Due ${formatDate(clock.dueDate, { weekday: true })}`;
  }
}

function subline(clock) {
  switch (clock.state) {
    case 'paused':
      return `${plural(clock.daysLeft, 'working day')} left when it restarts. ${clock.pausedReason === 'fee' ? 'Waiting for the fee.' : 'Waiting for the requester to clarify.'}`;
    case 'answered':
      return `Within the deadline (${formatDate(clock.dueDate)}), in ${plural(clock.workingDaysTaken, 'working day')}.`;
    case 'answered-late':
      return `${plural(clock.lateBy, 'working day')} after the deadline of ${formatDate(clock.dueDate)}.`;
    case 'overdue':
      return `The deadline was ${formatDate(clock.dueDate)}.`;
    case 'due-today':
      return 'Respond by the end of today.';
    default:
      return `Received ${formatDate(clock.received)} · ${clock.lawLabel}${clock.appliedExtensions.length ? ' · extended' : ''}`;
  }
}

/** The legal clock: badge, due date, working-day meter and the cited explanation. */
export default function Clock({ clock, compact = false, pill = true, children }) {
  const [open, setOpen] = useState(false);
  const tone = TONE[clock.badge.tone] ?? 'calm';
  return (
    <div className="stack">
      <div className="row-between">
        <div className="stack" style={{ gap: 2 }}>
          <div className="clock-due">{headline(clock)}</div>
          <div className="muted small">{subline(clock)}</div>
        </div>
        {pill && <span className={`pill pill-${tone}`}>{clock.badge.text}</span>}
      </div>
      {!compact && <Meter clock={clock} />}
      {!compact && (
        <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary>How this date was worked out</summary>
          <ul className="timeline" style={{ marginTop: 8 }}>
            {clock.lines.map((l, i) => (
              <li key={i}>
                <span className="t-date">{formatDate(l.date, { weekday: true, year: false })}</span>
                <span>
                  {l.text}
                  {l.cite && <div className="cite">{l.cite}</div>}
                </span>
              </li>
            ))}
            <li>
              <span className="t-date">Rule</span>
              <span className="cite">{clock.workingDayCite}{clock.dueNote ? `. ${clock.dueNote}.` : ''}</span>
            </li>
          </ul>
          <p className="cite" style={{ marginTop: 8 }}>An operational deadline worked out from the law's rules, not legal advice.</p>
        </details>
      )}
      {children}
    </div>
  );
}

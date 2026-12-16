import React, { useState } from 'react';

const today = () => new Date().toISOString().slice(0, 10);

/** What can happen to the clock next, given its state and the law. */
export function nextEvents(clock, law) {
  if (clock.state === 'answered' || clock.state === 'answered-late') return [];
  if (clock.state === 'paused') {
    return clock.pausedReason === 'fee' ? [{ type: 'fee-paid', label: 'Fee paid' }] : [{ type: 'clarification-received', label: 'Clarification received' }];
  }
  const out = [{ type: 'clarification-requested', label: 'Asked for clarification' }];
  if (law?.feePauses) out.push({ type: 'fee-notice', label: 'Fees notice sent' });
  for (const x of clock.availableExtensions) out.push({ type: 'extension', kind: x.kind, label: x.label, cite: x.cite });
  return out;
}

/** Buttons that record what happened, each with a date (defaults to today; back-dating is allowed). */
export default function ClockActions({ clock, onRecord, busy }) {
  const [picked, setPicked] = useState(null);
  const [at, setAt] = useState(today());
  const options = nextEvents(clock, { feePauses: clock.lawShort !== 'IFG' });
  if (!options.length) return null;
  if (!picked) {
    return (
      <div className="row">
        {options.map((o) => (
          <button key={o.type + (o.kind ?? '')} className="btn btn-sm" disabled={busy} onClick={() => setPicked(o)} title={o.cite ?? ''}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <form
      className="row card card-sunken"
      onSubmit={(e) => {
        e.preventDefault();
        onRecord({ type: picked.type, kind: picked.kind, at }).then(() => setPicked(null));
      }}
    >
      <span className="strong">{picked.label}</span>
      <label className="row small muted">
        on
        <input className="input" type="date" value={at} max={today()} onChange={(e) => setAt(e.target.value)} required />
      </label>
      <button className="btn btn-primary btn-sm" disabled={busy} type="submit">Record</button>
      <button className="btn btn-subtle btn-sm" type="button" onClick={() => setPicked(null)}>Cancel</button>
      {picked.cite && <div className="cite" style={{ flexBasis: '100%' }}>{picked.cite}</div>}
    </form>
  );
}

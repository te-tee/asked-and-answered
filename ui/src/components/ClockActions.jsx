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
  const [expanded, setExpanded] = useState(false);
  const [at, setAt] = useState(today());
  const options = nextEvents(clock, { feePauses: clock.lawShort !== 'IFG' });
  if (!options.length) return null;
  if (!picked) {
    // Paused clocks have one obvious next step: show it. Otherwise the steps wait behind one quiet button.
    if (!expanded && clock.state !== 'paused') {
      return (
        <div>
          <button type="button" className="btn btn-sm" onClick={() => setExpanded(true)} aria-expanded="false" title="Asked for clarification, a fees notice or an extension">Record a clock step</button>
        </div>
      );
    }
    return (
      <div className="stack" style={{ gap: 6 }}>
        {clock.state !== 'paused' && <span className="small muted">What happened?</span>}
        <div className="row">
          {options.map((o) => (
            <button key={o.type + (o.kind ?? '')} type="button" className="btn btn-sm" disabled={busy} onClick={() => setPicked(o)} title={o.cite ?? ''}>
              {o.label}
            </button>
          ))}
          {clock.state !== 'paused' && <button type="button" className="btn btn-sm btn-subtle" onClick={() => setExpanded(false)}>Cancel</button>}
        </div>
      </div>
    );
  }
  return (
    <form
      className="row card card-sunken"
      onSubmit={(e) => {
        e.preventDefault();
        onRecord({ type: picked.type, kind: picked.kind, at }).then(() => { setPicked(null); setExpanded(false); });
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

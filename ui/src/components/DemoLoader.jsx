import React, { useEffect, useState, useRef } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';

/** "Load the demo": runs the loader's steps one call at a time and shows progress. */
export default function DemoLoader() {
  const [status, setStatus] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState([]);
  const [sending, setSending] = useState(false);
  const stop = useRef(false);

  useEffect(() => {
    call('seedStatus').then(setStatus, (e) => setError(errorText(e)));
    return () => {
      stop.current = true;
    };
  }, []);

  const run = async (restart) => {
    setRunning(true);
    setError(null);
    stop.current = false;
    try {
      let st = await call('seedNext', { restart });
      setStatus(st);
      while (!stop.current && !st.state?.done && !st.state?.error) {
        st = await call('seedNext');
        setStatus(st);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  // a new request, filed as a member of the public would, so the team can watch it be recognised as it lands
  const sendTest = async () => {
    setSending(true);
    setError(null);
    try {
      const r = await call('seedTestRequest');
      setSent((x) => [r, ...x].slice(0, 3));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSending(false);
    }
  };

  const s = status?.state;
  const steps = status?.steps ?? [];
  const pct = s ? Math.round(((s.done ? steps.length : s.next) / Math.max(1, steps.length)) * 100) : 0;
  return (
    <section className="card stack settings-group">
      <h2 className="settings-title">Demo: Wrenmouth City Council</h2>
      <p className="small muted">
        A fictional council's records team: 60 answered requests and 22 open. Loading again replaces the earlier demo and
        touches nothing else.
      </p>
      {error && <div className="banner banner-error">{error}</div>}
      {s?.error && <div className="banner banner-error">Stopped at: {s.error}. Press Continue to retry that step.</div>}
      {running || (s && !s.done && !s.error && s.next > 0) ? (
        <div className="stack">
          <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
          <span className="small muted">{steps[s?.next]?.label ?? 'Starting'}…</span>
        </div>
      ) : null}
      {s?.done && (
        <div className="banner banner-ok">
          <div className="stack">
            <span>Demo loaded into project {s.projectKey}. Open the Records desk from the project's sidebar.</span>
            {s.hero && (
              <span className="small">
                Start with <IssueLink issueKey={s.hero.consultants} /> (asked before), <IssueLink issueKey={s.hero.cyber} /> (round-robin) and <IssueLink issueKey={s.hero.potholes} /> (third time asked).
              </span>
            )}
            {s.note && <span className="small">{s.note}</span>}
          </div>
        </div>
      )}
      {s?.done && !running && (
        <div className="stack-xs test-request">
          <div className="row">
            <button type="button" className="btn" onClick={sendTest} disabled={sending}>{sending ? 'Sending…' : 'Send a test request'}</button>
            <span className="small muted">Files a new request as a member of the public would.</span>
          </div>
          {sent.map((r) => (
            <span key={r.key} className="small test-request-row">
              <span className="lozenge lz-ok">Arrived</span> <IssueLink issueKey={r.key} /> {r.title}
            </span>
          ))}
        </div>
      )}
      <div className="row">
        {s && !s.done && s.next > 0 && !running ? (
          <button type="button" className="btn btn-primary" onClick={() => run(false)}>Continue loading</button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={running} onClick={() => run(true)}>{s?.done ? 'Load the demo again' : 'Load the demo'}</button>
        )}
        {running && <button type="button" className="btn btn-subtle" onClick={() => (stop.current = true)}>Pause</button>}
      </div>
    </section>
  );
}

import React, { useEffect, useState, useRef } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';

/** "Load the demo": runs the loader's steps one call at a time and shows progress. */
export default function DemoLoader() {
  const [status, setStatus] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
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

  const s = status?.state;
  const steps = status?.steps ?? [];
  const pct = s ? Math.round(((s.done ? steps.length : s.next) / Math.max(1, steps.length)) * 100) : 0;
  return (
    <section className="card stack settings-group">
      <h2 className="settings-title">Demo: Wrenmouth City Council</h2>
      <p className="small muted">
        Creates a service project with a fictional council's records team: 60 answered requests and 22 open ones, including a round-robin of 12 and a
        subject asked for the third time. Loading again replaces the earlier demo and touches nothing else.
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

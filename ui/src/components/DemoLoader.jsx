import React, { useEffect, useState, useRef } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';

const REQUESTS_TOTAL = 82;

/** Ticks once a second while `on`, so the running step shows elapsed time and never looks frozen. */
function useElapsed(on, resetKey) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    setSec(0);
    if (!on) return undefined;
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [on, resetKey]);
  return sec;
}
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/**
 * One line per loader step: ✓ done, spinner + timer while running, ✕ with the reason if it stopped, dim if waiting.
 * The longest step (filing requests) also shows a count, from `state.created`.
 */
function SeedSteps({ steps, state, running }) {
  const next = state?.done ? steps.length : (state?.next ?? 0);
  const elapsed = useElapsed(running && !state?.done, next);
  return (
    <ol className="seed-steps" aria-live="polite">
      {steps.map((step, i) => {
        const stopped = state?.error && i === next;
        const kind = i < next ? 'done' : stopped ? 'error' : i === next && running ? 'active' : 'todo';
        const count = step.id === 'requests' && kind === 'active' && state?.created ? ` · ${Math.min(state.created, REQUESTS_TOTAL)} of ${REQUESTS_TOTAL}` : '';
        return (
          <li key={step.id} className={kind} aria-current={kind === 'active' ? 'step' : undefined}>
            <span className="seed-mark" aria-hidden="true">{kind === 'done' ? '✓' : kind === 'error' ? '✕' : kind === 'active' ? <i className="spinner" /> : '○'}</span>
            <span className="seed-label">
              {step.label}
              {kind === 'active' && <span className="seed-meta">{count} · {clock(elapsed)}</span>}
              {kind === 'error' && <span className="seed-error">{state.error.replace(`${step.label}: `, '')}</span>}
            </span>
            <span className="sr-only">{kind === 'done' ? 'done' : kind === 'error' ? 'stopped' : kind === 'active' ? 'running' : 'waiting'}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** "Load the demo": runs the loader's steps one call at a time and shows each step's progress. */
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
    // The first call can take ~15 s (clearing the old demo); show step 1 running now instead of the stale finished list.
    if (restart) setStatus((st) => (st ? { ...st, state: { next: 0, done: false, error: null } } : st));
    else setStatus((st) => (st?.state ? { ...st, state: { ...st.state, error: null } } : st));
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
  // Show the checklist once a load has started (or finished), so a judge always sees which step is running.
  const showSteps = steps.length > 0 && (running || (s && (s.done || s.error || s.next > 0)));
  return (
    <section className="card stack settings-group">
      <h2 className="settings-title">Demo: Wrenmouth City Council</h2>
      <p className="small muted">
        A fictional council's records team: 60 answered requests and 22 open. Loading again replaces the earlier demo and
        touches nothing else. It takes about three minutes.
      </p>
      {error && <div className="banner banner-error">{error}</div>}
      {showSteps && <SeedSteps steps={steps} state={s} running={running} />}
      {s?.error && !running && <p className="small muted">Press Continue loading to retry the step that stopped.</p>}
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
            <span className="small">To see each part work on this site, run <strong>Check this site</strong> below.</span>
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
        {s && !s.done && (s.next > 0 || s.error) && !running ? (
          <button type="button" className="btn btn-primary" onClick={() => run(false)}>Continue loading</button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={running} onClick={() => run(true)}>{s?.done ? 'Load the demo again' : 'Load the demo'}</button>
        )}
        {running && <button type="button" className="btn btn-subtle" onClick={() => (stop.current = true)}>Pause</button>}
      </div>
    </section>
  );
}

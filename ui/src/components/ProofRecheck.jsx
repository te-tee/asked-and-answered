import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import { Spark, SIMULATED } from './AiCheck.jsx';

/**
 * Runs the app's own AI check on the 300 published judged pairs and compares it with the judgements. A few pairs per
 * call; the page keeps calling while it is open, and picks up where it stopped.
 */
export default function ProofRecheck() {
  const [s, setS] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(null);
  const stop = useRef(false);
  useEffect(() => {
    call('recheckStatus').then(setS, (e) => setError(errorText(e)));
    return () => {
      stop.current = true;
    };
  }, []);

  const run = async (restart = false) => {
    setRunning(true);
    setError(null);
    stop.current = false;
    try {
      let next = await call('recheckNext', { restart });
      setS(next);
      while (!stop.current && !next.finishedAt && next.last?.length) {
        next = await call('recheckNext');
        setS(next);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRunning(false);
    }
  };
  const copy = async () => {
    try {
      const rows = await call('recheckExport');
      await navigator.clipboard.writeText(JSON.stringify({ summary: s.summary, rows }, null, 1));
      setCopied('Copied.');
    } catch {
      setCopied('Copy did not work in this browser.');
    }
  };

  if (!s) return null;
  const m = s.summary;
  const started = m.done > 0;
  return (
    <div className="stack recheck" aria-live="polite">
      <span className="strong"><Spark size={14} /> Check the proof with Claude</span>
      <p className="small muted">Runs the AI check on the 300 judged pairs in docs/proof, titles only, and compares it with the published judgements. About 300 checks: keep this page open.</p>
      {started && (
        <>
          <div className="progress" role="progressbar" aria-label="Pairs checked" aria-valuemin={0} aria-valuemax={m.total} aria-valuenow={m.done}><i style={{ width: `${(100 * m.done) / m.total}%` }} /></div>
          <span className="small">{m.done} of {m.total} checked{m.unclear ? `, ${m.unclear} too unclear to judge from the titles` : ''}{s.failed ? `, ${s.failed} with no answer` : ''}.</span>
          {m.done >= 20 && (
            <p className="small">
              Claude agrees with the judgements on <strong>{m.agreeShare}%</strong>. When the matcher and Claude both say a match is right, <strong>{m.bothPrecision}%</strong> were judged useful, against {m.matcherPrecision}% for the matcher alone.
            </p>
          )}
        </>
      )}
      {s.ai.model === SIMULATED && <span className="small muted">In the sandbox the check is simulated, so these numbers mean nothing. Run it on a site with Forge LLMs.</span>}
      {!s.ai.available && <span className="small muted">The AI check isn't available: {s.ai.reason ?? 'turned off'}.</span>}
      <div className="row">
        {!s.finishedAt && <button type="button" className="btn btn-sm" onClick={() => run(false)} disabled={running || !s.ai.available}>{running ? 'Checking…' : started ? 'Carry on' : 'Run it'}</button>}
        {started && <button type="button" className="btn btn-subtle btn-sm" onClick={copy} disabled={running}>Copy results</button>}
        {s.finishedAt && <button type="button" className="btn btn-subtle btn-sm" onClick={() => run(true)} disabled={running}>Start again</button>}
        {copied && <span className="small muted" role="status">{copied}</span>}
      </div>
      {error && <span className="small danger-text" role="alert">{error}</span>}
    </div>
  );
}

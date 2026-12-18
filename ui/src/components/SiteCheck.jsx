import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import { formatDate } from '../format.js';

const MARK = { pass: '✓', fail: '✕', skip: '–' };
const SAID = { pass: 'passed', fail: 'failed', skip: 'skipped' };
const at = (iso) => {
  const d = new Date(iso);
  return `${formatDate(iso.slice(0, 10), { year: true })} at ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** "Check this site": runs the demo's path on the real site, one check per call, and keeps a tick for each. */
export default function SiteCheck() {
  const [st, setSt] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const stop = useRef(false);

  useEffect(() => {
    call('siteCheckStatus').then(setSt, () => {});
    return () => {
      stop.current = true;
    };
  }, []);

  const run = async () => {
    setRunning(true);
    setError(null);
    stop.current = false;
    setSt((s) => (s ? { ...s, run: { results: [], next: 0, done: false } } : s));
    try {
      let s = await call('siteCheckNext', { restart: true });
      setSt(s);
      while (!stop.current && !s.run?.done) {
        s = await call('siteCheckNext');
        setSt(s);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  const checks = st?.checks ?? [];
  const r = st?.run;
  const byId = Object.fromEntries((r?.results ?? []).map((x) => [x.id, x]));
  const shown = running || r?.results?.length;
  const allGood = r?.done && r.failed === 0 && r.results.length === checks.length;
  return (
    <section className="card stack settings-group" aria-labelledby="site-check-title">
      <div className="row site-check-head">
        <h2 className="settings-title" id="site-check-title">Check this site</h2>
        {r?.done && !running && (
          <span className={`lozenge ${allGood ? 'lz-ok' : r.failed ? 'lz-danger' : 'lz-warn'}`}>
            {r.failed ? `${r.failed} failed` : `${r.passed} of ${checks.length} passed`}
          </span>
        )}
      </div>
      <p className="small muted">Files one new request in the demo and checks each part works here. About a minute.</p>
      {error && <div className="banner banner-error">{error}</div>}
      {shown ? (
        <ol className="seed-steps site-check" aria-live="polite">
          {checks.map((c, i) => {
            const res = byId[c.id];
            const active = running && !res && i === (r?.next ?? 0);
            const kind = res ? res.state : active ? 'active' : 'todo';
            return (
              <li key={c.id} className={`sc-${kind}`} aria-current={active ? 'step' : undefined}>
                <span className="seed-mark" aria-hidden="true">{res ? MARK[res.state] : active ? <i className="spinner" /> : '○'}</span>
                <span className="seed-label">
                  {c.label}
                  {res?.detail && <span className="sc-detail">{res.detail}</span>}
                  {active && c.id === 'arrival' && <span className="sc-detail">Waiting for Jira to match the new request</span>}
                </span>
                <span className="sr-only">{res ? SAID[res.state] : active ? 'running' : 'waiting'}</span>
              </li>
            );
          })}
        </ol>
      ) : null}
      {r?.finishedAt && !running && <p className="small muted">Last run {at(r.finishedAt)}.</p>}
      <div className="row">
        <button type="button" className={`btn ${r?.done ? '' : 'btn-primary'}`} disabled={running} onClick={run}>
          {running ? 'Checking…' : r?.done ? 'Run the check again' : 'Run the check'}
        </button>
      </div>
    </section>
  );
}

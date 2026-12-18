import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import { num } from '../format.js';

const MARK = { ok: '✓', todo: '!', off: '○' };

/** Reads the team's past replies batch by batch, so a long history never runs into a time limit. */
function ReadReplies({ total, onDone }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState(null);
  const stop = useRef(false);
  useEffect(() => () => (stop.current = true), []);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      let left = total;
      let read = 0;
      while (!stop.current && left > 0) {
        const r = await call('readPastReplies');
        read += r.read;
        left = r.remaining;
        setDone(read);
        if (!r.read) break;
      }
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="setup-action">
      <button type="button" className="btn btn-sm" onClick={run} disabled={busy}>
        {busy ? `Reading ${num(done)} of ${num(total)}…` : 'Read past replies'}
      </button>
      {error && <span className="small" style={{ color: "var(--danger)" }}>{error}</span>}
    </span>
  );
}

/** Pick the records project, request type and disclosure space; then one line per thing that works or needs doing. */
export default function Setup() {
  const [opts, setOpts] = useState(null);
  const [types, setTypes] = useState([]);
  const [pick, setPick] = useState({ serviceDeskId: '', requestTypeId: '', spaceKey: '' });
  const [check, setCheck] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const refresh = () => call('setupCheck').then(setCheck, (e) => setError(errorText(e)));
  useEffect(() => {
    Promise.all([call('setupOptions'), call('setupCheck')]).then(([o, c]) => {
      setOpts(o);
      setCheck(c);
      setPick({ serviceDeskId: c.config.serviceDeskId ?? '', requestTypeId: c.config.requestTypeId ?? '', spaceKey: c.config.spaceKey ?? '' });
    }, (e) => setError(errorText(e)));
  }, []);
  useEffect(() => {
    if (!pick.serviceDeskId) return setTypes([]);
    call('requestTypes', { serviceDeskId: pick.serviceDeskId }).then(setTypes, () => setTypes([]));
  }, [pick.serviceDeskId]);

  const changed = check && (String(pick.serviceDeskId) !== String(check.config.serviceDeskId ?? '') || String(pick.requestTypeId) !== String(check.config.requestTypeId ?? '') || pick.spaceKey !== (check.config.spaceKey ?? ''));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      setCheck(await call('saveSetup', pick));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  const set = (k) => (e) => setPick({ ...pick, [k]: e.target.value, ...(k === 'serviceDeskId' ? { requestTypeId: '' } : {}) });

  return (
    <section className="card stack settings-group setup" aria-labelledby="setup-title">
      <div className="row-between">
        <h2 className="settings-title" id="setup-title">Your records project</h2>
        {check && <span className={`lozenge ${check.ready ? 'lz-ok' : 'lz-warn'}`}>{check.ready ? 'Ready' : 'Not ready yet'}</span>}
      </div>
      {error && <div className="banner banner-error">{error}</div>}
      {!opts ? (
        <div className="skeleton" />
      ) : (
        <>
          <div className="form-grid setup-picks">
            <label className="field">
              <span>Requests arrive in</span>
              <select className="input" value={pick.serviceDeskId} onChange={set('serviceDeskId')}>
                <option value="">Pick a service project</option>
                {opts.desks.map((d) => <option key={d.id} value={d.id}>{d.projectName}</option>)}
              </select>
            </label>
            <label className="field">
              <span>People ask with</span>
              <select className="input" value={pick.requestTypeId} onChange={set('requestTypeId')} disabled={!types.length}>
                <option value="">No portal suggestions</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Publish answers to</span>
              <select className="input" value={pick.spaceKey} onChange={set('spaceKey')}>
                <option value="">No disclosure log</option>
                {opts.spaces.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
              </select>
            </label>
          </div>
          {changed && (
            <div><button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving || !pick.serviceDeskId}>{saving ? 'Checking…' : 'Save and check'}</button></div>
          )}
        </>
      )}
      {check && (
        <ul className="setup-checks">
          {check.checks.map((c) => (
            <li key={c.id} className={`setup-check setup-${c.state}`}>
              <span className="setup-mark" aria-hidden="true">{MARK[c.state]}</span>
              <span className="setup-text">
                <span>{c.title}</span>
                {c.detail && <span className="small muted">{c.detail}</span>}
              </span>
              <span className="sr-only">{c.state === 'ok' ? 'working' : c.state === 'todo' ? 'needs doing' : 'optional, not set'}</span>
              {c.id === 'history' && c.state === 'todo' && <ReadReplies total={c.toRead} onDone={refresh} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

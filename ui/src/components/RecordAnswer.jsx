import React, { useEffect, useState } from 'react';
import { call, errorText } from '../api.js';
import { OUTCOME } from './kinds.js';

/** For a request answered without a draft (by email, by post): record what was released, with the exemption checklist. */
export default function RecordAnswer({ law, onDone }) {
  const [laws, setLaws] = useState(null);
  const [outcome, setOutcome] = useState('released');
  const [summary, setSummary] = useState('');
  const [docs, setDocs] = useState('');
  const [ex, setEx] = useState([]);
  const [resolve, setResolve] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    call('exemptions', { law }).then(setLaws, (e) => setError(errorText(e)));
  }, [law]);

  const toggle = (x) => setEx((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('sendAnswer', {
        mode: 'record',
        resolve,
        release: { outcome, summary, documents: docs.split('\n').map((d) => d.trim()).filter(Boolean), exemptions: ex },
      });
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      {error && <div className="banner banner-error small">{error}</div>}
      <label className="field">
        <span className="small strong">Outcome</span>
        <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          {Object.entries(OUTCOME).filter(([k]) => k !== 'answered').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="small strong">What was released</span>
        <textarea className="input" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="In a sentence or two, as it would read on the disclosure log" />
      </label>
      <label className="field">
        <span className="small strong">Documents, one per line</span>
        <textarea className="input" rows={2} value={docs} onChange={(e) => setDocs(e.target.value)} />
      </label>
      {laws && (
        <fieldset className="field exemptions">
          <legend className="small strong">Exemptions applied ({laws.label})</legend>
          {laws.exemptions.map((x) => {
            const v = `${x.cite} ${x.label}`;
            return (
              <label key={x.cite} className="check small">
                <input type="checkbox" checked={ex.includes(v)} onChange={() => toggle(v)} />
                <span><span className="strong">{x.cite}</span> {x.label}</span>
              </label>
            );
          })}
        </fieldset>
      )}
      <label className="check small">
        <input type="checkbox" checked={resolve} onChange={(e) => setResolve(e.target.checked)} /> Close the request
      </label>
      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Recording…' : 'Record the answer'}</button>
      </div>
      <p className="cite">A checklist, not legal advice. Exemptions and their tests are in the law itself.</p>
    </form>
  );
}

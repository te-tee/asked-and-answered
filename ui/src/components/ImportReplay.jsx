import React, { useRef, useState } from 'react';
import { parseCsv, guessColumns, recordsFromRows } from '@engine/csv.js';
import { replay, buckets } from '@engine/replay.js';
import { plural } from '../format.js';

// "Try it on your own log": a council exports its FOI log or case list as CSV, and the same as-of replay runs on it,
// in this page. The file is read in the browser; nothing is uploaded, sent or saved.

const FIELDS = [
  { k: 'title', label: 'Request title', need: true },
  { k: 'received', label: 'Date received', need: true },
  { k: 'answered', label: 'Date answered' },
  { k: 'outcome', label: 'Outcome' },
  { k: 'ref', label: 'Reference' },
  { k: 'url', label: 'Link to the answer' },
];
const MAX_BYTES = 15 * 1024 * 1024;

export default function ImportReplay({ sample = false, View }) {
  const [file, setFile] = useState(null); // { name, rows }
  const [cols, setCols] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const input = useRef(null);

  const load = (name, text) => {
    const rows = parseCsv(text);
    if (rows.length < 3) throw new Error(`${name} has no rows to replay.`);
    setFile({ name, rows });
    setCols(guessColumns(rows[0]));
    setResult(null);
    setError(null);
  };
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_BYTES) return setError('That file is over 15 MB. Export fewer years, or only the columns listed here.');
    try {
      load(f.name, await f.text());
    } catch (err) {
      setError(err.message);
    }
  };
  const useSample = async () => {
    try {
      const res = await fetch('./sample-disclosure-log.csv');
      if (!res.ok) throw new Error('The sample log could not be loaded.');
      load('sample-disclosure-log.csv', await res.text());
    } catch (err) {
      setError(err.message);
    }
  };
  const run = () => {
    setBusy(true);
    setError(null);
    // let the button show its busy state before the replay takes the main thread
    setTimeout(() => {
      try {
        const { records, skipped } = recordsFromRows(file.rows, cols);
        if (records.length < 2) throw new Error('No rows had both a title and a date received in the columns chosen.');
        const r = replay(records);
        setResult({ ...r, buckets: buckets(r.pairs), skipped, answered: records.filter((x) => x.release).length });
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    }, 30);
  };
  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
  };

  const head = file?.rows[0] ?? [];
  const ready = cols.title != null && cols.received != null;
  const skippedText = (s) => {
    const parts = [];
    if (s.noDate) parts.push(`${plural(s.noDate, 'row')} without a date received we could read`);
    if (s.noTitle) parts.push(`${plural(s.noTitle, 'row')} without a title`);
    if (s.duplicate) parts.push(`${plural(s.duplicate, 'repeated reference')}`);
    if (s.overLimit) parts.push(`${plural(s.overLimit, 'row')} past the first 5,000`);
    return parts.length ? `Left out: ${parts.join(', ')}.` : '';
  };

  return (
    <section className="card stack import" aria-label="Try it on your own log">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="stack-xs">
          <h2 className="settings-title">Try it on your own log</h2>
          <p className="small muted">
            Export your FOI log or case list as a CSV and the same replay runs on it here. The file is read in this page:
            nothing is uploaded or saved.
          </p>
        </div>
        {file && <button type="button" className="btn btn-subtle btn-sm" onClick={reset}>Start again</button>}
      </div>
      {error && <div className="banner banner-error small">{error}</div>}

      {!file && (
        <div className="import-drop">
          <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" onChange={pick} hidden />
          <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}>Choose a CSV file</button>
          {sample && <button type="button" className="btn" onClick={useSample}>Use the sample log</button>}
          <span className="small subtlest">It needs at least a title and a date received for each request. A date answered and an outcome make it better.</span>
        </div>
      )}

      {file && !result && (
        <div className="stack">
          <span className="small"><span className="strong">{file.name}</span> · {plural(file.rows.length - 1, 'row')} · {plural(head.length, 'column')}</span>
          <div className="import-map">
            {FIELDS.map((f) => (
              <label key={f.k} className="field">
                <span>{f.label}{f.need ? '' : ' (optional)'}</span>
                <select className="input" value={cols[f.k] ?? ''} onChange={(e) => setCols({ ...cols, [f.k]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">{f.need ? 'Choose a column' : 'Not in this file'}</option>
                  {head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="table-wrap">
            <table className="table small">
              <thead><tr>{FIELDS.filter((f) => cols[f.k] != null).map((f) => <th key={f.k}>{f.label}</th>)}</tr></thead>
              <tbody>
                {file.rows.slice(1, 4).map((r, i) => (
                  <tr key={i}>{FIELDS.filter((f) => cols[f.k] != null).map((f) => <td key={f.k}>{String(r[cols[f.k]] ?? '').slice(0, 80)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={run} disabled={!ready || busy}>{busy ? 'Replaying…' : `Replay ${plural(file.rows.length - 1, 'request')}`}</button>
            {!ready && <span className="small muted">Choose the title and date received columns.</span>}
          </div>
        </div>
      )}

      {result && (
        <div className="stack-lg">
          <p className="small muted">
            {file.name}: {plural(result.requests, 'request')} replayed, {result.answered} with a recorded answer. {skippedText(result.skipped)} Matching
            uses the titles{cols.text != null ? ' and request text' : ''} only, so this is a first look, not a measured result.
          </p>
          <View d={result} external scope={file.name} />
        </div>
      )}
    </section>
  );
}

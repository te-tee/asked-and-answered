import React, { useEffect, useRef, useState } from 'react';
import { parseCsv, guessColumns, recordsFromRows } from '@engine/csv.js';
import { replay } from '@engine/replay.js';
import { repeatMap } from '@engine/map.js';
import { MapView } from '../views/RepeatMap.jsx';
import { plural } from '../format.js';

// "Try it on your own log": a council exports its FOI log or case list as CSV and gets its own repeat map, built
// the same way as the one above. The file is read in this page: nothing is uploaded, sent or saved.

const FIELDS = [
  { k: 'title', label: 'Request title', need: true },
  { k: 'received', label: 'Date received', need: true },
  { k: 'answered', label: 'Date answered' },
  { k: 'outcome', label: 'Outcome' },
  { k: 'ref', label: 'Reference' },
];
const MAX_BYTES = 15 * 1024 * 1024;

function build(rows, cols, hoursPerRequest) {
  const { records, skipped } = recordsFromRows(rows, cols);
  if (records.length < 2) throw new Error('No rows had both a title and a date received in the columns chosen.');
  const rep = replay(records, { examples: 0 });
  return { map: repeatMap(records, rep, hoursPerRequest ? { hoursPerRequest } : {}), skipped, answered: records.filter((x) => x.release).length };
}

const skippedText = (s) => {
  const n = s.noDate + s.noTitle + s.duplicate + s.overLimit;
  if (!n) return '';
  const why = [];
  if (s.noDate) why.push('no date we could read');
  if (s.noTitle) why.push('no title');
  if (s.duplicate) why.push('a repeated reference');
  if (s.overLimit) why.push('older than the newest 15,000');
  return ` ${plural(n, 'row')} left out (${why.join(', ')}).`;
};

export default function ImportMap({ sample = false, hoursPerRequest }) {
  const [file, setFile] = useState(null); // { name, rows }
  const [cols, setCols] = useState({});
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const input = useRef(null);
  const top = useRef(null);

  const run = (f, c) => {
    setBusy(true);
    setError(null);
    // let the button show its busy state before the replay takes the main thread
    setTimeout(() => {
      try {
        setResult(build(f.rows, c, hoursPerRequest));
        setEdit(false);
      } catch (err) {
        setResult(null);
        setEdit(true);
        setError(err.message);
      } finally {
        setBusy(false);
      }
    }, 30);
  };
  // the columns are usually plain to read from the header: go straight to the map, and offer to change them after
  const load = (name, text) => {
    const rows = parseCsv(text);
    if (rows.length < 3) throw new Error(`${name} has no rows to map.`);
    const f = { name, rows };
    const c = guessColumns(rows[0]);
    setFile(f);
    setCols(c);
    setResult(null);
    if (c.title != null && c.received != null) run(f, c);
    else setEdit(true);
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
      const res = await fetch('./sample-foi-log.csv');
      if (!res.ok) throw new Error('The sample log could not be loaded.');
      load('sample-foi-log.csv', await res.text());
    } catch (err) {
      setError(err.message);
    }
  };
  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setEdit(false);
  };
  useEffect(() => {
    if (result) top.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [result]);

  const head = file?.rows[0] ?? [];
  const ready = cols.title != null && cols.received != null;

  return (
    <section ref={top} className="card stack import" aria-label="Try it on your own log">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="stack-xs">
          <h2 className="settings-title">{result ? `Your log: ${file.name}` : 'Try it on your own log'}</h2>
          <p className="small muted">
            {result
              ? `${file.name === 'sample-foi-log.csv' ? 'Kestrel Bay Borough Council is fictional: three years of its log, as a case system exports it. ' : ''}${plural(result.map.headline.requests, 'request')}, ${result.answered} with a recorded answer.${skippedText(result.skipped)} Matched on titles only, so take it as a first look.`
              : 'Drop in a CSV export of your FOI log and see its repeat map. The file stays in this page.'}
          </p>
        </div>
        {file && (
          <div className="row" style={{ gap: 8, flexShrink: 0 }}>
            {result && !edit && <button type="button" className="btn btn-subtle btn-sm" onClick={() => setEdit(true)}>Change columns</button>}
            <button type="button" className="btn btn-subtle btn-sm" onClick={reset}>Start again</button>
          </div>
        )}
      </div>
      {error && <div className="banner banner-error small">{error}</div>}

      {!file && (
        <div className="row">
          <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" onChange={pick} hidden />
          <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}>Choose a CSV file</button>
          {sample && <button type="button" className="btn" onClick={useSample}>Use a sample log</button>}
        </div>
      )}

      {file && edit && (
        <div className="stack">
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
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => run(file, cols)} disabled={!ready || busy}>{busy ? 'Mapping…' : 'Show the map'}</button>
            {!ready && <span className="small muted">Choose the title and date received columns.</span>}
          </div>
        </div>
      )}

      {busy && !edit && <div className="skeleton" style={{ height: 320, borderRadius: 8 }} aria-busy="true" />}
      {result && !busy && <MapView key={file.name + JSON.stringify(cols)} m={result.map} external />}
    </section>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import { parseCsv, guessColumns } from '@engine/csv.js';
import { answersFromRows, MAX_COUNCILS } from '@engine/neighbours.js';
import { formatDate, plural } from '../format.js';

// Other councils' published answers: a team adds a neighbour's disclosure log (a CSV it already publishes) and sees,
// on each request, how that council answered the same question. The file is read in this page; only titles, dates,
// outcomes and links are saved.

const FIELDS = [
  { k: 'title', label: 'Request title', need: true },
  { k: 'answered', label: 'Date answered', need: true },
  { k: 'outcome', label: 'Outcome' },
  { k: 'url', label: 'Link to their answer' },
  { k: 'ref', label: 'Reference' },
];
const MAX_BYTES = 15 * 1024 * 1024;

export default function Neighbours() {
  const [councils, setCouncils] = useState(null);
  const [name, setName] = useState('');
  const [file, setFile] = useState(null); // { name, rows }
  const [cols, setCols] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const input = useRef(null);

  useEffect(() => {
    call('neighbours').then((r) => setCouncils(r.councils), (e) => setMsg({ kind: 'error', text: errorText(e) }));
  }, []);

  const parsed = (() => {
    if (!file) return null;
    try {
      return answersFromRows(file.rows, cols);
    } catch (e) {
      return { error: e.message };
    }
  })();
  const load = (fileName, text) => {
    const rows = parseCsv(text);
    if (rows.length < 2) return setMsg({ kind: 'error', text: `${fileName} has no rows.` });
    setFile({ name: fileName, rows });
    setCols(guessColumns(rows[0]));
  };
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setMsg(null);
    if (f.size > MAX_BYTES) return setMsg({ kind: 'error', text: 'That file is over 15 MB. Export fewer years.' });
    load(f.name, await f.text());
  };
  // with the demo loaded, a fictional third council's log to try the import on
  const useSample = async () => {
    setMsg(null);
    try {
      const res = await fetch('./sample-foi-log.csv');
      if (!res.ok) throw new Error('The sample log could not be loaded.');
      load('sample-foi-log.csv', await res.text());
      setName('Kestrel Bay Borough Council');
    } catch (e) {
      setMsg({ kind: 'error', text: errorText(e) });
    }
  };
  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await call('saveNeighbour', { name, answers: parsed.answers });
      setCouncils(r.councils);
      setMsg({ kind: 'ok', text: `Added ${plural(r.saved.count, 'answer')} from ${r.saved.name}.` });
      setFile(null);
      setName('');
    } catch (e) {
      setMsg({ kind: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (c) => {
    setMsg(null);
    try {
      setCouncils((await call('removeNeighbour', { id: c.id })).councils);
    } catch (e) {
      setMsg({ kind: 'error', text: errorText(e) });
    }
  };
  const head = file?.rows[0] ?? [];
  const full = councils && councils.length >= MAX_COUNCILS;

  return (
    <section className="card stack settings-group" aria-labelledby="nb-title">
      <h2 id="nb-title" className="settings-title">Other councils' answers</h2>
      <p className="small muted">
        Add a neighbouring council's published disclosure log. On each request you'll see how they answered the same question. Only titles, dates, outcomes and links are kept.
      </p>
      {msg && <div className={`banner banner-${msg.kind === 'ok' ? 'ok' : 'error'} small`} role="status">{msg.text}</div>}
      {councils?.length > 0 && (
        <ul className="nb-list">
          {councils.map((c) => (
            <li key={c.id} className="nb-row">
              <span className="stack-xs">
                <span className="strong">{c.name}</span>
                <span className="small muted">{plural(c.count, 'answer')}, newest {formatDate(c.newest, { year: true })}{c.demo ? ' · fictional, added with the demo' : ''}</span>
              </span>
              <button type="button" className="btn btn-subtle btn-sm" onClick={() => remove(c)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {!file && !full && (
        <div>
          <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" onChange={pick} hidden />
          <div className="row">
            <button type="button" className="btn" onClick={() => input.current?.click()}>Add a council's log (CSV)</button>
            {councils?.some((c) => c.demo) && !councils.some((c) => c.id === 'kestrel-bay-borough-council') && <button type="button" className="btn btn-subtle" onClick={useSample}>Try a sample log</button>}
          </div>
        </div>
      )}
      {full && !file && <p className="small muted">{MAX_COUNCILS} councils is the most. Remove one to add another.</p>}
      {file && (
        <div className="stack">
          <label className="field">
            <span>Council</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ashmere Borough Council" maxLength={80} />
          </label>
          <div className="import-map">
            {FIELDS.map((f) => (
              <label key={f.k} className="field">
                <span>{f.label}{f.need ? '' : ' (optional)'}</span>
                <select className="input" value={(f.k === 'answered' ? cols.answered ?? cols.received : cols[f.k]) ?? ''} onChange={(e) => setCols({ ...cols, [f.k]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">{f.need ? 'Choose a column' : 'Not in this file'}</option>
                  {head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <p className="small muted" role="status">
            {parsed?.error ?? `${file.name}: ${plural(parsed.answers.length, 'answer')} to add${parsed.unanswered ? `, ${plural(parsed.unanswered, 'row')} without an outcome left out` : ''}.`}
          </p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !name.trim() || !parsed?.answers?.length}>{busy ? 'Adding…' : 'Add these answers'}</button>
            <button type="button" className="btn btn-subtle" onClick={() => setFile(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}

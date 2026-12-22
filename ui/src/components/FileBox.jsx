import React, { useRef, useState } from 'react';
import { ACCEPT, MAX_FILES } from '@engine/filecheck.js';
import { cleanCopies, readFile } from '../files.js';
import { plural } from '../format.js';

const LEVEL = { stop: ['lz-danger', 'Hidden'], look: ['lz-warn', 'Look'], note: ['', 'Note'] };
// The demo's spreadsheet with something hidden in it (scripts/make-sample-register.mjs), offered when the letter names it
const SAMPLE = 'Consultancy contracts 2025 register.xlsx';

/** Can the letter go with these files? Hidden data stops it; anything to look at needs the officer's tick. */
export const filesReady = (items) => items.every((x) => !x.report.blocked && (x.looked || !x.report.findings.some((f) => f.level === 'look')));

/**
 * Files to send with the letter. Each is checked for hidden data in the browser before it is uploaded anywhere; one
 * with something hidden can't be sent, and a workbook can go as a CSV of its visible cells instead.
 */
export default function FileBox({ items, setItems, allow, documents, disabled }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState(null);

  const add = async (files) => {
    if (!files.length) return;
    setError(null);
    if (items.length + files.length > MAX_FILES) return setError(`Send at most ${MAX_FILES} files.`);
    setBusy(true);
    try {
      const read = await Promise.all(files.map((f) => readFile(f, f.name, allow)));
      setItems((s) => [...s.filter((x) => !read.some((r) => r.name === x.name)), ...read]);
    } catch {
      setError('That file couldn’t be opened. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const pick = (e) => {
    add([...e.target.files]);
    e.target.value = '';
  };
  const sample = async () => {
    try {
      const res = await fetch('./sample-register.xlsx');
      if (!res.ok) throw new Error();
      await add([new File([await res.blob()], SAMPLE)]);
    } catch {
      setError('The demo file couldn’t be loaded.');
    }
  };
  const drop = (e) => {
    e.preventDefault();
    setOver(false);
    if (!disabled && !busy) add([...e.dataTransfer.files]);
  };
  const swap = async (x) => {
    setBusy(true);
    setError(null);
    try {
      const copies = await cleanCopies(x, allow);
      if (items.length - 1 + copies.length > MAX_FILES) setError(`That makes ${copies.length} files, one for each sheet. Send at most ${MAX_FILES}.`);
      else setItems((s) => s.flatMap((y) => (y.id === x.id ? copies : [y])));
    } catch {
      setError('The CSV couldn’t be made. Fix the workbook in Excel instead.');
    } finally {
      setBusy(false);
    }
  };

  const wants = documents?.some((d) => d.title === SAMPLE) && !items.length;
  return (
    <div className="stack file-box" role="group" aria-label="Files to send with the letter">
      <div
        className={`file-drop${over ? ' file-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <div className="stack-xs grow">
          <span className="small strong">Files to send with the letter</span>
          <span className="small muted">Drop them here. Each is opened and checked for hidden data before it’s uploaded.</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => input.current?.click()} disabled={disabled || busy}>{busy ? 'Checking…' : 'Add a file'}</button>
        {wants && <button type="button" className="btn btn-sm btn-subtle" onClick={sample} disabled={disabled || busy}>Use the demo’s file</button>}
        <input ref={input} type="file" multiple accept={ACCEPT} onChange={pick} hidden />
      </div>
      {error && <div className="small" role="alert" style={{ color: 'var(--danger)' }}>{error}</div>}
      <div className="stack" aria-live="polite">
        {items.map((x) => {
          const { findings, blocked, clean, fix, read } = x.report;
          const look = findings.some((f) => f.level === 'look');
          return (
            <div key={x.id} className={`card stack file-card${blocked ? ' file-stop' : ''}`}>
              <div className="row-between">
                <span className="strong file-name">{x.name}</span>
                <button type="button" className="btn btn-subtle btn-sm" onClick={() => setItems((s) => s.filter((y) => y.id !== x.id))} disabled={disabled} aria-label={`Remove ${x.name}`}>Remove</button>
              </div>
              {blocked ? (
                <span className="strong file-verdict">{findings[0].id === 'unread' ? 'Not checked, so it won’t be sent' : 'Don’t send this file: something is hidden in it'}</span>
              ) : (
                <span className="small row" style={{ gap: 6 }}>
                  <span className="lozenge lz-ok">Checked</span>
                  Nothing hidden found in {read}.{x.from ? ` The visible cells of ${x.from}, and nothing else.` : ''}
                </span>
              )}
              {findings.length > 0 && (
                <ul className="file-findings">
                  {findings.map((f, i) => (
                    <li key={i}>
                      <span className={`lozenge ${LEVEL[f.level][0]}`}>{f.id === 'unread' ? 'Stop' : LEVEL[f.level][1]}</span>
                      <div className="stack-xs">
                        <span className="small strong">{f.title}</span>
                        <span className="small muted">{f.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {blocked && findings[0].id !== 'unread' && (
                <div className="row">
                  {clean.length > 0 && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => swap(x)} disabled={disabled || busy}>
                      Send only the visible cells, as {clean.length > 1 ? plural(clean.length, 'CSV file') : 'CSV'}
                    </button>
                  )}
                  <span className="small muted">{clean.length ? 'Or fix the workbook in Excel and add it again.' : fix}</span>
                </div>
              )}
              {!blocked && look && (
                <label className="check small">
                  <input type="checkbox" checked={!!x.looked} disabled={disabled} onChange={(e) => { const on = e.target.checked; setItems((s) => s.map((y) => (y.id === x.id ? { ...y, looked: on } : y))); }} /> I’ve looked at this, and the file can go
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

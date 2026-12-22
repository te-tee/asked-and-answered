import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';
import { OUTCOME, OUTCOME_TONE, lz } from './kinds.js';
import { plural } from '../format.js';
import { Spark, byLine } from './AiCheck.jsx';
import PrivacyFindings, { combine } from './Privacy.jsx';
import FileBox, { filesReady } from './FileBox.jsx';
import { uploadFiles } from '../files.js';
import { describe, redact } from '@engine/privacy.js';

import { GAP } from '@engine/parts.js';

/**
 * Draft a response from an earlier answer, edit it, and send it (or keep it as an internal note).
 * On the first request of a round-robin it can then send the same letter to all the others, one by one.
 */
export default function AnswerDraft({ issueKey, sourceKey, requester, roundRobin, onDone, onCancel }) {
  const [state, setState] = useState(null);
  const [body, setBody] = useState('');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState(null);
  const [step, setStep] = useState('edit'); // edit | confirm | sending | group | done
  const [resolve, setResolve] = useState(true);
  const [toGroup, setToGroup] = useState(!!roundRobin?.isLead);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const letter = useRef(null);
  const [ai, setAi] = useState(null); // { available, model }
  const [polish, setPolish] = useState(null); // { busy } | { done, before, model } | { failed }
  const [pv, setPv] = useState(null); // privacy check: { findings: { letter, summary }, ai } then { removed, before }
  const [keep, setKeep] = useState(() => new Set());
  const [files, setFiles] = useState([]); // checked in this browser, uploaded only on Send

  // Before anything goes to the requester: personal details about anyone else in the letter or the summary.
  const checkPrivacy = async () => {
    setStep('checking');
    setError(null);
    try {
      const r = await call('privacyCheck', { issueKey, texts: { letter: body, summary } });
      const all = combine(r.findings);
      const n = all.length;
      setKeep(new Set());
      setPv({ ...r, all, count: n });
      setStep(n ? 'privacy' : 'confirm');
    } catch (e) {
      setPv({ failed: errorText(e) });
      setStep('confirm');
    }
  };
  const removeChosen = () => {
    const pick = (id) => (pv.findings[id] ?? []).filter((f) => !keep.has(f.text));
    const fromLetter = pick('letter');
    const fromSummary = pick('summary');
    const removed = pv.all.filter((f) => !keep.has(f.text)).length;
    setPv({ ...pv, removed, kept: pv.count - removed, before: { body, summary } });
    setBody(redact(body, fromLetter));
    setSummary(redact(summary, fromSummary));
    setStep('confirm');
  };

  useEffect(() => {
    call('aiStatus').then(setAi, () => setAi(null));
  }, []);
  const rewrite = async () => {
    const before = body;
    setPolish({ busy: true });
    try {
      const r = await call('aiPolish', { issueKey, letter: before });
      if (r.ok) {
        setBody(r.letter);
        setPolish({ done: true, before, model: r.model });
      } else setPolish({ failed: r.reason });
    } catch (e) {
      setPolish({ failed: errorText(e) });
    }
  };

  useEffect(() => {
    call('draftAnswer', { issueKey, sourceKey }).then(
      (d) => {
        setState(d);
        setBody(d.draft.body);
        setSummary(d.draft.release.summary ?? '');
      },
      (e) => setError(errorText(e)),
    );
  }, [issueKey, sourceKey]);

  const gaps = body.split(GAP).length - 1;
  const hasGap = gaps > 0;
  // Select the next gap in the letter, so typing replaces it.
  const goToGap = () => {
    const el = letter.current;
    const at = body.indexOf(GAP);
    if (!el || at < 0) return;
    el.focus();
    el.setSelectionRange(at, at + GAP.length);
    const lines = body.slice(0, at).split('\n').length;
    el.scrollTop = Math.max(0, (lines - 3) * 22);
  };
  const send = async (mode) => {
    setStep('sending');
    setError(null);
    try {
      // files first: if one doesn't upload, nothing has been sent
      const sent = mode === 'reply' ? await uploadFiles(issueKey, files) : [];
      const out = await call('sendAnswer', { files: sent, issueKey, sourceKey, body, release: { ...state.draft.release, summary }, mode, resolve, group: mode === 'reply' && toGroup, privacy: pv && !pv.failed ? { found: pv.count ?? 0, removed: pv.removed ?? 0, ai: !!pv.ai } : null });
      if (mode === 'reply' && out.group?.members?.length) {
        setStep('group');
        const total = out.group.members.length;
        setProgress({ done: 0, total });
        for (let i = 0; i < total; i++) {
          const memberKey = out.group.members[i];
          await call('answerMember', { issueKey, memberKey, files: await uploadFiles(memberKey, files) });
          setProgress({ done: i + 1, total });
        }
      }
      setStep('done');
      onDone?.(mode, out);
    } catch (e) {
      setError(errorText(e));
      setStep('edit');
    }
  };

  if (error && !state) return <div className="banner banner-error">{error}</div>;
  if (!state) return <div className="card stack"><div className="skeleton" style={{ width: '40%' }} /><div className="skeleton" style={{ height: 120 }} /></div>;
  const { draft, source } = state;
  const r = draft.release;

  if (step === 'group')
    return (
      <div className="card stack" aria-live="polite">
        <span className="strong">Sending the same answer to the round-robin: {progress.done} of {progress.total}</span>
        <div className="progress"><i style={{ width: `${(100 * progress.done) / Math.max(1, progress.total)}%` }} /></div>
      </div>
    );

  return (
    <section className="card card-accent stack draft" aria-label="Draft response">
      <div className="row-between">
        <span className="strong">
          Reply to {issueKey}, drafted from <IssueLink issueKey={source.key} />
          {draft.kind === 'already-published' && ' · points to the published answer'}
          {draft.kind === 'same-position' && ' · same position as before'}
        </span>
        <button type="button" className="btn btn-subtle btn-sm" onClick={onCancel}>Close</button>
      </div>
      {error && <div className="banner banner-error small">{error}</div>}
      {draft.notes?.length > 0 && (
        <ul className="draft-notes small" aria-label="Before you send">
          {draft.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      {hasGap && (
        <div className="banner banner-warn small row-between">
          <span>
            {state.parts?.new?.length
              ? `${state.parts.line ?? 'Some parts are new'}. ${gaps > 1 ? `Fill in the ${gaps} parts` : 'Fill in the part'} in square brackets before sending${state.parts.asked?.length ? '; their teams have them as sub-tasks' : ''}.`
              : `The earlier answer doesn't cover every year asked for. ${gaps > 1 ? `Fill in the ${gaps} parts` : 'Fill in the part'} in square brackets before sending.`}
          </span>
          <button type="button" className="btn btn-sm" onClick={goToGap}>Go to the gap</button>
        </div>
      )}
      <div className="field">
        <span className="row-between">
          <label htmlFor="aa-letter" className="small strong">Letter to {requester?.name ?? 'the requester'}</label>
          {ai?.available && step === 'edit' && !polish?.done && (
            <button type="button" className="btn btn-sm btn-ai" onClick={rewrite} disabled={!!polish?.busy || body.trim().length < 20}>
              <Spark size={13} /> {polish?.busy ? 'Rewriting…' : 'Rewrite in plain English'}
            </button>
          )}
        </span>
        <textarea id="aa-letter" ref={letter} className="input letter" rows={14} value={body} onChange={(e) => setBody(e.target.value)} disabled={step !== 'edit'} />
      </div>
      {polish?.done && (
        <div className="banner banner-ai small row-between" role="status">
          <span><Spark size={13} /> Rewritten in plain English. Every figure, date, link and reference was checked against your draft. <span className="subtlest">{byLine(polish.model)}.</span></span>
          <button type="button" className="btn btn-sm" onClick={() => { setBody(polish.before); setPolish(null); }}>Undo</button>
        </div>
      )}
      {polish?.failed && <div className="small muted" role="status">{polish.failed}</div>}
      <label className="field">
        <span className="small strong">For the record (and the disclosure log, if it's published)</span>
        <textarea className="input" rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} disabled={step !== 'edit'} />
      </label>
      <FileBox items={files} setItems={setFiles} allow={[requester?.name, requester?.email].filter(Boolean)} documents={r.documents} disabled={step !== 'edit'} />
      <div className="row small">
        <span className="muted">Recorded as:</span>
        <span className={lz(OUTCOME_TONE[r.outcome])}>{OUTCOME[r.outcome]}</span>
        {r.exemptions?.map((x) => <span key={x} className="lozenge">{x}</span>)}
      </div>
      <label className="check small">
        <input type="checkbox" checked={resolve} onChange={(e) => setResolve(e.target.checked)} disabled={step !== 'edit'} /> Close the request once it's sent
      </label>
      {roundRobin?.isLead && (
        <label className="check small">
          <input type="checkbox" checked={toGroup} onChange={(e) => setToGroup(e.target.checked)} disabled={step !== 'edit'} /> Then send the same answer to the other {plural(roundRobin.size - 1, 'request')} in this round-robin
        </label>
      )}
      {step === 'privacy' && pv && (
        <div className="card pv-card stack" role="alertdialog" aria-label="Privacy check">
          <div className="stack-xs">
            <span className="strong">Privacy check: {describe(pv.all)} about someone other than {requester?.name ?? 'the requester'}</span>
            <span className="small muted">Personal details about other people shouldn't go out by accident. Ticked items are replaced with a note saying what was removed.</span>
          </div>
          <PrivacyFindings findings={pv.all} off={keep} setOff={setKeep} />
          {pv.ai && <div className="small subtlest"><Spark size={11} /> Names and details without a fixed pattern were found by the AI check. {byLine(pv.model)}.</div>}
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={removeChosen}>
              {pv.count - keep.size ? `Remove ${pv.count - keep.size} and continue` : 'Keep them all and continue'}
            </button>
            <button type="button" className="btn btn-subtle" onClick={() => setStep('edit')}>Back to the letter</button>
          </div>
        </div>
      )}
      {step === 'privacy' ? null : step === 'confirm' ? (
        <div className="banner banner-info stack">
          {pv?.removed > 0 && (
            <span className="small row" style={{ gap: 6 }}>
              <span className="lozenge lz-ok">Privacy</span> Removed {pv.removed} personal detail{pv.removed > 1 ? 's' : ''}{pv.kept ? `, kept ${pv.kept}` : ''}.
              <button type="button" className="btn btn-link btn-sm" onClick={() => { setBody(pv.before.body); setSummary(pv.before.summary); setPv(null); setStep('edit'); }}>Undo</button>
            </span>
          )}
          {pv && !pv.failed && pv.count === 0 && pv.ai && <span className="small row" style={{ gap: 6 }}><span className="lozenge lz-ok">Privacy</span> No personal details about anyone else found, checked by pattern and by AI.</span>}
          {pv && !pv.failed && pv.count === 0 && !pv.ai && <span className="small row" style={{ gap: 6 }}><span className="lozenge lz-info">Privacy</span> No emails, phone numbers or addresses found. Names weren't checked, because the AI check is off, so read the letter for them.</span>}
          {pv?.removed === 0 && pv.count > 0 && <span className="small row" style={{ gap: 6 }}><span className="lozenge lz-warn">Privacy</span> You chose to keep {pv.count} personal detail{pv.count > 1 ? 's' : ''}.</span>}
          {pv?.failed && <span className="small muted">The privacy check didn't run: {pv.failed}</span>}
          <span>
            {requester?.name ?? 'The requester'} will see this letter{files.length ? ` and ${files.map((f) => f.name).join(', ')}` : ''} on the portal and by email{toGroup && roundRobin?.isLead ? `, and so will the ${roundRobin.size - 1} other requesters` : ''}. It can't be unsent.
          </span>
          {summary.trim() && <span className="small muted">It ends with a fingerprint of what you released, so if you publish it, anyone can check the page against what was sent.</span>}
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => send('reply')}>Send now</button>
            <button type="button" className="btn btn-subtle" onClick={() => setStep('edit')}>Back to the letter</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={checkPrivacy} disabled={step !== 'edit' || hasGap || body.trim().length < 20 || !filesReady(files)}>
            {step === 'checking' ? 'Checking for personal details…' : 'Send to requester'}
          </button>
          <button type="button" className="btn" onClick={() => send('note')} disabled={step !== 'edit'}>
            Save as internal note
          </button>
          {files.length > 0 && !filesReady(files) && <span className="small muted" role="status">{files.some((f) => f.report.blocked) ? 'Take the hidden data out of the file, or remove it, before you send.' : 'Look at the file’s warnings and tick the box before you send.'}</span>}
        </div>
      )}
      <p className="cite">A draft from the earlier answer. Check it, and the law's exemptions, before sending.</p>
    </section>
  );
}

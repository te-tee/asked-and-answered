import React, { useEffect, useRef, useState } from 'react';
import { call, errorText } from '../api.js';
import IssueLink from './IssueLink.jsx';
import { OUTCOME, OUTCOME_TONE, lz } from './kinds.js';
import { plural } from '../format.js';
import { Spark, byLine } from './AiCheck.jsx';

const GAP = '[add the new information here before sending]';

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
      const out = await call('sendAnswer', { issueKey, sourceKey, body, release: { ...state.draft.release, summary }, mode, resolve, group: mode === 'reply' && toGroup });
      if (mode === 'reply' && out.group?.members?.length) {
        setStep('group');
        const total = out.group.members.length;
        setProgress({ done: 0, total });
        for (let i = 0; i < total; i++) {
          await call('answerMember', { issueKey, memberKey: out.group.members[i] });
          setProgress({ done: i + 1, total });
        }
      }
      setStep('done');
      onDone?.(mode);
    } catch (e) {
      setError(errorText(e));
      setStep('edit');
    }
  };

  if (error && !state) return <div className="banner banner-error">{error}</div>;
  if (!state) return <div className="card stack"><div className="skeleton" style={{ width: '40%' }} /><div className="skeleton" style={{ height: 120 }} /></div>;
  const { draft, source, match } = state;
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
          Draft from <IssueLink issueKey={source.key} />
          {draft.kind === 'already-published' && ' · points to the published answer'}
          {draft.kind === 'same-position' && ' · same position as before'}
        </span>
        <button type="button" className="btn btn-subtle btn-sm" onClick={onCancel}>Close</button>
      </div>
      {match?.why && <div className="small muted">{match.why}</div>}
      {error && <div className="banner banner-error small">{error}</div>}
      {hasGap && (
        <div className="banner banner-warn small row-between">
          <span>The earlier answer doesn't cover every year asked for. {gaps > 1 ? `Fill in the ${gaps} parts` : 'Fill in the part'} in square brackets before sending.</span>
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
      {step === 'confirm' ? (
        <div className="banner banner-info stack">
          <span>
            {requester?.name ?? 'The requester'} will see this letter on the portal and by email{toGroup && roundRobin?.isLead ? `, and so will the ${roundRobin.size - 1} other requesters` : ''}. It can't be unsent.
          </span>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => send('reply')}>Send now</button>
            <button type="button" className="btn btn-subtle" onClick={() => setStep('edit')}>Back to the letter</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => setStep('confirm')} disabled={step !== 'edit' || hasGap || body.trim().length < 20}>
            Send to requester
          </button>
          <button type="button" className="btn" onClick={() => send('note')} disabled={step !== 'edit'}>
            Save as internal note
          </button>
        </div>
      )}
      <p className="cite">A draft from the earlier answer. Check it, and the law's exemptions, before sending.</p>
    </section>
  );
}

import { clockPill } from '../components/Clock.jsx';
import React, { useCallback, useEffect, useState } from 'react';
import { Modal, view } from '@forge/bridge';
import { call, errorText, announceChange, onChange, refreshIssueView } from '../api.js';
import IssueLink from '../components/IssueLink.jsx';
import AnswerDraft from '../components/AnswerDraft.jsx';
import { OUTCOME, OUTCOME_TONE, lz } from '../components/kinds.js';
import { formatDate } from '../format.js';

const KIND = { same: 'Same question', partial: 'Partly the same' };

function Fact({ label, children }) {
  return (
    <div className="ctx-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * The right-hand context panel on every request: the facts an officer needs at a glance (deadline, the earlier answer
 * that covers it, its round-robin) and one button that drafts the answer in a large modal. Jira shows our status
 * lozenge in its collapsed header, so the badge is there before anyone opens it.
 */
export default function Context() {
  const [data, setData] = useState(null);
  const [asked, setAsked] = useState(null);
  const [error, setError] = useState(null);
  const [inline, setInline] = useState(null); // fallback when a modal can't open
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => {
    call('getRequest').then(setData, (e) => setError(errorText(e)));
    call('askedBefore').then(setAsked, () => setAsked({ matches: [], unavailable: true }));
  }, []);
  useEffect(load, [load]);
  useEffect(() => onChange(load), [load]);

  if (error) return <div className="ctx"><div className="banner banner-error">{error}</div></div>;
  if (!data) return <div className="ctx"><div className="skeleton" style={{ height: 18, width: '60%' }} /><div className="skeleton" style={{ height: 64 }} /></div>;

  const doc = data.issue.doc ?? {};
  const answered = !!doc.release;
  const open = data.issue.statusCategory !== 'done' && !answered;
  const best = asked?.matches?.find((m) => m.release && (m.kind === 'same' || m.kind === 'partial'));
  const rr = asked?.roundRobin;
  const draft = async (sourceKey) => {
    setNotice(null);
    try {
      const modal = new Modal({
        resource: 'ui',
        size: 'large',
        context: { draft: { issueKey: data.issue.key, sourceKey } },
        onClose: (result) => {
          if (result?.done) setNotice(result.done === 'note' ? 'Saved as an internal note.' : 'Sent and recorded.');
          load();
          if (result?.done) announceChange(data.issue.key);
          view.refresh?.().catch(() => {});
        },
      });
      await modal.open();
    } catch {
      setInline(sourceKey);
    }
  };

  return (
    <div className="ctx">
      {notice && <div className="banner banner-ok small" role="status">{notice}</div>}
      <dl className="ctx-facts">
        <Fact label="Deadline">
          <span className={clockPill(data.clock.badge.tone)}>{data.clock.badge.text}</span>
          {data.clock.dueDate && !answered && <div className="small subtlest">{formatDate(data.clock.dueDate, { weekday: true })}</div>}
        </Fact>
        {answered ? (
          <Fact label="Answered">
            <span className={lz(OUTCOME_TONE[doc.release.outcome])}>{OUTCOME[doc.release.outcome]}</span>
            <div className="small subtlest">{formatDate(doc.release.answeredAt, { year: true })}{doc.published?.url ? ', on the disclosure log' : ''}</div>
          </Fact>
        ) : (
          <Fact label="Asked before">
            {!asked ? (
              <div className="skeleton" style={{ width: '70%' }} />
            ) : best ? (
              <>
                <div className="row" style={{ gap: 6 }}>
                  <IssueLink issueKey={best.key} />
                  <span className={lz(OUTCOME_TONE[best.release.outcome])}>{OUTCOME[best.release.outcome]}</span>
                </div>
                <div className="small subtlest">{KIND[best.kind]}, answered {formatDate(best.release.answeredAt, { year: true })}{best.published?.url ? ', published' : ''}</div>
              </>
            ) : (
              <span className="small muted">{asked.unavailable ? 'Unavailable right now' : 'No, a new question'}</span>
            )}
          </Fact>
        )}
        {rr && (
          <Fact label="Round-robin">
            <span className="small">One of {rr.size} near-identical requests</span>
          </Fact>
        )}
      </dl>
      {open && best && !inline && (
        <button type="button" className="btn ctx-cta" onClick={() => draft(best.key)}>
          Draft answer from {best.key}
        </button>
      )}
      {inline && (
        <AnswerDraft issueKey={data.issue.key} sourceKey={inline} requester={doc.requester} roundRobin={rr} onCancel={() => setInline(null)} onDone={(mode) => { setInline(null); setNotice(mode === 'note' ? 'Saved as an internal note.' : 'Sent and recorded.'); load(); announceChange(data.issue.key); refreshIssueView(data.issue.key); }} />
      )}
    </div>
  );
}

/** The large modal the context panel opens: the same draft, check and send as the request panel. */
export function DraftModal({ context }) {
  const { issueKey, sourceKey } = context.extension.modal.draft;
  const [rr, setRr] = useState(undefined);
  const [requester, setRequester] = useState(null);
  useEffect(() => {
    call('askedBefore', { issueKey }).then((a) => setRr(a.roundRobin ?? null), () => setRr(null));
    call('getRequest', { issueKey }).then((d) => setRequester(d.issue.doc?.requester ?? null), () => {});
  }, [issueKey]);
  return (
    <div className="panel modal-draft">
      <div className="row-between">
        <h1 className="settings-title">Answer {issueKey}</h1>
        <IssueLink issueKey={sourceKey}>From {sourceKey}</IssueLink>
      </div>
      {rr === undefined ? (
        <div className="skeleton" style={{ height: 240 }} />
      ) : (
        <AnswerDraft issueKey={issueKey} sourceKey={sourceKey} requester={requester} roundRobin={rr} onCancel={() => view.close()} onDone={(mode) => view.close({ done: mode })} />
      )}
    </div>
  );
}

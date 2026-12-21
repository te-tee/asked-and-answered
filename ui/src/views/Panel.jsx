import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText, announceChange, onChange, refreshIssueView, takeNotice } from '../api.js';
import Clock, { clockPill } from '../components/Clock.jsx';
import ClockActions from '../components/ClockActions.jsx';
import AskedBefore from '../components/AskedBefore.jsx';
import AnswerDraft from '../components/AnswerDraft.jsx';
import RecordAnswer from '../components/RecordAnswer.jsx';
import Publish from '../components/Publish.jsx';
import IssueLink from '../components/IssueLink.jsx';
import PageLink from '../components/PageLink.jsx';
import AiCheck from '../components/AiCheck.jsx';
import SecondLook, { ReadAs } from '../components/SecondLook.jsx';
import NewParts from '../components/NewParts.jsx';
import History from '../components/History.jsx';
import ReceiptCheck from '../components/ReceiptCheck.jsx';
import { VERIFY_URL } from '@engine/disclosure.js';
import { shortHash } from '@engine/receipt.js';
import { OUTCOME, OUTCOME_TONE, lz } from '../components/kinds.js';
import { formatDate } from '../format.js';

const PUBLISHABLE = ['released', 'part-released'];

/** What was sent and recorded, once a request is answered. */
function Answered({ doc, onPublished }) {
  const r = doc.release;
  return (
    <section className="card stack" aria-label="Answer">
      <div className="row-between">
        <h2 className="section-title">What was released</h2>
        <span className={lz(OUTCOME_TONE[r.outcome])}>{OUTCOME[r.outcome]}</span>
      </div>
      {r.summary && <div className="small">{r.summary}</div>}
      {!!r.exemptions?.length && <div className="row">{r.exemptions.map((x) => <span key={x} className="lozenge">{x}</span>)}</div>}
      {doc.answeredFrom?.key && (
        <div className="small muted">
          Answered from <IssueLink issueKey={doc.answeredFrom.key} />
          {doc.answeredFrom.kind === 'round-robin' ? ' (same round-robin)' : ''}.
        </div>
      )}
      {doc.group?.members?.length ? <div className="small muted">Same answer sent to {doc.group.members.length} more requests in the round-robin.</div> : null}
      {doc.published?.url ? (
        <>
          <div className="row small">
            <span className="lozenge lz-ok">On the disclosure log</span>
            <PageLink url={doc.published.url}>{doc.published.title}</PageLink>
          </div>
          <ProofOfRelease receipt={doc.published.receipt} />
        </>
      ) : (
        PUBLISHABLE.includes(r.outcome) && doc.answeredFrom?.kind !== 'round-robin' && <Publish sourceKey={doc.key} onPublished={onPublished} compact />
      )}
    </section>
  );
}

/**
 * What the public can check, shown to the officer once the answer is published: the fingerprint the reply and the page
 * carry, and the tree it folds up from. The check that counts runs outside the council's systems, so this links to it
 * rather than declaring the page a match itself.
 */
function ProofOfRelease({ receipt }) {
  if (!receipt?.root) return null;
  return (
    <div className="stack-xs proof-panel">
      {receipt.page ? (
        <ReceiptCheck receipt={receipt.page} compact title="Proof of release: what the public can check" />
      ) : (
        <div className="small">
          <span className="strong">Proof of release:</span> fingerprint <code title={receipt.root}>{shortHash(receipt.root)}</code>
          {receipt.log ? `, release log entry ${receipt.log}` : ''}.
        </div>
      )}
      <div className="small muted">
        {receipt.page?.when === 'published' ? 'The page carries this fingerprint, logged when you published it.' : 'The reply and the page carry this fingerprint.'} Anyone
        can check the page against it, outside your systems:{' '}
        <PageLink url={VERIFY_URL}>check it independently</PageLink>.
      </div>
    </div>
  );
}

/** The one-line answer to "what do I do with this request?", with the next step on a button. */
export function verdictOf({ asked, doc, clock }) {
  if (doc?.release) {
    return { tone: 'done', title: `Answered ${formatDate(doc.release.answeredAt, { year: true })}`, text: OUTCOME[doc.release.outcome] + (doc.published?.url ? ', and on the disclosure log.' : '.') };
  }
  if (!asked) return null;
  const best = asked.matches[0];
  const swaps = best?.secondLook ?? null;
  const rr = asked.roundRobin;
  const rrText = rr ? ` It's one of ${rr.size} near-identical requests: one answer can go to all of them.` : '';
  if (best?.release && best.kind === 'same' && best.published?.url) {
    return { tone: 'ok', title: 'Already answered and published', text: `${best.key} answered the same question and it's on the disclosure log. Point the requester to it.${rrText}`, kind: best.kind, swaps, cta: { key: best.key, label: 'Draft a reply pointing to it' } };
  }
  if (best?.release && best.kind === 'same') {
    return { tone: 'ok', title: 'Answered before', text: `${best.key} answered the same question on ${formatDate(best.release.answeredAt, { year: true })}: ${OUTCOME[best.release.outcome].toLowerCase()}.${rrText}`, kind: best.kind, swaps, cta: { key: best.key, label: `Draft answer from ${best.key}` } };
  }
  if (best?.release && best.kind === 'partial') {
    return { tone: 'accent', title: 'Partly answered before', text: `${best.key} answered most of this. ${best.periodNote ?? ''}${rrText}`.trim(), kind: best.kind, swaps, cta: { key: best.key, label: `Draft answer from ${best.key}` } };
  }
  if (rr) return { tone: 'info', title: `One of ${rr.size} near-identical requests`, text: 'No earlier answer found, but one answer can go to all of them.' };
  if (best) return { tone: 'neutral', title: 'A new question', text: `No earlier answer found that covers it. The nearest is ${best.key}, ${best.label.toLowerCase()}.` };
  return { tone: 'neutral', title: 'A new question', text: `No earlier answer found in ${asked.corpusSize} requests, in its own words or the usual official ones.` };
}

const VERDICT_ICON = {
  ok: <path d="m7 12.5 3.2 3.2L17 8.8" />,
  done: <path d="m7 12.5 3.2 3.2L17 8.8" />,
  accent: <><circle cx="12" cy="12" r="6.5" /><path d="M12 5.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" /></>,
  info: <path d="M8 9h8M8 12h8M8 15h5" />,
  neutral: <path d="M12 8v5M12 16v.01" />,
};

export function Verdict({ v, clock, onDraft, drafting, ai = false, canAsk = false, issueKey = null, sent = [], askWhole = null }) {
  if (!v) return <div className="verdict"><div className="skeleton" style={{ width: 36, height: 36, borderRadius: 18 }} /><div className="stack grow"><div className="skeleton" style={{ width: '45%', height: 18 }} /><div className="skeleton" style={{ width: '80%' }} /></div></div>;
  return (
    <section className={`verdict verdict-${v.tone}`} aria-label="Summary">
      <span className="verdict-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{VERDICT_ICON[v.tone]}</svg>
      </span>
      <div className="stack grow" style={{ gap: 2 }}>
        <div className="verdict-head">
          <h2 className="verdict-title">{v.title}</h2>
          {clock && <span className={`${clockPill(clock.badge.tone)} verdict-pill`}>{clock.badge.text}</span>}
        </div>
        <p className="verdict-text">{v.text}</p>
        <ReadAs swaps={v.swaps} />
        {ai && v.cta && v.kind && <AiCheck sourceKey={v.cta.key} kind={v.kind} compact issueKey={issueKey} sent={sent} open={canAsk} overdue={clock?.state === 'overdue'} />}
        {ai && !v.cta && askWhole && <SecondLook issueKey={issueKey} onDraft={onDraft} drafting={drafting} />}
        {askWhole && !v.cta && <div className="verdict-ask"><NewParts issueKey={issueKey} parts={[askWhole]} sent={sent.filter((p) => p.whole)} whole overdue={clock?.state === 'overdue'} /></div>}
        {v.cta && onDraft && (
          <div style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-primary" onClick={() => onDraft(v.cta.key)} disabled={drafting}>{v.cta.label}</button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Panel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(null);
  const [askedError, setAskedError] = useState(null);
  const [draftFrom, setDraftFrom] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => call('getRequest').then(setData, (e) => setError(errorText(e))), []);
  const loadAsked = useCallback(() => call('askedBefore').then(setAsked, (e) => setAskedError(errorText(e))), []);
  useEffect(() => {
    load();
    loadAsked();
  }, [load, loadAsked]);
  useEffect(() => onChange(() => { load(); loadAsked(); }), [load, loadAsked]);
  const key = data?.issue?.key;
  useEffect(() => {
    if (!key) return;
    const kept = takeNotice(key);
    if (kept) setNotice(kept);
  }, [key]);

  const record = async (event) => {
    setBusy(true);
    setError(null);
    try {
      const next = await call('recordEvent', { event });
      setData(next);
      announceChange(next.issue.key);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const judge = async (sourceKey, same) => {
    try {
      setAsked(await call('judgeMatch', { sourceKey, same }));
      if (data) announceChange(data.issue.key);
    } catch (e) {
      setError(errorText(e));
    }
  };
  // reload: the change shows in Jira's own issue view too (a reply in the comments, a resolved status)
  const refresh = (msg, { reload = false } = {}) => {
    setDraftFrom(null);
    if (msg) setNotice(msg);
    load();
    loadAsked();
    if (data) announceChange(data.issue.key);
    if (reload && data) refreshIssueView(data.issue.key, msg);
  };

  if (error && !data) return <div className="panel"><div className="banner banner-error">{error}</div></div>;
  if (!data) return <div className="panel"><Verdict v={null} /><div className="skeleton" style={{ height: 120 }} /></div>;
  if (data.issue.subtask) {
    // a part sent to a team: the team answers here, and the records team puts it in the letter
    return (
      <div className="panel">
        <section className="verdict verdict-info" aria-label="Summary">
          <span className="verdict-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{VERDICT_ICON.info}</svg>
          </span>
          <div className="stack grow" style={{ gap: 2 }}>
            <h2 className="verdict-title">Part of {data.issue.parentKey ? <IssueLink issueKey={data.issue.parentKey} /> : 'a request'}</h2>
            <p className="verdict-text">Add the information in a comment here. The records team puts it in the letter and sends it before the legal deadline.</p>
          </div>
        </section>
      </div>
    );
  }
  const doc = { ...data.issue.doc, key: data.issue.key };
  const answered = !!doc.release;
  const open = data.issue.statusCategory !== 'done' && !answered;
  const v = verdictOf({ asked, doc, clock: data.clock });
  // a round-robin is answered (and its teams asked) once, at its lead
  const canAsk = open && !(asked?.roundRobin && !asked.roundRobin.isLead);
  return (
    <div className="panel">
      {error && <div className="banner banner-error">{error}</div>}
      {notice && <div className="banner banner-ok" role="status">{notice}</div>}
      <Verdict v={askedError && !answered ? { tone: 'neutral', title: 'Earlier answers are unavailable', text: askedError } : v} clock={data.clock} onDraft={open && !draftFrom ? setDraftFrom : null} drafting={!!draftFrom} ai={open} canAsk={canAsk} issueKey={data.issue.key} sent={doc.parts ?? []} askWhole={canAsk && asked && !askedError ? data.issue.summary : null} />
      {draftFrom && (
        <AnswerDraft
          key={draftFrom}
          issueKey={data.issue.key}
          sourceKey={draftFrom}
          requester={doc.requester}
          roundRobin={asked?.roundRobin}
          onCancel={() => setDraftFrom(null)}
          onDone={(mode, out) => refresh(mode === 'note' ? 'Saved as an internal note.' : out?.leftOpen?.length ? `Sent and recorded. Left open while ${out.leftOpen.length === 1 ? 'a part is' : `${out.leftOpen.length} parts are`} still with the teams.` : 'Sent and recorded.', { reload: true })}
        />
      )}
      <div className="panel-grid">
        <div className="stack-lg panel-main">
          {answered && <Answered doc={doc} onPublished={() => refresh('Published to the disclosure log.')} />}
          {asked ? (
            <AskedBefore data={asked} lead={v?.cta?.key} onDraft={open ? setDraftFrom : null} drafting={!!draftFrom} onPublished={() => refresh('Published to the disclosure log.')} onJudge={judge} />
          ) : (
            !askedError && <div className="stack"><div className="skeleton" style={{ width: '30%' }} /><div className="skeleton" style={{ height: 96 }} /></div>
          )}
        </div>
        <aside className="panel-side" aria-label="Legal deadline">
          <h2 className="section-title">Legal deadline</h2>
          <Clock clock={data.clock} pill={false}>{open && <ClockActions clock={data.clock} onRecord={record} busy={busy} />}</Clock>
          {open && (
            <details className="small">
              <summary>Refusing, or answered another way? Record it</summary>
              <RecordAnswer law={doc.law} matches={asked?.matches ?? []} onUseEarlier={draftFrom ? null : setDraftFrom} onDone={() => refresh('Answer recorded.', { reload: true })} />
            </details>
          )}
          <History doc={doc} />
        </aside>
      </div>
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText } from '../api.js';
import Clock from '../components/Clock.jsx';
import ClockActions from '../components/ClockActions.jsx';
import AskedBefore from '../components/AskedBefore.jsx';
import AnswerDraft from '../components/AnswerDraft.jsx';
import RecordAnswer from '../components/RecordAnswer.jsx';
import Publish from '../components/Publish.jsx';
import IssueLink from '../components/IssueLink.jsx';
import PageLink from '../components/PageLink.jsx';
import { OUTCOME, OUTCOME_TONE, lz } from '../components/kinds.js';
import { formatDate } from '../format.js';

const PUBLISHABLE = ['released', 'part-released'];

/** What was sent and recorded, once a request is answered. */
function Answered({ doc, onPublished }) {
  const r = doc.release;
  return (
    <section className="card stack" aria-label="Answer">
      <div className="row-between">
        <h2 className="section-title">Answered {formatDate(r.answeredAt, { year: true })}</h2>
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
        <div className="row small">
          <span className="lozenge lz-ok">On the disclosure log</span>
          <PageLink url={doc.published.url}>{doc.published.title}</PageLink>
        </div>
      ) : (
        PUBLISHABLE.includes(r.outcome) && doc.answeredFrom?.kind !== 'round-robin' && <Publish sourceKey={doc.key} onPublished={onPublished} compact />
      )}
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

  const record = async (event) => {
    setBusy(true);
    setError(null);
    try {
      setData(await call('recordEvent', { event }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const refresh = (msg) => {
    setDraftFrom(null);
    if (msg) setNotice(msg);
    load();
    loadAsked();
  };

  if (error && !data) return <div className="panel"><div className="banner banner-error">{error}</div></div>;
  if (!data) return <div className="panel"><div className="skeleton" style={{ width: '60%', height: 22 }} /><div className="skeleton" /></div>;
  const doc = { ...data.issue.doc, key: data.issue.key };
  const answered = !!doc.release;
  const open = data.issue.statusCategory !== 'done' && !answered;
  return (
    <div className="panel">
      {error && <div className="banner banner-error">{error}</div>}
      {notice && <div className="banner banner-ok" role="status">{notice}</div>}
      <Clock clock={data.clock}>{open && <ClockActions clock={data.clock} onRecord={record} busy={busy} />}</Clock>
      {answered && <Answered doc={doc} onPublished={() => refresh('Published to the disclosure log.')} />}
      {draftFrom && (
        <AnswerDraft
          key={draftFrom}
          issueKey={data.issue.key}
          sourceKey={draftFrom}
          requester={doc.requester}
          roundRobin={asked?.roundRobin}
          onCancel={() => setDraftFrom(null)}
          onDone={(mode) => refresh(mode === 'note' ? 'Saved as an internal note.' : 'Sent and recorded.')}
        />
      )}
      {askedError && <div className="banner banner-error">{askedError}</div>}
      {asked ? (
        <AskedBefore data={asked} onDraft={open ? setDraftFrom : null} drafting={!!draftFrom} onPublished={() => refresh('Published to the disclosure log.')} />
      ) : (
        !askedError && <div className="stack"><div className="skeleton" style={{ width: '30%' }} /><div className="skeleton" style={{ height: 60 }} /></div>
      )}
      {open && (
        <details className="small">
          <summary>Answered another way? Record it</summary>
          <RecordAnswer law={doc.law} onDone={() => refresh('Answer recorded.')} />
        </details>
      )}
    </div>
  );
}

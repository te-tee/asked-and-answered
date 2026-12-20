import React, { useState } from 'react';
import { call, errorText } from '../api.js';
import Marks from './Marks.jsx';
import IssueLink from './IssueLink.jsx';
import { KIND_TONE, OUTCOME, OUTCOME_TONE, lz } from './kinds.js';
import { formatDate, plural } from '../format.js';
import Publish from './Publish.jsx';
import PageLink from './PageLink.jsx';

/** The officer's word on a suggestion. "Not the same" removes it for this request for good (and its label from Jira's queue). */
function Judge({ m, onJudged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const say = async (says) => {
    setBusy(true);
    setError(null);
    try {
      await call('judgeMatch', { matchKey: m.key, says });
      onJudged?.(says === 'not' ? `${m.key} won't be suggested for this request again.` : `Marked ${m.key} as the same question.`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  if (m.confirmed) return <span className="lozenge lz-ok">Confirmed by an officer</span>;
  return (
    <span className="row judge">
      <button type="button" className="btn btn-sm btn-subtle" disabled={busy} onClick={() => say('same')}>Same question</button>
      <button type="button" className="btn btn-sm btn-subtle" disabled={busy} onClick={() => say('not')}>Not the same</button>
      {error && <span className="small error">{error}</span>}
    </span>
  );
}

const strength = (s) => (s >= 0.75 ? 'Strong match' : s >= 0.5 ? 'Good match' : 'Some words in common');

function Match({ m, first, onDraft, drafting, lead, onJudged }) {
  const r = m.release;
  // Related matches stay on one line: worth a glance, not a read.
  if (m.kind === 'related') {
    return (
      <li className="card card-sunken match match-compact">
        <div className="row-between">
          <span className={lz(KIND_TONE[m.kind])}>{m.label}</span>
          {r && <span className="small subtlest">{OUTCOME[r.outcome]}</span>}
        </div>
        <div>
          <IssueLink issueKey={m.key} /> <Marks segs={m.titleMarks} text={m.title} />
        </div>
      </li>
    );
  }
  const more = !!(r?.exemptions?.length || r?.documents?.length || m.answeredWith?.length || m.why);
  return (
    <li className={`card match${first && m.kind === 'same' ? ' card-best' : ''}`}>
      <div className="row-between">
        <span className={lz(KIND_TONE[m.kind])}>{m.label}</span>
        <span className="small subtlest">{strength(m.score)}</span>
      </div>
      <div className="match-title">
        <IssueLink issueKey={m.key} /> <Marks segs={m.titleMarks} text={m.title} />
      </div>
      <div className="small muted">
        {r?.answeredAt ? `${OUTCOME[r.outcome] ?? 'Answered'}, ${formatDate(r.answeredAt, { year: true })}` : `Received ${formatDate(m.received, { year: true })}`}
        {m.requester?.org ? ` · ${m.requester.org}` : ''}
      </div>
      {m.periodNote && !lead && <div className="small strong">{m.periodNote}</div>}
      {r?.summary && <div className={`small match-answer${more ? " match-summary" : ""}`} title={more ? r.summary : undefined}>{r.summary}</div>}
      {m.published?.url && (
        <div className="small">
          On the disclosure log: <PageLink url={m.published.url}>{m.published.title ?? 'published answer'}</PageLink>
        </div>
      )}
      {(onDraft || m.confirmed) && r && (m.kind === 'same' || m.kind === 'partial') && (
        <div className="row">
          {onDraft && !lead && (
            <button type="button" className="btn btn-sm" onClick={() => onDraft(m.key)} disabled={drafting}>
              {m.published?.url ? 'Draft a reply pointing to it' : 'Draft answer from this'}
            </button>
          )}
          <Judge m={m} onJudged={onJudged} />
        </div>
      )}
      {more && (
        <details className="small">
          <summary>Why it matched{r?.documents?.length ? ', and what was sent' : ''}</summary>
          <div className="stack-xs" style={{ marginTop: 6 }}>
            {m.why && <p className="muted">{m.why}</p>}
            {m.period === 'partial' && <p className="muted">You may only need to answer the new years and point to the earlier answer for the rest.</p>}
            {m.period === 'other' && <p className="muted">Same subject for a different period: the earlier answer shows how it was handled, not this period's figures.</p>}
            {!!m.wordsInRequest?.length && <div className="row">{m.wordsInRequest.map((w) => <mark key={w}>{w}</mark>)}</div>}
            {!!r?.exemptions?.length && <div className="row">{r.exemptions.map((x) => <span key={x} className="lozenge">{x}</span>)}</div>}
            {!!r?.documents?.length && (
              <ul className="docs">
                {r.documents.map((d) => <li key={d.title}>{d.url ? <a href={d.url} target="_blank" rel="noreferrer">{d.title}</a> : d.title}</li>)}
              </ul>
            )}
            {!!m.answeredWith?.length && (
              <div className="muted">
                Also sent to{' '}
                {m.answeredWith.map((k, i) => <React.Fragment key={k}>{i ? ', ' : ''}<IssueLink issueKey={k} /></React.Fragment>)}
              </div>
            )}
          </div>
        </details>
      )}
    </li>
  );
}

/** How other councils answered the same question: guidance on what others released or refused, never a draft. */
function Elsewhere({ items }) {
  return (
    <section className="stack-xs" aria-labelledby="else-title">
      <h3 id="else-title" className="section-title">How other councils answered</h3>
      <ul className="elsewhere">
        {items.map((e) => (
          <li key={e.council} className="elsewhere-row">
            <span className={`elsewhere-dot dot-${OUTCOME_TONE[e.outcome] ?? 'neutral'}`} aria-hidden="true" />
            <span className="elsewhere-main">
              <span>
                <span className="strong">{e.council}</span>
                <span className="muted"> · {OUTCOME[e.outcome]}, {formatDate(e.answeredAt, { year: true })}</span>
              </span>
              {e.said && e.said !== OUTCOME[e.outcome] && <span className="small muted">{e.said}</span>}
              <span className="small muted">
                <Marks segs={e.titleMarks} text={e.title} />
                {e.url && <> · <PageLink url={e.url}>Their answer</PageLink></>}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Asked before" on one request: earlier answers, the round-robin it's part of, and how often it's been asked. */
export default function AskedBefore({ data, lead, onDraft, drafting, onPublished, onJudged }) {
  if (!data) return null;
  const { matches, roundRobin, asked, publish } = data;
  const main = matches.filter((m) => m.kind !== 'related');
  const related = matches.filter((m) => m.kind === 'related');
  return (
    <section className="stack" aria-labelledby="ab-title">
      <div className="row-between">
        <h2 id="ab-title" className="section-title">Earlier answers</h2>
        {asked.count > 1 && <span className="small muted">This subject: asked {plural(asked.count, 'time')}</span>}
      </div>

      {roundRobin && (
        <div className="small muted">
          <span className="lozenge lz-info">Round-robin of {roundRobin.size}</span>{' '}
          Arrived {formatDate(roundRobin.firstReceived)} to {formatDate(roundRobin.lastReceived)}.
          {roundRobin.isLead ? ' This is the first.' : <> The first is <IssueLink issueKey={roundRobin.lead} />.</>}
        </div>
      )}

      {publish && (
        <div className="banner banner-warn">
          <div className="stack">
            <span>
              <span className="strong">Asked {plural(publish.count, 'time')} and nothing published.</span> Publishing the answer from <IssueLink issueKey={publish.source} /> would point the next requester to it before they file.
            </span>
            <Publish sourceKey={publish.source} label={`Publish ${publish.source} to the disclosure log`} compact onPublished={onPublished} />
          </div>
        </div>
      )}

      {main.length ? (
        <ul className="matches">{main.map((m, i) => <Match key={m.key} m={m} first={i === 0} lead={m.key === lead} onDraft={onDraft} drafting={drafting} onJudged={onJudged} />)}</ul>
      ) : (
        <div className="empty small">
          <span className="strong">Nothing answered before covers this.</span>
          <span className="muted">Checked {plural(data.corpusSize, 'request')} in this project{related.length ? `; ${plural(related.length, 'related one')} below` : ''}.</span>
        </div>
      )}
      {!!related.length && (
        <details className="small" open={!main.length}>
          <summary>{plural(related.length, 'related request')}</summary>
          <ul className="matches">{related.map((m) => <Match key={m.key} m={m} onDraft={onDraft} drafting={drafting} />)}</ul>
        </details>
      )}
      {!!data.elsewhere?.length && <Elsewhere items={data.elsewhere} />}
      <p className="cite">Matches are suggestions from shared words and years. Check the earlier answer before relying on it.</p>
    </section>
  );
}

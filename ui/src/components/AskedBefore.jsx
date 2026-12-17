import React from 'react';
import Marks from './Marks.jsx';
import IssueLink from './IssueLink.jsx';
import { KIND_TONE, OUTCOME, OUTCOME_TONE, lz } from './kinds.js';
import { formatDate, plural } from '../format.js';
import Publish from './Publish.jsx';
import PageLink from './PageLink.jsx';
import AiCheck from './AiCheck.jsx';

const strength = (s) => (s >= 0.75 ? 'Strong match' : s >= 0.5 ? 'Good match' : 'Some words in common');

function Match({ m, first, onDraft, drafting, ai }) {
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
        Received {formatDate(m.received)}
        {r?.answeredAt ? `, answered ${formatDate(r.answeredAt)}` : ''}
        {m.requester?.org ? ` · ${m.requester.org}` : ''}
      </div>
      {m.periodNote && <div className="small strong">{m.periodNote}</div>}
      {ai && r && (m.kind === 'same' || m.kind === 'partial') && <AiCheck sourceKey={m.key} kind={m.kind} />}
      {!!m.answeredWith?.length && (
        <div className="small muted">
          Sent to {m.answeredWith.length} more request{m.answeredWith.length > 1 ? 's' : ''} in the same round-robin:{' '}
          {m.answeredWith.map((k, i) => <React.Fragment key={k}>{i ? ', ' : ''}<IssueLink issueKey={k} /></React.Fragment>)}
        </div>
      )}
      {r && (
        <div className="stack small">
          <div className="row">
            <span className={lz(OUTCOME_TONE[r.outcome])}>{OUTCOME[r.outcome]}</span>
            {r.exemptions?.map((x) => <span key={x} className="lozenge">{x}</span>)}
          </div>
          {r.summary && <div>{r.summary}</div>}
          {!!r.documents?.length && (
            <ul className="docs">
              {r.documents.map((d) => <li key={d.title}>{d.url ? <a href={d.url} target="_blank" rel="noreferrer">{d.title}</a> : d.title}</li>)}
            </ul>
          )}
        </div>
      )}
      {m.published?.url && (
        <div className="small">
          On the disclosure log: <PageLink url={m.published.url}>{m.published.title ?? 'published answer'}</PageLink>
        </div>
      )}
      {onDraft && r && (m.kind === 'same' || m.kind === 'partial') && (
        <div>
          <button type="button" className="btn btn-sm" onClick={() => onDraft(m.key)} disabled={drafting}>
            {m.published?.url ? 'Draft a reply pointing to it' : 'Draft answer from this'}
          </button>
        </div>
      )}
      <details className="small">
        <summary>Why this matched</summary>
        <p className="muted">{m.why}</p>
        {m.period === 'partial' && <p className="muted">You may only need to answer the new years and point to the earlier answer for the rest.</p>}
        {m.period === 'other' && <p className="muted">Same subject for a different period: the earlier answer shows how it was handled, not this period's figures.</p>}
        <div className="row">{m.wordsInRequest.map((w) => <mark key={w}>{w}</mark>)}</div>
      </details>
    </li>
  );
}

/** "Asked before" on one request: earlier answers, the round-robin it's part of, and how often it's been asked. */
export default function AskedBefore({ data, onDraft, drafting, onPublished }) {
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
        <div className="banner banner-info">
          <div className="stack">
            <span className="strong">Round-robin: {roundRobin.size} near-identical requests arrived between {formatDate(roundRobin.firstReceived)} and {formatDate(roundRobin.lastReceived)}.</span>
            <span>
              {roundRobin.isLead ? 'This is the first of them. ' : <>The first is <IssueLink issueKey={roundRobin.lead} />. </>}
              One answer can go to all {roundRobin.size} requesters.
            </span>
          </div>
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
        <ul className="matches">{main.map((m, i) => <Match key={m.key} m={m} first={i === 0} ai={i < 2} onDraft={onDraft} drafting={drafting} />)}</ul>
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
      <p className="cite">Matches are suggestions from shared words and years. Check the earlier answer before relying on it.</p>
    </section>
  );
}

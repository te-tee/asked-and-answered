import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import { newPartsOf, partsLine } from '@engine/parts.js';
import NewParts from './NewParts.jsx';

export const SIMULATED = 'sandbox-simulated';

export function Spark({ size = 14 }) {
  return (
    <svg className="ai-spark" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.2l1.55 4.1a2 2 0 0 0 1.15 1.15L14.8 8l-4.1 1.55a2 2 0 0 0-1.15 1.15L8 14.8l-1.55-4.1a2 2 0 0 0-1.15-1.15L1.2 8l4.1-1.55A2 2 0 0 0 6.45 5.3z" />
    </svg>
  );
}

export const byLine = (model) => (model === SIMULATED ? 'Simulated in the sandbox: on your site this is Claude through Forge LLMs' : 'Claude, running on Atlassian through Forge LLMs');

const VERDICT = {
  same: 'Answers everything asked',
  partial: 'Answers part of it',
  different: 'A different question',
};

/**
 * The AI's second opinion on one match: what the new request asks for, ticked where the earlier answer covers it.
 * Shows nothing when Forge LLMs isn't available, so the panel looks the same without it.
 */
export default function AiCheck({ sourceKey, kind, compact = false, issueKey = null, sent = [], open = false, overdue = false }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    call('aiCheck', { sourceKey }).then(
      (r) => live && setState(r.available ? r : { off: true }),
      () => live && setState({ off: true }),
    );
    return () => {
      live = false;
    };
  }, [sourceKey]);

  if (state.off) return null;
  if (state.loading)
    return (
      <div className="ai-check ai-loading" aria-live="polite">
        <div className="ai-head"><Spark /><span className="ai-label">AI check</span><span className="small subtlest">reading both requests…</span></div>
        <div className="skeleton" style={{ width: '70%' }} />
      </div>
    );
  const disagrees = kind === 'same' && state.verdict === 'different';
  const covered = state.asks.filter((a) => a.covered).length;
  const line = partsLine({ available: true, ...state });
  const fresh = newPartsOf({ available: true, ...state });
  if (compact) {
    // in the summary at the top: the verdict and a tick for each thing asked; the reasoning only when it isn't a yes
    return (
      <div className={`ai-check ai-compact ai-${state.verdict}${disagrees ? ' ai-disagree' : ''}`} aria-live="polite">
        <div className="ai-head" title={byLine(state.model)}>
          <Spark />
          <span className="ai-label">AI check</span>
          <span className="ai-verdict">{disagrees ? 'Disagrees: a different question' : VERDICT[state.verdict]}</span>
          {line && !disagrees && <span className="small subtlest ai-parts-line">{line}</span>}
        </div>
        {state.asks.length > 0 && (
          <ul className="ai-chips" aria-label="What this request asks for">
            {state.asks.map((a) => (
              <li key={a.text} className={a.covered ? 'ai-yes' : 'ai-no'}>
                <span className="ai-tick" aria-hidden="true">{a.covered ? '✓' : '–'}</span>
                <span>{a.text}</span>
                <span className="sr-only">{a.covered ? ', covered by the earlier answer' : ', not covered'}</span>
              </li>
            ))}
          </ul>
        )}
        {state.verdict !== 'same' && <p className="ai-reason small">{state.reason}</p>}
        {!disagrees && fresh.length > 0 && <NewParts issueKey={issueKey} sourceKey={sourceKey} parts={fresh} sent={sent} open={open} overdue={overdue} />}
        <div className="ai-foot">{byLine(state.model)}</div>
      </div>
    );
  }
  return (
    <div className={`ai-check ai-${state.verdict}${disagrees ? ' ai-disagree' : ''}`} aria-live="polite">
      <div className="ai-head">
        <Spark />
        <span className="ai-label">AI check</span>
        <span className="ai-verdict">{disagrees ? 'Disagrees: a different question' : VERDICT[state.verdict]}</span>
        {state.asks.length > 1 && <span className="small subtlest">{covered} of {state.asks.length} covered</span>}
      </div>
      <p className="ai-reason">{state.reason}</p>
      {state.asks.length > 0 && (
        <ul className="ai-asks" aria-label="What this request asks for">
          {state.asks.map((a) => (
            <li key={a.text} className={a.covered ? 'ai-yes' : 'ai-no'}>
              <span className="ai-tick" aria-hidden="true">{a.covered ? '✓' : '–'}</span>
              <span>{a.text}</span>
              <span className="sr-only">{a.covered ? ', covered by the earlier answer' : ', not covered'}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="ai-foot" title={state.model}>{byLine(state.model)}. A second opinion: check before relying on it.</div>
    </div>
  );
}

import React, { useState } from 'react';
import { call, errorText } from '../api.js';
import PageLink from './PageLink.jsx';

/**
 * "Publish to disclosure log": shows exactly what the page will say, then publishes on a second press.
 * Used on the answered request, in the "asked three times" banner and on the desk.
 */
export default function Publish({ sourceKey, label = 'Publish to disclosure log', onPublished, compact = false }) {
  const [step, setStep] = useState('idle'); // idle | loading | preview | publishing | done
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const start = async () => {
    setStep('loading');
    setError(null);
    try {
      const p = await call('publishPreview', { sourceKey });
      if (p.published?.url) {
        setResult(p.published);
        setStep('done');
        return;
      }
      setPreview(p);
      setStep('preview');
    } catch (e) {
      setError(errorText(e));
      setStep('idle');
    }
  };
  const publish = async () => {
    setStep('publishing');
    setError(null);
    try {
      const out = await call('publish', { sourceKey });
      setResult(out.published);
      setStep('done');
      onPublished?.(out);
    } catch (e) {
      setError(errorText(e));
      setStep('preview');
    }
  };

  if (step === 'done' && result)
    return (
      <span className="row small">
        <span className="lozenge lz-ok">Published</span>
        <PageLink url={result.url}>{result.title}</PageLink>
      </span>
    );
  return (
    <div className="stack">
      {error && <div className="banner banner-error small">{error}</div>}
      {(step === 'idle' || step === 'loading') && (
        <div>
          <button type="button" className={`btn${compact ? ' btn-sm' : ''}`} onClick={start} disabled={step === 'loading'}>
            {step === 'loading' ? 'Preparing…' : label}
          </button>
        </div>
      )}
      {(step === 'preview' || step === 'publishing') && preview && (
        <div className="card card-sunken stack publish-preview">
          <div className="small muted">
            New page in the <span className="strong">{preview.spaceKey}</span> space: <span className="strong">{preview.title}</span>
          </div>
          <ul className="docs">{preview.preview.map((l) => <li key={l}>{l}</li>)}</ul>
          <div className="small muted">Who asked is never published.</div>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={publish} disabled={step === 'publishing'}>
              {step === 'publishing' ? 'Publishing…' : 'Publish'}
            </button>
            <button type="button" className="btn btn-subtle" onClick={() => setStep('idle')} disabled={step === 'publishing'}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

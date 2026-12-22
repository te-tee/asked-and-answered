import React, { useEffect, useRef, useState } from 'react';
import { view } from '@forge/bridge';
import { call } from '../api.js';
import PageLink from '../components/PageLink.jsx';

// On the portal's "Information request" form: people describe what they want, and see answers already published before
// they send a request. Nothing here blocks the form; it only offers what's already out there.

export default function PortalCreate() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(null);
  const [popular, setPopular] = useState([]);
  const [on, setOn] = useState(false); // shown only once we know this form is the records desk's, so it never disappears mid-typing
  const seen = useRef(new Set());
  const opened = useRef(new Set());

  // The form must stay valid whatever happens here; record what was shown and opened with the request.
  const save = () =>
    view
      .submit({ fields: [{ key: 'aaPortal', value: { shown: [...seen.current].slice(0, 20), opened: [...opened.current].slice(0, 20) } }], isValid: true })
      .catch(() => {});
  useEffect(() => {
    save();
    call('portalSuggest', { query: '' }).then((r) => {
      setOn(!!r.enabled);
      setPopular(r.popular ?? []);
    }, () => {});
  }, []);

  useEffect(() => {
    if (q.trim().length < 4) {
      setRes(null);
      return undefined;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const out = await call('portalSuggest', { query: q });
        setRes(out);
        const ids = [...new Set([...out.suggestions.map((s) => s.pageId), ...(out.parts ?? []).filter((p) => p.answer).map((p) => p.answer.pageId)])];
        if (ids.some((id) => !seen.current.has(id))) {
          ids.forEach((id) => seen.current.add(id));
          call('portalTrack', { event: 'shown', pageIds: ids }).catch(() => {});
          save();
        }
      } catch {
        setRes(null);
      } finally {
        setLoading(false);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [q]);

  const open = (s) => {
    opened.current.add(s.pageId);
    call('portalTrack', { event: 'opened', pageIds: [s.pageId] }).catch(() => {});
    save();
  };
  const helped = (s) => {
    setDone(s);
    call('portalTrack', { event: 'helped', pageIds: [s.pageId] }).catch(() => {});
  };

  const typed = q.trim().length >= 4;
  if (!on) return null;
  if (done) {
    return (
      <div className="portal">
        <div className="portal-done" role="status">
          <span className="portal-done-icon" aria-hidden="true">✓</span>
          <div className="stack-xs grow">
            <span className="strong">Glad that answers it</span>
            <span className="small">You don't need to send a request. The answer stays on our disclosure log: <PageLink url={done.url} onOpen={() => open(done)}>{done.title}</PageLink>.</span>
            <button type="button" className="btn btn-link small" onClick={() => setDone(null)}>I still want to send a request</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="portal stack">
      <label className="field">
        <span className="strong">Search our published answers first</span>
        <input className="input input-lg" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: consultancy contracts 2025" aria-describedby="pc-help" />
        <span id="pc-help" className="small muted">If it's been answered, you can read it now instead of waiting up to 20 working days.</span>
      </label>
      {!typed && popular.length > 0 && (
        <div className="portal-popular small">
          <span className="subtle">Asked most:</span>
          {popular.map((p) => <button key={p} type="button" className="chip" onClick={() => setQ(p)}>{p}</button>)}
        </div>
      )}
      {loading && <div className="stack"><div className="skeleton" style={{ height: 72 }} /><div className="skeleton" style={{ height: 72 }} /></div>}
      {!loading && res?.parts && (
        <section className="stack portal-parts" aria-live="polite" aria-label="Your questions">
          <span className="small strong">
            {(() => {
              const k = res.parts.filter((p) => p.answer).length;
              const n = res.parts.length;
              return k === n ? `All ${n} of your questions are already answered` : `${k} of your ${n} questions ${k === 1 ? 'is' : 'are'} already answered`;
            })()}
          </span>
          <ul className="portal-parts-list">
            {res.parts.map((p, i) => (
              <li key={i} className={p.answer ? 'pp-yes' : 'pp-no'}>
                <span className="pp-tick" aria-hidden="true">{p.answer ? '✓' : '–'}</span>
                <span className="stack-xs grow" style={{ minWidth: 0 }}>
                  <span>{p.text.charAt(0).toUpperCase() + p.text.slice(1)}</span>
                  {p.answer ? (
                    <span className="small">
                      <span className="sr-only">Already answered: </span>
                      <PageLink url={p.answer.url} onOpen={() => open(p.answer)}>{p.answer.title}</PageLink>
                      {p.answer.missing?.length ? <span className="muted"> (not for {p.answer.missing.join(' and ')})</span> : null}
                    </span>
                  ) : (
                    <span className="small muted">Not published yet. Keep this one in your request.</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* with questions about different things, each answered one links its own page above */}
      {!loading && !res?.parts && res?.suggestions?.length > 0 && (
        <section className="stack" aria-live="polite">
          <span className="small strong subtle">{res.suggestions.length === 1 ? 'Already answered' : `${res.suggestions.length} answers already published`}</span>
          <ul className="list">
            {res.suggestions.map((s) => (
              <li key={s.pageId} className={`portal-answer${s.strong ? ' portal-answer-strong' : ''}`}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <PageLink url={s.url} onOpen={() => open(s)}><span className="strong">{s.title}</span></PageLink>
                  {s.answered && <span className="small subtlest nowrap">Answered {s.answered}</span>}
                </div>
                {!!s.readAs?.length && <p className="small muted">Councils call this {s.readAs.join(' and ')}.</p>}
                {s.summary && <p className="small">{s.summary}</p>}
                {!!s.missing?.length && (
                  <p className="small portal-years">This answer doesn't cover {s.missing.join(' and ')}. For {s.missing.length > 1 ? 'those years' : 'that year'}, send your request.</p>
                )}
                <div className="row">
                  <PageLink url={s.url} onOpen={() => open(s)}><span className="btn btn-sm">Read the answer</span></PageLink>
                  {!s.missing?.length && <button type="button" className="btn btn-sm btn-subtle" onClick={() => helped(s)}>This answers my question</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!loading && res?.enabled && typed && !res.suggestions.length && (
        <div className="portal-none small">Nothing we've published matches that yet. Send your request below and we'll answer it.</div>
      )}
    </div>
  );
}

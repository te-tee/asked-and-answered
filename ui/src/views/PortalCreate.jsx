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
  const seen = useRef(new Set());
  const opened = useRef(new Set());

  // The form must stay valid whatever happens here; record what was shown and opened with the request.
  const save = () =>
    view
      .submit({ fields: [{ key: 'aaPortal', value: { shown: [...seen.current].slice(0, 20), opened: [...opened.current].slice(0, 20) } }], isValid: true })
      .catch(() => {});
  useEffect(() => {
    save();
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
        const ids = out.suggestions.map((s) => s.pageId);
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

  if (res && !res.enabled) return null;
  return (
    <div className="portal stack">
      <label className="field">
        <span className="strong">Check what we've already published</span>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: consultancy contracts 2025" aria-describedby="pc-help" />
        <span id="pc-help" className="small muted">Many questions have been answered before. If yours is here, you can read the answer now.</span>
      </label>
      {loading && <div className="skeleton" style={{ height: 40 }} />}
      {!loading && res?.suggestions?.length > 0 && (
        <ul className="list" aria-live="polite">
          {res.suggestions.map((s) => (
            <li key={s.pageId} className={`card stack-xs${s.strong ? ' card-accent' : ''}`}>
              <PageLink url={s.url} onOpen={() => open(s)}>{s.title}</PageLink>
              {s.summary && <span className="small">{s.summary}</span>}
              {s.answered && <span className="small muted">Answered {s.answered}</span>}
            </li>
          ))}
        </ul>
      )}
      {!loading && res?.enabled && q.trim().length >= 4 && !res.suggestions.length && <span className="small muted">Nothing published matches yet. Go ahead and send your request.</span>}
    </div>
  );
}

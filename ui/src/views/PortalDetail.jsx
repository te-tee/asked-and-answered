import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import PageLink from '../components/PageLink.jsx';

/** On a request in the portal: when to expect a reply, in plain words. */
export default function PortalDetail() {
  const [s, setS] = useState(null);
  useEffect(() => {
    call('portalStatus').then(setS, () => setS({ enabled: false }));
  }, []);
  if (!s) return <div className="skeleton" />;
  if (!s.enabled) return null;
  return (
    <div className="portal stack-xs">
      <span>{s.text}</span>
      {s.published && (
        <span className="small">
          The answer is also on our disclosure log: <PageLink url={s.published.url}>{s.published.title}</PageLink>
        </span>
      )}
      {s.received && <span className="small muted">We received your request on {s.received}.</span>}
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { call, errorText } from '../api.js';
import Clock from '../components/Clock.jsx';
import ClockActions from '../components/ClockActions.jsx';

export default function Panel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => call('getRequest').then(setData, (e) => setError(errorText(e))), []);
  useEffect(() => {
    load();
  }, [load]);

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

  if (error && !data) return <div className="panel"><div className="banner banner-error">{error}</div></div>;
  if (!data) return <div className="panel"><div className="skeleton" style={{ width: '60%', height: 22 }} /><div className="skeleton" /></div>;
  return (
    <div className="panel">
      {error && <div className="banner banner-error">{error}</div>}
      <Clock clock={data.clock}>
        <ClockActions clock={data.clock} onRecord={record} busy={busy} />
      </Clock>
    </div>
  );
}

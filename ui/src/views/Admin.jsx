import React, { useEffect, useState } from 'react';
import { call, errorText } from '../api.js';
import DemoLoader from '../components/DemoLoader.jsx';
import { Spark } from '../components/AiCheck.jsx';

export default function Admin() {
  const [settings, setSettings] = useState(null);
  const [laws, setLaws] = useState([]);
  const [msg, setMsg] = useState(null);
  const [closuresText, setClosuresText] = useState('');
  const [ai, setAi] = useState(null);

  useEffect(() => {
    call('getSettings').then(({ settings: s }) => {
      setSettings(s);
      setClosuresText(s.closures.map((c) => `${c.date} ${c.name}`).join('\n'));
    }, (e) => setMsg({ kind: 'error', text: errorText(e) }));
    call('laws').then(setLaws, () => {});
    call('aiStatus', { fresh: true }).then(setAi, () => setAi({ available: false }));
  }, []);

  if (!settings) return <div className="admin">{msg ? <div className="banner banner-error">{msg.text}</div> : <div className="skeleton" />}</div>;
  const set = (k) => (e) => setSettings({ ...settings, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const closures = closuresText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ date: l.slice(0, 10), name: l.slice(10).trim() || 'Office closure' }));
      const { law, timeZone, orgName, ruleOfThree, roundRobinDays, hoursPerRequest, aiEnabled } = settings;
      setSettings(await call('saveSettings', { settings: { law, timeZone, orgName, ruleOfThree, roundRobinDays, hoursPerRequest, aiEnabled, closures } }));
      setMsg({ kind: 'ok', text: 'Saved.' });
      call('aiStatus', { fresh: true }).then(setAi, () => {});
    } catch (err) {
      setMsg({ kind: 'error', text: errorText(err) });
    }
  };
  return (
    <form className="admin" onSubmit={save}>
      <div className="stack">
        <h1>Asked &amp; Answered</h1>
        <p className="muted">Settings for your records team. Deadlines are worked out from these and each law's rules.</p>
      </div>
      {msg && <div className={`banner banner-${msg.kind === 'ok' ? 'ok' : 'error'}`}>{msg.text}</div>}
      <section className="card stack settings-group">
        <h2 className="settings-title">Your team</h2>
        <div className="form-grid">
          <label className="field"><span>Team name</span><input className="input" value={settings.orgName} onChange={set('orgName')} /></label>
          <label className="field"><span>Time zone</span><input className="input" value={settings.timeZone} onChange={set('timeZone')} placeholder="Europe/London" /></label>
        </div>
      </section>
      <section className="card stack settings-group">
        <h2 className="settings-title">Legal deadlines</h2>
        <label className="field">
          <span>Default law for new requests</span>
          <select className="input" value={settings.law} onChange={set('law')}>
            {laws.map((l) => <option key={l.id} value={l.id}>{l.label} ({l.name})</option>)}
          </select>
        </label>
        <label className="field">
          <span>Office closures, one per line: YYYY-MM-DD and a name</span>
          <textarea className="input" value={closuresText} onChange={(e) => setClosuresText(e.target.value)} placeholder="2026-12-24 Christmas Eve closure" />
        </label>
        <p className="small muted">Public holidays come with each law. Closures here also stop the clock.</p>
      </section>
      <section className="card stack settings-group">
        <h2 className="settings-title">Asked before</h2>
        <div className="form-grid">
          <label className="field"><span>Suggest publishing after this many requests</span><input className="input" type="number" min="2" max="10" value={settings.ruleOfThree} onChange={set('ruleOfThree')} /></label>
          <label className="field"><span>Round-robin window in days</span><input className="input" type="number" min="1" max="90" value={settings.roundRobinDays} onChange={set('roundRobinDays')} /></label>
          <label className="field"><span>Officer hours one request takes</span><input className="input" type="number" min="0.25" max="100" step="0.05" value={settings.hoursPerRequest ?? 5.35} onChange={set('hoursPerRequest')} /></label>
        </div>
        <p className="small muted">The repeat map multiplies this by the requests already answered. 5.35 hours is the public-sector average from Ipsos MORI's 2012 study for the Ministry of Justice.</p>
      </section>
      <section className="card stack settings-group">
        <h2 className="settings-title"><Spark size={15} /> AI checks</h2>
        <label className="check">
          <input type="checkbox" checked={settings.aiEnabled !== false} onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })} /> Check matches and offer plain-English rewrites with Claude
        </label>
        <p className="small muted">
          Claude runs on Atlassian through Forge LLMs, so request text stays on Atlassian's platform. It lists what each request asks for and ticks what an earlier answer covers, and rewrites a draft letter only if every figure, date and reference survives. It never sends anything.
        </p>
        {ai && (
          <div className={`small ${ai.available ? 'ok-text' : 'muted'}`} role="status">
            {ai.available ? `On: ${ai.model === 'sandbox-simulated' ? 'simulated in the sandbox' : ai.model}.` : ai.enabled === false ? 'Off.' : `Not available yet: ${ai.reason ?? 'Forge LLMs is not enabled for this app'}. After an app update that adds AI, a site admin approves it under Apps > Manage apps.`}
          </div>
        )}
      </section>
      <div><button className="btn btn-primary" type="submit">Save settings</button></div>
      <DemoLoader />
    </form>
  );
}

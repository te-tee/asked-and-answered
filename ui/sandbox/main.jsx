import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';
import { boot, site } from './site.js';
import { nav } from './nav.js';
import '../src/styles.css';
import './sandbox.css';
import RovoPage from './RovoPage.jsx';

function IssuePage({ issueKey }) {
  const issue = site.fake.db.issues.get(issueKey);
  if (!issue) return <p>Not found</p>;
  const desc = issue.fields.description;
  const text = typeof desc === 'string' ? desc : (desc?.content ?? []).map((p) => (p.content ?? []).map((t) => t.text).join('')).join('\n\n');
  return (
    <div className="sb-issue">
      <div className="sb-issue-main">
        <div className="small muted">{site.projectKey} / {issueKey}</div>
        <h1>{issue.fields.summary}</h1>
        <div className="row"><span className="lozenge">{issue.fields.status.name}</span>{issue.fields.duedate && <span className="small muted">Due {issue.fields.duedate}</span>}</div>
        <h3 className="section-title">Description</h3>
        <p className="sb-desc">{text}</p>
      </div>
      <aside className="sb-issue-side">
        <div className="sb-panel-head">Asked &amp; Answered</div>
        <App key={issueKey} context={{ extension: nav.extension() }} />
      </aside>
    </div>
  );
}

function WikiPage({ pageId }) {
  const p = site.fake.db.pages.get(pageId);
  if (!p) return <div className="sb-wiki"><p>This page isn't in the sandbox.</p></div>;
  const space = [...site.fake.db.spaces.values()].find((s) => s.id === p.spaceId);
  return (
    <div className="sb-wiki">
      <div className="small muted">Confluence / {space?.name ?? 'Disclosure log'}</div>
      <h1>{p.title}</h1>
      <div className="row">{p.labels.map((l) => <span key={l} className="lozenge">{l}</span>)}</div>
      <div className="sb-wiki-body" dangerouslySetInnerHTML={{ __html: p.body }} />
    </div>
  );
}

function PortalPage() {
  const [summary, setSummary] = useState('');
  return (
    <div className="sb-portal">
      <div className="small muted">Wrenmouth City Council help centre / Information request</div>
      <h1>Ask for information</h1>
      <label className="field">
        <span className="small strong">What information do you want?</span>
        <input className="input" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary" />
      </label>
      <div className="sb-portal-panel">
        <App key="portal" context={{ extension: nav.extension() }} />
      </div>
      <div className="row">
        <button type="button" className="btn btn-primary" disabled>Send</button>
        <span className="small muted">Sending is switched off in the sandbox.</span>
      </div>
      <p className="small">
        A requester's view of their request:{' '}
        <button type="button" className="btn btn-link" onClick={() => nav.set({ kind: 'portal-request', key: site.hero.parking })}>{site.hero.parking}</button>
      </p>
    </div>
  );
}

function PortalRequestPage({ issueKey }) {
  const issue = site.fake.db.issues.get(issueKey);
  return (
    <div className="sb-portal">
      <div className="small muted">Wrenmouth City Council help centre / My requests / {issueKey}</div>
      <h1>{issue?.fields.summary}</h1>
      <div className="sb-portal-panel">
        <div className="sb-panel-head">When to expect a reply</div>
        <App key={`pr-${issueKey}`} context={{ extension: nav.extension() }} />
      </div>
      <button type="button" className="btn btn-link small" onClick={() => nav.set({ kind: 'portal' })}>Back to the request form</button>
    </div>
  );
}


// A short guided path through the demo story, for judges. Each step opens a page and says what to try there.
function tourSteps() {
  const h = site.hero;
  return [
    { title: 'The records desk', text: "Open requests by legal deadline, and which were asked and answered before.", page: { kind: 'desk' } },
    { title: 'Asked before', text: `${h.consultants} was answered in March as another request. Press "Draft answer from this", then send it.`, page: { kind: 'issue', key: h.consultants } },
    { title: 'Twelve requests, one answer', text: `${h.cyber} is one of twelve near-identical requests. Fill in the new year in the draft, send it, then send the same answer to the other eleven.`, page: { kind: 'issue', key: h.cyber } },
    { title: 'Rule of three', text: 'On the desk, pothole compensation has been asked three times with nothing published. Press "Publish to disclosure log".', page: { kind: 'desk' } },
    { title: 'Before they ask', text: 'On the portal form, type "parking fines 2025": the published answer shows up before a request is sent.', page: { kind: 'portal' } },
    { title: 'Ask Rovo', text: "Ask the Records Officer what's due this week and what's been asked before.", page: { kind: 'rovo' } },
    { title: 'The replay', text: 'On the desk, open "Replay: what it would have found": every request replayed with only the answers known the day it arrived.', page: { kind: 'desk' } },
  ];
}

function Tour({ onClose }) {
  const steps = tourSteps();
  const [i, setI] = useState(0);
  const go = (n) => {
    setI(n);
    nav.set(steps[n].page);
  };
  const s = steps[i];
  return (
    <div className="sb-tour" role="region" aria-label="Guided tour">
      <span className="sb-tour-n">{i + 1} / {steps.length}</span>
      <span className="strong">{s.title}</span>
      <span className="grow">{s.text}</span>
      <button type="button" className="btn btn-sm btn-subtle" disabled={i === 0} onClick={() => go(i - 1)}>Back</button>
      {i < steps.length - 1 ? (
        <button type="button" className="btn btn-sm btn-primary" onClick={() => go(i + 1)}>Next</button>
      ) : (
        <button type="button" className="btn btn-sm btn-primary" onClick={onClose}>Done</button>
      )}
      <button type="button" className="btn btn-sm btn-subtle" aria-label="Close the tour" onClick={onClose}>✕</button>
    </div>
  );
}

function Shell() {
  const [page, setPage] = useState(nav.page);
  const [touring, setTouring] = useState(true);
  useEffect(() => nav.subscribe((p) => setPage({ ...p })), []);
  const tab = (kind, label, extra = {}) => (
    <button type="button" className={`sb-tab${page.kind === kind ? ' sb-tab-on' : ''}`} onClick={() => nav.set({ kind, ...extra })}>{label}</button>
  );
  return (
    <div className="sb">
      <header className="sb-top">
        <span className="sb-brand">Asked &amp; Answered <span className="sb-tag">sandbox</span></span>
        <nav className="row">
          {tab('desk', 'Records desk')}
          {tab('issue', `Request ${page.kind === 'issue' ? page.key : site.hero.consultants}`, { key: page.kind === 'issue' ? page.key : site.hero.consultants })}
          {tab('portal', 'Customer portal')}
          {tab('rovo', 'Rovo')}
          {tab('admin', 'Settings')}
        </nav>
        <span className="small sb-note">Real app, in-memory Jira. Wrenmouth is fictional.</span>
        {!touring && <button type="button" className="sb-tab" onClick={() => setTouring(true)}>Tour</button>}
        <button type="button" className="sb-tab" onClick={() => location.reload()} title="Start the demo again from the beginning">Reset</button>
      </header>
      {touring && <Tour onClose={() => setTouring(false)} />}
      <main className="sb-main">
        {page.kind === 'issue' ? (
          <IssuePage issueKey={page.key} />
        ) : page.kind === 'wiki' ? (
          <WikiPage pageId={page.pageId} />
        ) : page.kind === 'portal' ? (
          <PortalPage />
        ) : page.kind === 'rovo' ? (
          <RovoPage />
        ) : page.kind === 'portal-request' ? (
          <PortalRequestPage issueKey={page.key} />
        ) : (
          <App key={page.kind} context={{ extension: nav.extension() }} />
        )}
      </main>
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<div className="sb-loading">Loading the Wrenmouth demo…</div>);
boot().then(
  () => {
    nav.requestTypeId = site.requestTypeId;
    nav.serviceDeskId = site.serviceDeskId;
    nav.page = { kind: 'desk', projectKey: site.projectKey };
    if (location.hash === '#portal') nav.page = { kind: 'portal', projectKey: site.projectKey };
    const m = location.hash.match(/#(?:issue=)?([A-Z]+-\d+)/);
    if (m) nav.page = { kind: 'issue', key: m[1], projectKey: site.projectKey };
    if (location.hash === '#admin') nav.page = { kind: 'admin', projectKey: site.projectKey };
    if (location.hash === '#rovo') nav.page = { kind: 'rovo', projectKey: site.projectKey };
    root.render(<Shell />);
  },
  (e) => root.render(<pre>{String(e?.stack ?? e)}</pre>),
);

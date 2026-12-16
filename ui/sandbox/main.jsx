import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';
import { boot, site } from './site.js';
import { nav } from './nav.js';
import '../src/styles.css';
import './sandbox.css';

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

function Shell() {
  const [page, setPage] = useState(nav.page);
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
          {tab('admin', 'Settings')}
        </nav>
        <span className="small sb-note">Runs the real app against an in-memory Jira. Wrenmouth City Council is fictional.</span>
      </header>
      <main className="sb-main">
        {page.kind === 'issue' ? <IssuePage issueKey={page.key} /> : <App key={page.kind} context={{ extension: nav.extension() }} />}
      </main>
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<div className="sb-loading">Loading the Wrenmouth demo…</div>);
boot().then(
  () => {
    nav.page = { kind: 'desk', projectKey: site.projectKey };
    const m = location.hash.match(/#(?:issue=)?([A-Z]+-\d+)/);
    if (m) nav.page = { kind: 'issue', key: m[1], projectKey: site.projectKey };
    if (location.hash === '#admin') nav.page = { kind: 'admin', projectKey: site.projectKey };
    root.render(<Shell />);
  },
  (e) => root.render(<pre>{String(e?.stack ?? e)}</pre>),
);

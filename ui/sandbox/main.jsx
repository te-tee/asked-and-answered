import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';
import { boot, site } from './site.js';
import { nav } from './nav.js';
import '../src/styles.css';
import './sandbox.css';
import RovoPage from './RovoPage.jsx';
import Tour from './Tour.jsx';
import ReceiptCheck from '../src/components/ReceiptCheck.jsx';
import { formatDate } from '../src/format.js';
import { contextStatus } from '../../src/context.js';
import { sendTestRequest } from '../../src/seed/seed.js';

// The sandbox dresses the app's real views in a Jira-like page, so judges see the app where it lives: the request
// panel in the work item's main column, the records desk as a project page, the portal panel on the request form.

const adfText = (d) => (typeof d === 'string' ? d : (d?.content ?? []).map((p) => (p.content ?? []).map((t) => t.text ?? '').join('')).join('\n\n'));
const STATUS_TONE = { new: 'sb-status-new', indeterminate: 'sb-status-progress', done: 'sb-status-done' };

export function AppIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3h8A2.5 2.5 0 0 1 16 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 3 10.5v-5Z" fill="#1868DB" />
      <path d="M18 8h.5A2.5 2.5 0 0 1 21 10.5v5a2.5 2.5 0 0 1-2.5 2.5V21L15 18h-4.5A2.5 2.5 0 0 1 8 15.5V15h5.5A4.5 4.5 0 0 0 18 10.5V8Z" fill="#1F845A" />
    </svg>
  );
}
const Icon = {
  queue: <path d="M4 6h16M4 12h16M4 18h10" />,
  portal: <path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0Zm0 0h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z" />,
  rovo: <path d="M12 3l2.2 5.3L20 9l-4.5 3.8L17 19l-5-3-5 3 1.5-6.2L4 9l5.8-.7z" />,
  settings: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.3 3h-4l-.4 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  sun: <path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />,
  reset: <path d="M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0 0 12.2 2.2M18.5 9A7 7 0 0 0 6.3 6.8" />,
  tour: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1V14M12 17.5v.01" />,
};
const Svg = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{d}</svg>
);

function Breadcrumbs({ items }) {
  return (
    <nav className="sb-crumbs" aria-label="Breadcrumbs">
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span aria-hidden="true">/</span>}
          {it.page ? <button type="button" className="sb-crumb" onClick={() => nav.set(it.page)}>{it.label}</button> : <span>{it.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}

const projectCrumbs = (extra = []) => [{ label: 'Projects' }, { label: site.projectName, page: { kind: 'queue' } }, ...extra];

// Jira draws the app's status lozenge (from dynamicProperties) in the context panel's header, collapsed or open.
const LZ = { success: 'lz-ok', removed: 'lz-danger', inprogress: 'lz-info', new: 'lz-accent', moved: 'lz-warn', default: '' };

function ContextBox({ issueKey }) {
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => contextStatus({ extension: { type: 'jira:issueContext', issue: { key: issueKey } } }).then((r) => live && setStatus(r.status ?? null));
    load();
    const off = nav.subscribe(load);
    return () => { live = false; off(); };
  }, [issueKey]);
  return (
    <section className="sb-context" aria-label="Asked & Answered">
      <button type="button" className="sb-context-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <AppIcon />
        <span className="strong grow sb-ellipsis">Asked &amp; Answered</span>
        {status?.value && <span className={`lozenge ${LZ[status.value.type] ?? ''}`}>{status.value.label}</span>}
        <span className="sb-chevron" aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="sb-context-body"><App key={issueKey} context={{ extension: { ...nav.extension(), type: 'jira:issueContext' } }} /></div>}
    </section>
  );
}

function ModalHost() {
  const [m, setM] = useState(nav.modal);
  useEffect(() => nav.subscribe(() => setM(nav.modal)), []);
  useEffect(() => {
    if (!m) return undefined;
    const esc = (e) => e.key === 'Escape' && nav.closeModal();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [m]);
  if (!m) return null;
  return (
    <div className="sb-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && nav.closeModal()}>
      <div className={`sb-modal sb-modal-${m.size ?? 'medium'}`} role="dialog" aria-modal="true" aria-label="Asked & Answered">
        <App context={{ extension: { ...nav.extension(), type: 'jira:issueContext', modal: m.context } }} />
      </div>
    </div>
  );
}

function IssuePage({ issueKey }) {
  const issue = site.fake.db.issues.get(issueKey);
  const [open, setOpen] = useState(true);
  if (!issue) return <div className="sb-page"><p>This request isn't in the sandbox.</p></div>;
  const f = issue.fields;
  const doc = issue.properties?.['aa.request'] ?? {};
  const comments = issue.comments.filter((c) => c.body);
  return (
    <div className="sb-page sb-issue">
      <div className="sb-issue-main">
        <Breadcrumbs items={projectCrumbs([{ label: issueKey }])} />
        <h1>{f.summary}</h1>
        <div className="row sb-quick">
          <button type="button" className={`sb-quick-btn${open ? ' sb-quick-on' : ''}`} onClick={() => setOpen(!open)} aria-pressed={open}>
            <AppIcon /> Asked &amp; Answered
          </button>
        </div>
        <h2 className="sb-h2">Description</h2>
        <p className="sb-desc">{adfText(f.description)}</p>
        {open && (
          <section className="sb-app-panel" aria-label="Asked &amp; Answered panel">
            <header className="sb-app-panel-head">
              <AppIcon /> <span className="strong grow">Asked &amp; Answered</span>
              <button type="button" className="sb-icon-btn" aria-label="Hide the panel" onClick={() => setOpen(false)}>✕</button>
            </header>
            <App key={issueKey} context={{ extension: nav.extension() }} />
          </section>
        )}
        {issue.attachments?.length > 0 && (
          <>
            <h2 className="sb-h2">Attachments</h2>
            <div className="row small">{issue.attachments.map((f) => <span key={f} className="lozenge">📎 {f}</span>)}</div>
          </>
        )}
        <h2 className="sb-h2">Activity</h2>
        {comments.length ? (
          <ul className="sb-activity">
            {comments.map((c) => (
              <li key={c.id}>
                {c.asUser === false ? <span className="sb-avatar sb-avatar-app"><AppIcon size={18} /></span> : <div className="sb-avatar">SR</div>}
                <div className="stack grow" style={{ gap: 4 }}>
                  <div className="row small" style={{ gap: 6 }}>
                    <span className="strong">{c.asUser === false ? 'Asked & Answered' : 'Sam Records'}</span>
                    <span className={`lozenge ${c.public === false ? 'lz-warn' : 'lz-info'}`}>{c.public === false ? 'Internal note' : 'Reply to customer'}</span>
                  </div>
                  <div className={`sb-comment${c.public === false ? ' sb-comment-internal' : ''}`}>{adfText(c.body)}</div>
                  {c.files?.length > 0 && <div className="row small sb-files">{c.files.map((f) => <span key={f} className="lozenge">📎 {f}</span>)}</div>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small subtlest">No comments yet.</p>
        )}
      </div>
      <aside className="sb-issue-side">
        <span className={`sb-status ${STATUS_TONE[f.status.statusCategory.key] ?? ''}`}>{f.status.name}</span>
        <ContextBox issueKey={issueKey} />
        <div className="sb-details">
          <div className="sb-details-head">Details</div>
          <dl>
            <dt>Request type</dt><dd><span className="row" style={{ gap: 6 }}><AppIcon size={14} /> Information request</span></dd>
            <dt>Reporter</dt><dd>{doc.requester?.name ?? 'Requester'}{doc.requester?.org ? <div className="small subtlest">{doc.requester.org}</div> : null}</dd>
            <dt>Assignee</dt><dd><span className="row" style={{ gap: 6 }}><span className="sb-avatar sb-avatar-sm">SR</span> Sam Records</span></dd>
            <dt>Due date</dt><dd>{f.duedate ? formatDate(f.duedate, { year: true }) : 'None'}</dd>
            <dt>Labels</dt><dd>{f.labels?.length ? <Labels labels={f.labels} /> : 'None'}</dd>
            <dt>Received</dt><dd>{formatDate(doc.received ?? f.created, { year: true })}</dd>
          </dl>
        </div>
      </aside>
    </div>
  );
}

function Labels({ labels }) {
  if (!labels?.length) return null;
  return <span className="sb-labels">{labels.map((l) => <span key={l} className="sb-label">{l}</span>)}</span>;
}

// Jira lists a sub-task in the queue like any work item; here each sits under its request, as the request's own work
// item view shows it, so a team's part never reads as another FOI.
function QueuePage() {
  const all = [...site.fake.db.issues.values()].filter((i) => i.key.startsWith(`${site.projectKey}-`));
  const open = all.filter((i) => i.fields.status.statusCategory.key !== 'done');
  const parts = new Map();
  for (const i of open) if (i.fields.parent?.key) parts.set(i.fields.parent.key, [...(parts.get(i.fields.parent.key) ?? []), i]);
  const rows = open.filter((i) => !i.fields.parent?.key).sort((a, b) => String(a.fields.duedate ?? '9').localeCompare(String(b.fields.duedate ?? '9')));
  const row = (i, sub = false) => (
    <tr key={i.key} className={sub ? 'sb-subtask' : undefined}>
      <td className="nowrap">{sub && <span className="sb-subtask-mark" aria-hidden="true">↳</span>}<button type="button" className="btn btn-link" onClick={() => nav.set({ kind: 'issue', key: i.key })}>{i.key}</button></td>
      <td>{sub && <span className="lozenge sb-subtask-type">Sub-task</span>} {i.fields.summary}</td>
      <td><Labels labels={i.fields.labels} /></td>
      <td><span className="lozenge">{i.fields.status.name}</span></td>
      <td className="nowrap">{i.fields.duedate ? formatDate(i.fields.duedate) : ''}</td>
    </tr>
  );
  return (
    <div className="sb-page">
      <Breadcrumbs items={projectCrumbs([{ label: 'Queues' }])} />
      <h1 className="sb-h1">All open requests</h1>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Key</th><th>Summary</th><th>Labels</th><th>Status</th><th>Due</th></tr></thead>
          <tbody>
            {rows.map((i) => [row(i), ...(parts.get(i.key) ?? []).map((p) => row(p, true))])}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// The receipt a disclosure page carries in its code block, if it has one.
const RECEIPT_BLOCK = /<ac:structured-macro ac:name="code">.*?<!\[CDATA\[(.*?)\]\]><\/ac:plain-text-body><\/ac:structured-macro>/s;
export function receiptIn(body) {
  const m = String(body ?? '').match(RECEIPT_BLOCK);
  if (!m) return null;
  try {
    return JSON.parse(m[1].replace(/]]]]><!\[CDATA\[>/g, ']]>'));
  } catch {
    return null;
  }
}

function WikiPage({ pageId }) {
  const p = site.fake.db.pages.get(pageId);
  if (!p) return <div className="sb-page sb-narrow"><p>This page isn't in the sandbox.</p></div>;
  const space = [...site.fake.db.spaces.values()].find((s) => s.id === p.spaceId);
  const receipt = receiptIn(p.body);
  const body = receipt ? p.body.replace(RECEIPT_BLOCK, '') : p.body;
  return (
    <div className="sb-page sb-narrow">
      <Breadcrumbs items={[{ label: 'Confluence' }, { label: space?.name ?? 'Disclosure log' }]} />
      <h1 className="sb-h1">{p.title}</h1>
      <div className="row">{p.labels.map((l) => <span key={l} className="lozenge">{l}</span>)}</div>
      <div className="sb-wiki-body" dangerouslySetInnerHTML={{ __html: body }} onClick={(e) => {
        if (receipt && e.target.closest?.('a')?.getAttribute('href')?.endsWith('#verify')) {
          e.preventDefault();
          nav.set({ kind: 'verify', receipt });
        }
      }} />
      {receipt && (
        <div className="stack">
          <ReceiptCheck receipt={receipt} />
          <div><button type="button" className="btn btn-sm" onClick={() => nav.set({ kind: 'verify', receipt })}>Check it as a member of the public</button></div>
        </div>
      )}
    </div>
  );
}

/** Anyone can paste a page's receipt here and rebuild its fingerprint, with nothing sent anywhere. */
function VerifyPage({ initial }) {
  const demo = () => [...site.fake.db.pages.values()].map((p) => receiptIn(p.body)).find(Boolean) ?? null;
  const [text, setText] = useState(() => (initial ? JSON.stringify(initial, null, 1) : ''));
  const [sent, setSent] = useState('');
  const [shown, setShown] = useState(initial ?? null);
  const [error, setError] = useState(null);
  const check = () => {
    try {
      const r = JSON.parse(text);
      if (!Array.isArray(r?.leaves)) throw new Error('no pieces');
      setShown(r);
      setError(null);
    } catch {
      setShown(null);
      setError("That isn't a receipt. Copy the whole block under Receipt on a disclosure log page.");
    }
  };
  return (
    <div className="sb-page sb-narrow stack-lg">
      <Breadcrumbs items={[{ label: 'Check a disclosure log page' }]} />
      <div className="stack">
        <h1 className="sb-h1">Check a published answer</h1>
        <p className="muted">Paste the receipt from a disclosure log page. Your browser rebuilds its fingerprint from the words on the page; nothing is sent anywhere.</p>
      </div>
      <label className="stack-xs">
        <span className="small strong">Receipt</span>
        <textarea className="sb-verify-input" rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </label>
      <label className="stack-xs">
        <span className="small strong">Fingerprint in the reply you were sent (optional)</span>
        <input className="sb-verify-root" value={sent} onChange={(e) => setSent(e.target.value.trim())} placeholder="64 letters and digits" spellCheck={false} />
      </label>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={check}>Check</button>
        {!text && <button type="button" className="btn btn-subtle" onClick={() => { const r = demo(); if (r) { setText(JSON.stringify(r, null, 1)); setShown(r); } }}>Use a demo page's receipt</button>}
      </div>
      {error && <div className="banner banner-error small">{error}</div>}
      {shown && <ReceiptCheck key={JSON.stringify(shown) + sent} receipt={shown} root={/^[0-9a-f]{64}$/.test(sent) ? sent : null} />}
    </div>
  );
}

function PortalHeader({ crumb }) {
  return (
    <div className="sb-portal-hero">
      <div className="sb-portal-org"><span className="sb-portal-logo">W</span> Wrenmouth City Council</div>
      <div className="small">Help centre{crumb ? ` / ${crumb}` : ''}</div>
    </div>
  );
}

function PortalPage() {
  const panel = React.useRef(null);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const q = panel.current?.querySelector('input')?.value?.trim() ?? '';
    if (q.length < 4) {
      setError('Type what you would like to know first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setSent(await sendTestRequest({ title: q.charAt(0).toUpperCase() + q.slice(1), text: q }));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  return (
    <div className="sb-portal-wrap">
      <PortalHeader crumb="Information request" />
      <div className="sb-portal">
        <div className="row" style={{ gap: 12 }}>
          <span className="sb-portal-type"><AppIcon size={22} /></span>
          <div className="stack" style={{ gap: 0 }}>
            <h1 className="sb-h1">Information request</h1>
            <span className="small muted">Ask for recorded information held by the council (FOI or EIR).</span>
          </div>
        </div>
        <div className="sb-portal-panel" ref={panel}>
          <App key="portal" context={{ extension: nav.extension() }} />
        </div>
        {sent ? (
          <div className="sb-sent" role="status">
            <span className="lozenge lz-ok">Sent</span>
            <span><span className="strong">{sent.key}</span> {sent.title}</span>
            <span className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => nav.set({ kind: 'issue', key: sent.key })}>See it as the records team</button>
              <button type="button" className="btn btn-sm" onClick={() => nav.set({ kind: 'portal-request', key: sent.key })}>Follow it as the requester</button>
            </span>
          </div>
        ) : (
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={send} disabled={busy}>{busy ? 'Sending' : 'Send'}</button>
            <span className={`small ${error ? 'text-danger' : 'muted'}`}>{error ?? 'Sends your question as a new request, as a member of the public would.'}</span>
          </div>
        )}
        <p className="small muted">
          Already asked? See how a requester follows their request:{' '}
          <button type="button" className="btn btn-link" onClick={() => nav.set({ kind: 'portal-request', key: site.hero.parking })}>{site.hero.parking}</button>
        </p>
      </div>
    </div>
  );
}

function PortalRequestPage({ issueKey }) {
  const issue = site.fake.db.issues.get(issueKey);
  return (
    <div className="sb-portal-wrap">
      <PortalHeader crumb={`My requests / ${issueKey}`} />
      <div className="sb-portal">
        <h1 className="sb-h1">{issue?.fields.summary}</h1>
        <div className="sb-portal-panel">
          <div className="strong" style={{ marginBottom: 12 }}>Where your request is</div>
          <App key={`pr-${issueKey}`} context={{ extension: nav.extension() }} />
        </div>
        <button type="button" className="btn btn-link small" onClick={() => nav.set({ kind: 'portal' })}>Back to the request form</button>
      </div>
    </div>
  );
}

const savedTheme = () => new URLSearchParams(location.search).get('theme') ?? (() => { try { return localStorage.getItem('aa-theme'); } catch { return null; } })() ?? 'light';

function useTheme() {
  const [theme, setTheme] = useState(savedTheme);
  useEffect(() => {
    document.documentElement.dataset.colorMode = theme;
    try { localStorage.setItem('aa-theme', theme); } catch { /* private mode */ }
  }, [theme]);
  return [theme, () => setTheme(theme === 'dark' ? 'light' : 'dark')];
}

function Shell() {
  const [page, setPage] = useState(nav.page);
  // the check page is for a member of the public with a receipt to paste: no tour there, opened by link or by a press
  const [touring, setTouring] = useState(!/notour/.test(location.search) && location.hash !== '#verify');
  const [theme, toggleTheme] = useTheme();
  useEffect(() => nav.subscribe((p) => {
    setPage({ ...p });
    if (p.kind === 'verify') setTouring(false);
  }), []);
  const onIssue = page.kind === 'issue';
  const item = (kind, label, icon) => {
    const on = page.kind === kind || (kind === 'portal' && page.kind === 'portal-request') || (kind === 'queue' && onIssue);
    return (
      <button type="button" className={`sb-side-item${on ? ' sb-side-on' : ''}`} onClick={() => nav.set({ kind })} aria-current={on ? 'page' : undefined}>
        {icon}
        <span className="grow sb-ellipsis">{label}</span>
      </button>
    );
  };
  const portal = page.kind === 'portal' || page.kind === 'portal-request';
  return (
    <div className="sb">
      <header className="sb-top">
        <span className="sb-logo" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#1868DB" /><path d="M12.2 5.5h5.8v5.8a5.8 5.8 0 0 1-5.8-5.8ZM6 11.7h5.8v5.8A5.8 5.8 0 0 1 6 11.7Z" fill="#fff" /><path d="M9.1 8.6h5.8v5.8a5.8 5.8 0 0 1-5.8-5.8Z" fill="#fff" opacity=".7" /></svg>
        </span>
        <span className="sb-product">Jira</span>
        <span className="sb-sandbox" title="The app's real code, running on an in-memory Jira and Confluence. Wrenmouth is fictional.">Sandbox · fictional council</span>
        <span className="grow" />
        <button type="button" className={`sb-top-btn${touring ? ' sb-top-on' : ''}`} onClick={() => setTouring(!touring)} aria-pressed={touring}><Svg d={Icon.tour} /> <span>Tour</span></button>
        <button type="button" className="sb-top-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}><Svg d={theme === 'dark' ? Icon.sun : Icon.moon} /> <span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button>
        <button type="button" className="sb-top-btn" onClick={() => location.reload()} title="Start the demo again from the beginning"><Svg d={Icon.reset} /> <span>Reset</span></button>
        <span className="sb-avatar" title="Sam Records, information governance officer">SR</span>
      </header>
      <div className="sb-body">
        <aside className="sb-side" aria-label="Project">
          <div className="sb-project">
            <span className="sb-project-avatar">W</span>
            <div className="stack" style={{ gap: 0, minWidth: 0 }}>
              <span className="strong sb-ellipsis">{site.projectName}</span>
              <span className="small subtlest">Service project</span>
            </div>
          </div>
          {item('queue', 'Queues', <Svg d={Icon.queue} />)}
          <div className="sb-side-label">Apps</div>
          {item('desk', 'Records desk', <AppIcon />)}
          {item('portal', 'Customer portal', <Svg d={Icon.portal} />)}
          {item('rovo', 'Rovo: Records Officer', <Svg d={Icon.rovo} />)}
          <div className="sb-side-label">Settings</div>
          {item('admin', 'Asked & Answered', <Svg d={Icon.settings} />)}
          <div className="sb-side-foot small subtlest">The app's real code on an in-memory Jira. Nothing leaves your browser.</div>
        </aside>
        <main className={`sb-main${portal ? ' sb-main-portal' : ''}`}>
          {page.kind === 'issue' ? (
            <IssuePage key={page.key} issueKey={page.key} />
          ) : page.kind === 'queue' ? (
            <QueuePage />
          ) : page.kind === 'wiki' ? (
            <WikiPage pageId={page.pageId} />
          ) : page.kind === 'verify' ? (
            <VerifyPage key={page.receipt?.root ?? 'empty'} initial={page.receipt ?? null} />
          ) : page.kind === 'portal' ? (
            <PortalPage />
          ) : page.kind === 'rovo' ? (
            <RovoPage />
          ) : page.kind === 'portal-request' ? (
            <PortalRequestPage issueKey={page.key} />
          ) : page.kind === 'admin' ? (
            <div className="sb-page"><Breadcrumbs items={[{ label: 'Jira settings' }, { label: 'Apps' }, { label: 'Asked & Answered' }]} /><App key="admin" context={{ extension: nav.extension() }} /></div>
          ) : (
            <div className="sb-page"><Breadcrumbs items={projectCrumbs([{ label: 'Records desk' }])} /><App key={page.kind} context={{ extension: nav.extension() }} /></div>
          )}
        </main>
      </div>
      {touring && <Tour onClose={() => setTouring(false)} />}
      <ModalHost />
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
document.documentElement.dataset.colorMode = savedTheme();
root.render(
  <div className="sb-loading" role="status">
    <AppIcon size={40} />
    <div className="strong">Setting up the Wrenmouth demo site</div>
    <div className="small muted">Loading past and open requests into an in-memory Jira and Confluence.</div>
    <div className="sb-loading-bar"><i /></div>
  </div>,
);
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
    if (location.hash === '#verify') nav.page = { kind: 'verify', projectKey: site.projectKey };
    if (location.hash === '#queue') nav.page = { kind: 'queue', projectKey: site.projectKey };
    root.render(<Shell />);
  },
  (e) => root.render(<pre>{String(e?.stack ?? e)}</pre>),
);

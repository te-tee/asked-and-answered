// Which sandbox page is showing, and the Forge module context that page gives the app.
const listeners = new Set();
export const nav = {
  page: { kind: 'desk' },
  modal: null,
  openModal(opts) {
    this.modal = opts;
    this.changed();
  },
  closeModal(payload) {
    const m = this.modal;
    if (!m) return;
    this.modal = null;
    this.changed();
    m.onClose?.(payload);
  },
  extension() {
    const p = this.page;
    if (p.kind === 'issue') return { type: 'jira:issuePanel', issue: { key: p.key }, project: { key: p.key.split('-')[0] } };
    if (p.kind === 'admin') return { type: 'jira:adminPage' };
    if (p.kind === 'portal') return { type: 'jiraServiceManagement:portalRequestCreatePropertyPanel', portal: { id: this.serviceDeskId }, request: { typeId: this.requestTypeId } };
    if (p.kind === 'portal-request') return { type: 'jiraServiceManagement:portalRequestDetail', portal: { id: this.serviceDeskId }, request: { key: p.key, typeId: this.requestTypeId } };
    return { type: 'jira:projectPage', project: { key: p.projectKey } };
  },
  go(path) {
    const m = String(path).match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/);
    if (m) return this.set({ kind: 'issue', key: m[1] });
    const w = String(path).match(/\/wiki\/.*\/pages\/(\d+)/);
    if (w) return this.set({ kind: 'wiki', pageId: w[1] });
    if (String(path).endsWith('#verify')) return this.set({ kind: 'verify' });
    return undefined;
  },
  set(page) {
    this.page = { ...this.page, ...page };
    window.scrollTo?.(0, 0);
    this.changed();
  },
  changed() {
    for (const l of listeners) l(this.page);
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

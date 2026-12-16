// Which sandbox page is showing, and the Forge module context that page gives the app.
const listeners = new Set();
export const nav = {
  page: { kind: 'desk' },
  extension() {
    const p = this.page;
    if (p.kind === 'issue') return { type: 'jira:issuePanel', issue: { key: p.key }, project: { key: p.key.split('-')[0] } };
    if (p.kind === 'admin') return { type: 'jira:adminPage' };
    return { type: 'jira:projectPage', project: { key: p.projectKey } };
  },
  go(path) {
    const m = String(path).match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/);
    if (m) this.set({ kind: 'issue', key: m[1] });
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

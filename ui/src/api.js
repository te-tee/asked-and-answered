import { invoke, events, view } from '@forge/bridge';

/** Call a resolver; resolvers return { ok, data | error } so failures surface as readable messages. */
export async function call(name, payload) {
  const res = await invoke(name, payload);
  if (!res?.ok) throw Object.assign(new Error(res?.error ?? 'Something went wrong'), { user: !!res?.user });
  return res.data;
}

/** Load-on-mount helper state for views. */
export function errorText(e) {
  if (e?.user) return e.message;
  return `Jira didn't answer as expected. Try again in a moment. (${e?.message ?? 'unknown error'})`;
}

/** The request panel and the context panel are separate frames: each tells the other when a request changed. */
const CHANGED = 'aa-request-changed';
export const announceChange = (issueKey) => events.emit(CHANGED, { issueKey }).catch(() => {});
export function onChange(fn) {
  let sub;
  let gone = false;
  events.on(CHANGED, fn).then((s) => (gone ? s.unsubscribe() : (sub = s)), () => {});
  return () => {
    gone = true;
    sub?.unsubscribe();
  };
}

// Jira's issue view doesn't show a comment, a status change or a sub-task that an app added until it reloads. So after
// a send, a recorded answer or new sub-tasks, the app reloads it. The panel reloads with it, so the confirmation is
// kept for a few seconds to show again.
const NOTICE = 'aa-notice';
export function refreshIssueView(issueKey, notice = null) {
  try {
    if (notice && issueKey) window.sessionStorage.setItem(NOTICE, JSON.stringify({ issueKey, notice, at: Date.now() }));
  } catch { /* private mode */ }
  try {
    return Promise.resolve(view.refresh?.()).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}
/** The confirmation kept across that reload, once, for this request. */
export function takeNotice(issueKey) {
  try {
    const n = JSON.parse(window.sessionStorage.getItem(NOTICE) ?? 'null');
    if (!n) return null;
    window.sessionStorage.removeItem(NOTICE);
    return n.issueKey === issueKey && Date.now() - n.at < 20000 ? n.notice : null;
  } catch {
    return null;
  }
}

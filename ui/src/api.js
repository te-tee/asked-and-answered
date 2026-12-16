import { invoke, events } from '@forge/bridge';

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

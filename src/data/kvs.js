import { kvs } from '@forge/kvs';

// The app's own key-value storage (Forge KVS), for data too large for a Jira property: other councils' published
// answers. Tests and the sandbox swap in a Map.
let store = kvs;
export const __setKvsForTests = (impl) => (store = impl ?? kvs);
export const kv = {
  get: (k) => store.get(k),
  set: (k, v) => store.set(k, v),
  delete: (k) => store.delete(k),
};

/** A Map with KVS's shape. */
export function memoryKvs() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : undefined),
    set: async (k, v) => void m.set(k, structuredClone(v)),
    delete: async (k) => void m.delete(k),
    _map: m,
  };
}

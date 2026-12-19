import { kv } from './data/kvs.js';
import { buildIndex } from './engine/matcher.js';
import { cleanAnswer, councilId, neighbourRecords, MAX_COUNCILS, MAX_PER_COUNCIL } from './engine/neighbours.js';

// Other councils' published answers, kept in the app's storage. The list of councils is one key; each council's
// answers are split across keys of CHUNK answers (a KVS value holds up to 240 KiB).

const LIST = 'neighbours';
const CHUNK = 800;
const chunkKey = (id, i) => `neighbours-${id}-${i}`;
const userError = (msg) => Object.assign(new Error(msg), { user: true });

export async function listNeighbours() {
  return (await kv.get(LIST)) ?? [];
}

/** Add or replace one council's answers. `answers` come from the browser, so each is checked again here. */
export async function saveNeighbour({ name, answers, demo = false }) {
  const label = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!label) throw userError('Give the council a name.');
  if (!Array.isArray(answers)) throw userError('No answers to save.');
  const clean = answers.slice(0, MAX_PER_COUNCIL).map(cleanAnswer).filter(Boolean);
  if (!clean.length) throw userError('None of the rows had a title, an answer date and an outcome.');
  const id = councilId(label);
  const list = await listNeighbours();
  const old = list.find((c) => c.id === id);
  if (!old && list.length >= MAX_COUNCILS) throw userError(`Up to ${MAX_COUNCILS} councils. Remove one first.`);
  const chunks = Math.ceil(clean.length / CHUNK);
  for (let i = 0; i < chunks; i++) await kv.set(chunkKey(id, i), clean.slice(i * CHUNK, (i + 1) * CHUNK));
  for (let i = chunks; i < (old?.chunks ?? 0); i++) await kv.delete(chunkKey(id, i));
  const newest = clean.reduce((m, a) => (a.answeredAt > m ? a.answeredAt : m), '');
  const entry = { id, name: label, count: clean.length, chunks, newest, importedAt: new Date().toISOString().slice(0, 10), ...(demo ? { demo: true } : {}) };
  await kv.set(LIST, [...list.filter((c) => c.id !== id), entry].sort((a, b) => a.name.localeCompare(b.name)));
  return { saved: entry, dropped: answers.length - clean.length, councils: await listNeighbours() };
}

export async function removeNeighbour(id) {
  const list = await listNeighbours();
  const c = list.find((x) => x.id === id);
  if (!c) return { councils: list };
  for (let i = 0; i < c.chunks; i++) await kv.delete(chunkKey(c.id, i));
  const next = list.filter((x) => x.id !== id);
  await kv.set(LIST, next);
  return { councils: next };
}

/** Removes the councils the demo loader added, and leaves any a team added itself. */
export async function removeDemoNeighbours() {
  for (const c of await listNeighbours()) if (c.demo) await removeNeighbour(c.id);
}

/** One council's answers, or null if it isn't imported. */
export async function loadNeighbour(id) {
  const c = (await listNeighbours()).find((x) => x.id === id);
  if (!c) return null;
  const answers = [];
  for (let i = 0; i < c.chunks; i++) answers.push(...((await kv.get(chunkKey(c.id, i))) ?? []));
  return { id: c.id, name: c.name, answers };
}

export async function loadNeighbours() {
  const list = await listNeighbours();
  const out = [];
  for (const c of list) {
    const answers = [];
    for (let i = 0; i < c.chunks; i++) answers.push(...((await kv.get(chunkKey(c.id, i))) ?? []));
    out.push({ id: c.id, name: c.name, answers });
  }
  return out;
}

/** The project's corpus with other councils' answers added, for matching only; null when there are none. */
export async function withNeighbours(corpus) {
  const councils = await loadNeighbours().catch((e) => (console.warn('neighbours unavailable', e.message), []));
  if (!councils.length) return null;
  const extra = neighbourRecords(councils);
  return { index: buildIndex([...corpus.records, ...extra]), councils: councils.map((c) => c.name), count: extra.length };
}

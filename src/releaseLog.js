import { kv } from './data/kvs.js';
import { logEntry, verifyLog } from './engine/receipt.js';

// The release log: every release receipt's fingerprint, in order, each entry chained to the one before (see
// src/engine/receipt.js). Append-only: nothing here edits or removes an entry. Kept in Forge storage in pages of 200,
// with the newest entry under its own key so appending reads two keys and writes two.

const HEAD = 'release-log-head';
const SIZE = 200;
const pageKey = (n) => `release-log-${Math.floor((n - 1) / SIZE)}`;

/** Add a fingerprint to the log. Returns the new entry. */
export async function appendRelease({ key, root, at }) {
  const prev = (await kv.get(HEAD)) ?? null;
  const entry = logEntry(prev, { key, root, at });
  const page = (await kv.get(pageKey(entry.n))) ?? [];
  if (page.some((e) => e.n === entry.n)) throw new Error('The release log moved on while adding to it. Try again.');
  await kv.set(pageKey(entry.n), [...page, entry]);
  await kv.set(HEAD, entry);
  return entry;
}

/** Every entry, oldest first, and whether the chain holds. */
export async function readReleaseLog() {
  const head = (await kv.get(HEAD)) ?? null;
  if (!head) return { entries: [], ok: true, head: null };
  const entries = [];
  for (let i = 0; i * SIZE < head.n; i++) entries.push(...((await kv.get(`release-log-${i}`)) ?? []));
  const check = verifyLog(entries);
  return { entries, ok: check.ok && entries.length === head.n && entries.at(-1)?.head === head.head, head: head.head, brokenAt: check.brokenAt ?? null };
}

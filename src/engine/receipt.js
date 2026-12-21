import { sha256 } from './sha256.js';

// Proof of release. When an answer is published, what was released is cut into pieces (sentences, and each personal
// detail on its own), each piece is hashed with its own random salt, and the hashes are folded into one Merkle root.
// The root goes into an append-only log, each entry chained to the one before, as Certificate Transparency does.
//
// The disclosure page shows every kept piece with its salt, and only the hash of each removed one. Anyone can then
// rebuild the root from the page alone and find it in the log, which proves the page says what was released, word for
// word, except the pieces marked removed, in the same order. The salt means a short removed piece, such as a name,
// can't be found by hashing guesses. The requester's copy keeps every salt, so they can check the page against the
// answer they were sent. No zero-knowledge circuits: plain hashes anyone can recompute.

export const VERSION = 1;
const LEAF = 'aa-leaf:v1';
const NODE = 'aa-node:v1';
const LOG = 'aa-log:v1';

export const leafHash = (i, salt, text) => sha256(`${LEAF}\n${i}\n${salt}\n${text}`);
const nodeHash = (l, r) => sha256(`${NODE}\n${l}\n${r}`);

/** Merkle levels, leaves first; a lone last node moves up unchanged. */
export function merkleLevels(hashes) {
  if (!hashes.length) return [[sha256(`${NODE}\nempty`)]];
  const levels = [hashes];
  while (levels.at(-1).length > 1) {
    const lv = levels.at(-1);
    const up = [];
    for (let i = 0; i < lv.length; i += 2) up.push(i + 1 < lv.length ? nodeHash(lv[i], lv[i + 1]) : lv[i]);
    levels.push(up);
  }
  return levels;
}
export const merkleRoot = (hashes) => merkleLevels(hashes).at(-1)[0];

export function randomSalt() {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// sentences, with the space after each kept on it, so the pieces join back into the exact text
const SENTENCE = /(?<=[.!?]\s+)(?=\S)|(?<=\n)(?=.)/s;

/**
 * The text cut into pieces: each occurrence of a personal detail on its own, the rest by sentence. Joined back
 * together, the pieces are the text exactly. Cutting details out at the start means they can later be removed from
 * the page one by one, without taking their sentence with them.
 */
export function piecesOf(text, findings = []) {
  const s = String(text ?? '');
  const marks = [];
  for (const f of [...findings].filter((f) => f?.text).sort((a, b) => b.text.length - a.text.length)) {
    for (let at = s.indexOf(f.text); at >= 0; at = s.indexOf(f.text, at + f.text.length)) {
      if (!marks.some((m) => at < m.end && at + f.text.length > m.start)) marks.push({ start: at, end: at + f.text.length, label: f.label ?? 'personal detail' });
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const out = [];
  const kept = (part) => {
    const bits = part.split(SENTENCE).filter(Boolean);
    if (bits.join('') !== part) bits.splice(0, bits.length, part);
    for (const b of bits) if (b) out.push({ text: b });
  };
  let at = 0;
  for (const m of marks) {
    kept(s.slice(at, m.start));
    out.push({ text: s.slice(m.start, m.end), label: m.label });
    at = m.end;
  }
  kept(s.slice(at));
  return out;
}

/**
 * The full receipt for one release, made when it is sent: every piece with its salt. It stays with the request.
 * @param findings  personal details to cut out as pieces of their own
 */
export function makeReceipt({ key, answeredAt = null, text, findings = [], salt = randomSalt }) {
  const leaves = piecesOf(text, findings).map((p, i) => ({ ...p, salt: salt(i) }));
  const root = merkleRoot(leaves.map((l, i) => leafHash(i, l.salt, l.text)));
  return { v: VERSION, key, answeredAt, pieces: leaves.length, root, leaves };
}

/**
 * What the page shows: kept pieces with their salts, and only the hash of each removed one. A piece is removed when it
 * was cut out as a personal detail, or holds one found since (then the whole sentence goes, since a piece can't be
 * split after the fact).
 */
export function reveal(full, findings = []) {
  const leaves = full.leaves.map((l, i) => {
    const hit = l.label ? { label: l.label } : findings.find((f) => f?.text && l.text.includes(f.text));
    return hit ? { removed: true, label: hit.label ?? 'personal detail', hash: leafHash(i, l.salt, l.text) } : { text: l.text, salt: l.salt };
  });
  const { v, key, answeredAt, pieces, root } = full;
  return { v, key, answeredAt, pieces, root, leaves };
}

/** The page's text as the public receipt rebuilds it: kept pieces, and a placeholder for each removed one. */
export const shownText = (rec) => (rec?.leaves ?? []).map((l) => (l.removed ? `[${l.label} removed]` : l.text)).join('');

/**
 * Rebuild the root from a receipt, public or full. ok when it matches the root the receipt claims (and `root`, the
 * log's, when given).
 */
export function verifyReceipt(rec, { root = null } = {}) {
  const leaves = Array.isArray(rec?.leaves) ? rec.leaves : [];
  const hashes = leaves.map((l, i) => (l.removed ? String(l.hash ?? '') : leafHash(i, String(l.salt ?? ''), String(l.text ?? ''))));
  const rebuilt = merkleRoot(hashes);
  const claimed = String(rec?.root ?? '');
  const removed = leaves.filter((l) => l.removed).length;
  const ok = leaves.length === rec?.pieces && rebuilt === claimed && (root == null || rebuilt === root);
  return { ok, root: rebuilt, claimed, pieces: leaves.length, kept: leaves.length - removed, removed, levels: merkleLevels(hashes) };
}

/** The log entry after `prev` (null for the first). */
export function logEntry(prev, { key, root, at }) {
  const n = prev ? prev.n + 1 : 1;
  const before = prev ? prev.head : '0'.repeat(64);
  return { n, key, root, at, prev: before, head: sha256(`${LOG}\n${n}\n${before}\n${key}\n${root}\n${at}`) };
}

/** Whether a run of log entries chains, each to the one before. */
export function verifyLog(entries) {
  let prev = null;
  for (const e of entries) {
    const want = logEntry(prev, e);
    if (e.n !== want.n || e.prev !== want.prev || e.head !== want.head) return { ok: false, brokenAt: e.n };
    prev = e;
  }
  return { ok: true, length: entries.length, head: prev?.head ?? null };
}

export const shortHash = (h) => (h ? `${h.slice(0, 8)}…${h.slice(-4)}` : '');

/** Whether a receipt's own log entry is sound: its chain hash covers this key and root. */
export function verifyEntry(rec) {
  const e = rec?.log;
  if (!e) return { ok: false, missing: true };
  const head = sha256(`${LOG}\n${e.n}\n${e.prev}\n${rec.key}\n${rec.root}\n${e.at}`);
  return { ok: head === e.head, n: e.n, at: e.at, head };
}

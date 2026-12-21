#!/usr/bin/env node
// Checks a disclosure page's proof of release on its own, with Node's built-in SHA-256 and none of the app's code.
//
//   node scripts/verify-receipt.mjs receipt.json                  the page's receipt, copied from its code block
//   node scripts/verify-receipt.mjs receipt.json --root <hex>     also compare with the fingerprint in your reply
//   pbpaste | node scripts/verify-receipt.mjs -                   or read it from standard input
//
// The rules, all plain SHA-256 over UTF-8 text, with "\n" between the parts:
//   piece i       sha256("aa-leaf:v1", i, salt, text)    a removed piece shows only this hash
//   two nodes     sha256("aa-node:v1", left, right)      pairs from the left; a lone last node moves up as it is
//   log entry n   sha256("aa-log:v1", n, previous entry's hash, request key, fingerprint, date)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const h = (...parts) => createHash('sha256').update(parts.join('\n'), 'utf8').digest('hex');

export function check(r, { root = null } = {}) {
  const leaves = Array.isArray(r?.leaves) ? r.leaves : [];
  let level = leaves.map((l, i) => (l.removed ? String(l.hash) : h('aa-leaf:v1', i, l.salt, l.text)));
  if (!level.length) level = [h('aa-node:v1', 'empty')];
  while (level.length > 1) {
    const up = [];
    for (let i = 0; i < level.length; i += 2) up.push(i + 1 < level.length ? h('aa-node:v1', level[i], level[i + 1]) : level[i]);
    level = up;
  }
  const rebuilt = level[0];
  const log = r?.log ? { n: r.log.n, ok: h('aa-log:v1', r.log.n, r.log.prev, r.key, r.root, r.log.at) === r.log.head } : null;
  const ok = leaves.length === r?.pieces && rebuilt === r?.root && (!root || rebuilt === root) && (!log || log.ok);
  return {
    ok,
    rebuilt,
    claimed: r?.root ?? null,
    matchesYours: root ? rebuilt === root : null,
    pieces: leaves.length,
    removed: leaves.filter((l) => l.removed).length,
    log,
    text: leaves.map((l) => (l.removed ? `[${l.label} removed]` : l.text)).join(''),
  };
}

function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  const at = args.indexOf('--root');
  const root = at >= 0 ? String(args[at + 1] ?? '').trim().toLowerCase() : null;
  if (!file) {
    console.error('usage: node scripts/verify-receipt.mjs <receipt.json | -> [--root <fingerprint>]');
    process.exit(2);
  }
  const r = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'));
  const v = check(r, { root });
  console.log(`Request      ${r.key}, answered ${r.answeredAt ?? 'unknown'}`);
  console.log(`Pieces       ${v.pieces}, ${v.removed} removed and shown only as a hash`);
  console.log(`Rebuilt      ${v.rebuilt}`);
  console.log(`On the page  ${v.claimed}  ${v.rebuilt === v.claimed ? 'same' : 'DIFFERENT'}`);
  if (root) console.log(`In my reply  ${root}  ${v.matchesYours ? 'same' : 'DIFFERENT'}`);
  if (v.log) console.log(`Log entry    ${v.log.n}: ${v.log.ok ? 'its chain hash covers this key and fingerprint' : 'DOES NOT cover this key and fingerprint'}`);
  console.log(`\nThe words the fingerprint covers:\n${v.text}\n`);
  console.log(v.ok ? 'OK: the page is word for word what was released, except the pieces marked removed.' : 'NOT OK: the page does not match its fingerprint.');
  process.exit(v.ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

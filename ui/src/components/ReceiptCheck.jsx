import React, { useMemo, useState } from 'react';
import { verifyReceipt, verifyEntry, shortHash } from '@engine/receipt.js';

/**
 * Checks a release receipt in the browser and shows how: every piece of what was released, each one hashed, the hashes
 * folded up to one fingerprint, and whether that fingerprint is the one in the release log. Nothing is fetched.
 * @param receipt  the public receipt, as a disclosure page carries it
 * @param root     a fingerprint to check against (the requester's, or the log's), if there is one
 */
export default function ReceiptCheck({ receipt, root = null, compact = false, title = null }) {
  const [hover, setHover] = useState(null);
  const v = useMemo(() => verifyReceipt(receipt, { root }), [receipt, root]);
  const entry = useMemo(() => (receipt?.log ? verifyEntry(receipt) : null), [receipt]);
  const ok = v.ok && (!entry || entry.ok);
  const leaves = receipt?.leaves ?? [];
  return (
    <div className={`rc card stack${ok ? (title ? ' rc-plain' : ' rc-ok') : ' rc-bad'}`} role="group" aria-label="Proof of release">
      <div className="row-between">
        {title && ok ? (
          <span className="strong">{title}</span>
        ) : (
          <span className="row">
            <span className={`lozenge ${ok ? 'lz-ok' : 'lz-danger'}`}>{ok ? 'Matches' : "Doesn't match"}</span>
            <span className="strong">{!ok ? 'This page has changed since it was released' : receipt?.when === 'published' ? 'Unchanged since it was published' : 'Word for word what was sent'}</span>
          </span>
        )}
        <code title={v.root}>{shortHash(v.root)}</code>
      </div>
      <p className="small muted">
        {v.pieces} {v.pieces === 1 ? 'piece' : 'pieces'}: {v.kept} shown{v.removed ? `, ${v.removed} removed and marked` : ''}.{' '}
        {entry ? (entry.ok ? `Entry ${entry.n} in the release log, logged ${receipt.when === 'published' ? 'when it was published' : 'when it was sent'}.` : 'Its release log entry does not cover this fingerprint.') : 'Not in the release log.'}
        {root && !v.ok && v.root !== root ? ' The fingerprint you have is different.' : ''}
      </p>
      <Tree levels={v.levels} leaves={leaves} ok={ok} hover={hover} setHover={setHover} />
      {!compact && (
        <p className="rc-text">
          {leaves.map((l, i) =>
            l.removed ? (
              <span key={i} className={`rc-removed${hover === i ? ' rc-on' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {l.label} removed
              </span>
            ) : (
              <span key={i} className={`rc-piece${hover === i ? ' rc-on' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {l.text}
              </span>
            ),
          )}
        </p>
      )}
    </div>
  );
}

const GAP = 22;
const ROW = 30;

/** The hashes as a tree: pieces at the bottom, the fingerprint at the top. Decorative; the text above says the same. */
function Tree({ levels, leaves, ok, hover, setHover }) {
  if (!levels?.length) return null;
  const n = levels[0].length;
  const step = Math.max(GAP, 240 / Math.max(1, n));
  const width = Math.max(1, n) * step;
  const height = (levels.length - 1) * ROW + 24;
  const xs = [levels[0].map((_, i) => (i + 0.5) * step)];
  for (let k = 1; k < levels.length; k++) xs.push(levels[k].map((_, j) => (xs[k - 1][2 * j + 1] === undefined ? xs[k - 1][2 * j] : (xs[k - 1][2 * j] + xs[k - 1][2 * j + 1]) / 2)));
  const y = (k) => height - 12 - k * ROW;
  const top = levels.length - 1;
  const lit = new Set();
  if (hover != null) for (let k = 0, i = hover; k <= top; k++, i = Math.floor(i / 2)) lit.add(`${k}:${i}`);
  return (
    <svg className="rc-tree" viewBox={`0 0 ${width} ${height}`} width="100%" height={Math.min(height, 200)} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <pattern id="rc-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" className="rc-hatch-bg" />
          <line x1="0" y1="0" x2="0" y2="4" className="rc-hatch-line" />
        </pattern>
      </defs>
      {levels.slice(1).map((lv, k) =>
        lv.map((_, j) =>
          [2 * j, 2 * j + 1]
            .filter((c) => xs[k][c] !== undefined)
            .map((c) => <line key={`${k}-${j}-${c}`} x1={xs[k][c]} y1={y(k)} x2={xs[k + 1][j]} y2={y(k + 1)} className={`rc-edge${lit.has(`${k}:${c}`) ? ' rc-lit' : ''}`} style={{ animationDelay: `${(k + 1) * 120}ms` }} />),
        ),
      )}
      {levels.map((lv, k) =>
        lv.map((h, i) => {
          const leaf = k === 0;
          const removed = leaf && leaves[i]?.removed;
          const isRoot = k === top;
          const cls = ['rc-node', leaf ? (removed ? 'rc-leaf-removed' : 'rc-leaf') : isRoot ? (ok ? 'rc-root' : 'rc-root-bad') : 'rc-inner', lit.has(`${k}:${i}`) ? 'rc-lit' : ''].join(' ');
          return (
            <g key={`${k}-${i}`} className={cls} style={{ animationDelay: `${k * 120}ms` }} onMouseEnter={leaf ? () => setHover(i) : undefined} onMouseLeave={leaf ? () => setHover(null) : undefined}>
              {leaf ? <rect x={xs[k][i] - 7} y={y(k) - 7} width="14" height="14" rx="3" fill={removed ? 'url(#rc-hatch)' : undefined} /> : <circle cx={xs[k][i]} cy={y(k)} r={isRoot ? 8 : 4} />}
              <title>{leaf ? (removed ? `${leaves[i].label} removed: only its hash is shown` : leaves[i]?.text) : isRoot ? `Fingerprint ${h}` : h}</title>
            </g>
          );
        }),
      )}
    </svg>
  );
}

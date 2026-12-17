import React from 'react';
import { Spark } from './AiCheck.jsx';

const WHERE = { letter: 'letter', summary: 'summary', page: 'page' };

/** The same detail found in several texts (the letter and the summary) is one row. */
export function combine(byText) {
  const out = new Map();
  for (const [where, list] of Object.entries(byText ?? {}))
    for (const f of list ?? []) {
      const prev = out.get(f.text);
      if (prev) prev.where.push(where);
      else out.set(f.text, { ...f, where: [where] });
    }
  return [...out.values()];
}

/**
 * Personal details found, one row each, ticked to be removed. Untick to keep one.
 * @param off  Set of texts the officer chose to keep
 * @param lockPatterns  pattern findings can't be kept (the public disclosure log)
 */
export default function PrivacyFindings({ findings, off, setOff, lockPatterns = false }) {
  const toggle = (t) =>
    setOff((s) => {
      const n = new Set(s);
      n.has(t) ? n.delete(t) : n.add(t);
      return n;
    });
  const several = findings.some((f) => f.where?.length > 1) || new Set(findings.flatMap((f) => f.where ?? [])).size > 1;
  return (
    <ul className="pv-list">
      {findings.map((f) => {
        const locked = lockPatterns && f.by !== 'ai';
        const on = locked || !off.has(f.text);
        return (
          <li key={f.text} className={`pv-item${on ? ' pv-on' : ''}`}>
            <label className="check small">
              <input type="checkbox" checked={on} onChange={() => toggle(f.text)} disabled={locked} aria-label={`Remove ${f.label} ${f.text}`} />
              <span className="pv-kind">{f.label}</span>
              <span className={on ? 'pv-text pv-struck' : 'pv-text'}>{f.text}</span>
              {f.by === 'ai' && <span className="pv-ai" title="Found by the AI check"><Spark size={11} /> AI</span>}
              {several && f.where && <span className="pv-where small subtlest">in the {f.where.map((w) => WHERE[w] ?? w).join(' and ')}</span>}
            </label>
            {f.why && <div className="pv-why small subtlest">{f.why}</div>}
          </li>
        );
      })}
    </ul>
  );
}

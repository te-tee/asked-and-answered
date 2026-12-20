import React, { useMemo, useRef, useState } from 'react';
import { buildIndex, findMatches, prepare } from '@engine/matcher.js';
import Marks from './Marks.jsx';
import { formatDate, num } from '../format.js';

// "Try to stump Barnet": type a question someone might ask a council and see whether Barnet had been asked it before,
// with the app's own matcher over every request in its real log. Read only, in the browser.

const STRONG = new Set(['same', 'partial']);
const EXAMPLES = ['pothole compensation claims', 'agency staff spending', 'parking fines by street'];

export default function StumpBarnet({ log }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const input = useRef(null);
  // the index is built on the first search, not when the city opens
  const index = useRef(null);
  const records = useMemo(
    () => [...log.subjects.flatMap((s) => s.r), ...(log.others ?? [])].map(([received, title], i) => ({ key: `B${i}`, title, text: '', received, open: false, release: { outcome: 'released' } })),
    [log],
  );
  const search = (text) => {
    const words = text.trim();
    if (words.length < 3) {
      setRes(null);
      return;
    }
    index.current ??= buildIndex(records);
    const all = findMatches(index.current, prepare({ key: '__q', title: words, text: '' }), { limit: 60 });
    const hits = all.filter((m) => STRONG.has(m.kind)).sort((a, b) => (a.received < b.received ? -1 : 1));
    const near = hits.length ? null : all[0] ?? null;
    // the same words, but too broad to reuse an answer from ("Housing information")
    const vague = near && near.score >= 0.85 ? all.filter((m) => m.score >= 0.85).length : 0;
    setRes({ q: words, hits, near, vague });
  };
  const submit = (e) => {
    e.preventDefault();
    search(q);
  };
  const tryExample = (x) => {
    setQ(x);
    search(x);
    input.current?.focus();
  };

  return (
    <section className="card stack stump" aria-labelledby="stump-title">
      <div className="stack-xs">
        <h3 id="stump-title" className="section-title">Try to stump Barnet</h3>
        <span className="small muted">Type a question someone might ask a council. The app looks for it in all {num(records.length)} of Barnet's requests.</span>
      </div>
      <form className="row stump-form" onSubmit={submit} role="search">
        <label htmlFor="stump-q" className="sr-only">A question for Barnet</label>
        <input id="stump-q" ref={input} className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: pothole compensation claims" autoComplete="off" maxLength={200} />
        <button type="submit" className="btn btn-primary">Search</button>
      </form>
      {!res && (
        <div className="row small">
          <span className="subtlest">Try</span>
          {EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => tryExample(x)}>{x}</button>)}
        </div>
      )}
      <div aria-live="polite">
        {res && res.hits.length > 0 && (
          <div className="stack-xs">
            <p className="stump-verdict" style={{ margin: 0 }}>
              <span className="strong">Not stumped.</span> Barnet was asked this {res.hits.length === 1 ? 'once' : `${res.hits.length} times`}, first on {formatDate(res.hits[0].received, { year: true })}.
            </p>
            <ul className="stump-hits">
              {res.hits.slice(-3).reverse().map((m) => (
                <li key={m.key}><span className="small subtlest">{formatDate(m.received, { year: true })}</span> <Marks segs={m.titleMarks} text={m.title} /></li>
              ))}
            </ul>
            {res.hits.length > 3 && <span className="small subtlest">The latest three. Matches are suggestions, as in the app.</span>}
          </div>
        )}
        {res && !res.hits.length && res.vague > 0 && (
          <p className="stump-verdict" style={{ margin: 0 }}>
            <span className="strong">Asked in those words before, but too vague to reuse.</span> "{res.near.title}" came in {res.vague === 1 ? 'once' : `at least ${res.vague} times`}, last on {formatDate(res.near.received, { year: true })}. A title that broad could mean anything, so the app doesn't call it answered.
          </p>
        )}
        {res && !res.hits.length && !res.vague && (
          <p className="stump-verdict" style={{ margin: 0 }}>
            <span className="strong">You stumped Barnet.</span> Nothing like it in {num(records.length)} requests.
            {res.near && <span className="small muted"> The closest: "{res.near.title}" ({formatDate(res.near.received, { year: true })}).</span>}
          </p>
        )}
      </div>
    </section>
  );
}

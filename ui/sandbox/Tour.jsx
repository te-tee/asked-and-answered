import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { site } from './site.js';
import { nav } from './nav.js';

// The judge tour: each step opens its page, brings the part it talks about into view, lights it and dims the rest.
// The card stays in one corner so Next is always in the same place. Some steps ask the judge to press the real button and move on by themselves when it works. The
// dimming never blocks a click: the whole app stays usable while the tour is open.

const PAD = 8;
const EDGE = 24;
const SETTLE_MS = 900;
const FIND_MS = 6000;

const visible = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
/** A target: a selector, optionally the one whose text includes `text`, optionally widened to its `closest` box. */
function find(t) {
  if (!t) return null;
  const all = [...document.querySelectorAll(t.sel)].filter(visible);
  // with text, the innermost element that holds it, not the page around it
  const el = t.text ? all.filter((e) => e.textContent.includes(t.text)).sort((a, b) => a.textContent.length - b.textContent.length)[0] : all[0];
  if (!el) return null;
  return t.closest ? el.closest(t.closest) ?? el : el;
}
const exists = (t) => () => !!find(t);

function steps() {
  const h = site.hero;
  return [
    // the desk
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: '.desk-hero-main' },
      title: 'Most requests were answered before', text: '17 of the 22 open requests can reuse an answer the council already gave. That is the whole point: nobody answers the same question twice from scratch.' },
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: '.desk-hero-cta button' },
      title: 'Draft them all at once', text: 'Press "Draft all 6".', act: { until: exists({ sel: '[aria-label="Draft all ready requests"]' }) } },
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: '[aria-label="Draft all ready requests"]' }, keep: true,
      title: 'Every draft from its earlier answer', text: 'Each one reuses what was sent before and is checked for personal details. Nothing reaches a requester until an officer sends it.' },
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: 'h2', text: 'Publish next', closest: 'section' },
      title: 'Asked three times, never published', text: 'Pothole compensation keeps coming back. One press puts the answer on the disclosure log, so the next person finds it before they ask.' },
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: '[aria-labelledby="likely-title"]' }, optional: true,
      title: 'What comes back every winter', text: 'Fly-tipping figures were asked at this time in each of the last two years. Tested on two real councils’ logs, picks like this came back 2.5 times as often as others.' },
    // a request
    { chapter: 'A request', page: { kind: 'issue', key: h.consultants }, target: { sel: '.verdict' },
      title: 'Known before anyone reads it', text: `${h.consultants} asks what an earlier request already got. The AI check ticks off each thing it asks against the earlier answer.` },
    { chapter: 'A request', page: { kind: 'issue', key: h.consultants }, target: { sel: '.verdict button', text: 'Draft answer' },
      title: 'Draft from the earlier answer', text: 'Press "Draft answer from FOI-5".', act: { until: exists({ sel: 'section[aria-label="Draft response"]' }) } },
    { chapter: 'A request', page: { kind: 'issue', key: h.consultants }, target: { sel: 'section[aria-label="Draft response"]' }, keep: true,
      title: 'A letter in the law’s own terms', text: 'It points to what was released and cites the rule. Press Send to see the privacy check stop a staff name, phone and email first.' },
    { chapter: 'A request', page: { kind: 'issue', key: h.cyber }, target: { sel: '.verdict' },
      title: 'Twelve requests, one answer', text: `${h.cyber} is one of twelve near-identical requests from a campaign. Fill in the new year once and all twelve get the answer.` },
    { chapter: 'A request', page: { kind: 'issue', key: h.cyber }, target: { sel: '*', text: 'How other councils answered', closest: 'section, .card' }, optional: true,
      title: 'How the neighbours answered', text: 'The same round-robin reached other councils. Their published answers show what they released or refused, as guidance.' },
    // the year
    { chapter: 'The year', page: { kind: 'desk' }, tab: 'map', target: { sel: '.map-hero' },
      title: 'A year of repeats', text: '31 of 82 requests had already been answered the day they arrived. In Barnet’s real log, about a third; in Camden’s, a fifth.' },
    { chapter: 'The year', page: { kind: 'desk' }, tab: 'map', target: { sel: '.seg-btn', text: 'City' },
      title: 'See it as a city', text: 'Press "City".', act: { until: exists({ sel: '.city-frame' }) } },
    { chapter: 'The year', page: { kind: 'desk' }, tab: 'map', target: { sel: '.seg-btn', text: 'Barnet' }, keep: true,
      title: 'Now a real council', text: 'Press "Barnet’s real log": 9,049 real requests.', act: { until: exists({ sel: '.city-stat-label', text: 'Barnet' }) } },
    { chapter: 'The year', page: { kind: 'desk' }, tab: 'map', target: { sel: '.city-frame' }, keep: true,
      title: 'Every tower is a subject', text: 'Height is how often it was asked; green is how much matched an earlier answer. Click a tower to fly to it. On your own requests, its panel publishes the answer once.' },
    // deadlines
    { chapter: 'Deadlines', page: { kind: 'desk' }, tab: 'compliance', target: { sel: '.cmp-rate', closest: 'section, .card, div[class*="cmp-hero"]' },
      title: 'Rated with the regulator’s bands', text: 'The share answered within 20 working days, rated Good, Adequate or Unsatisfactory as in the ICO’s toolkit.' },
    { chapter: 'Deadlines', page: { kind: 'desk' }, tab: 'compliance', target: { sel: '*', text: 'This week', closest: '.card, section' }, optional: true,
      title: 'The two that decide it', text: 'Answer these on time and the council stays Adequate. Bank holidays are on the strip below.' },
    // the portal
    { chapter: 'The public', page: { kind: 'portal' }, target: { sel: 'input.input-lg' },
      title: 'Before they even ask', text: 'Type "parking fines 2025". Published answers appear as the requester types, and many never need to send a request.' },
    // rovo
    { chapter: 'Rovo', page: { kind: 'rovo' }, target: { sel: '.sb-starters' },
      title: 'Ask the Records Officer', text: 'The Rovo agent has answered "Are we on track?" above. Press any question here: it reads the same deadlines and earlier answers, and saves nothing until you say yes. The same tools are an MCP server.' },
    // your log
    { chapter: 'Your own log', page: { kind: 'desk' }, tab: 'map', target: { sel: 'section[aria-label="Try it on your own log"]' },
      title: 'Try it on your own log', text: 'Drop in any council’s CSV export, or press "Use a sample log". The file never leaves the page.' },
  ];
}

const CHAPTERS = (list) => [...new Set(list.map((s) => s.chapter))].map((c) => ({ name: c, first: list.findIndex((s) => s.chapter === c), count: list.filter((s) => s.chapter === c).length }));

/**
 * Where the card goes: always the same corner, bottom right, so Next stays under the judge's hand. Only when the lit
 * part would sit under the card does it move to the bottom left.
 */
function dock(r, cw, ch, vw, vh) {
  const right = { x: vw - cw - EDGE, y: vh - ch - EDGE, side: 'right' };
  const left = { x: EDGE, y: vh - ch - EDGE, side: 'left' };
  const under = (p) => !!r && r.left < p.x + cw + 12 && r.right > p.x - 12 && r.top < p.y + ch + 12 && r.bottom > p.y - 12;
  if (!under(right)) return right;
  if (!under(left)) return left;
  return right;
}
/**
 * Bring a target into the space above the card in one jump, so the card never covers it: centred there if it fits,
 * else centred on the screen, else from its top. A target already in that space stays put.
 */
function bringIntoView(el, cardH) {
  if (el.closest('.sb-modal-backdrop')) {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    return;
  }
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const top = 72;
  const bottom = vh - cardH - EDGE - 16;
  let want;
  if (r.height <= bottom - top) {
    if (r.top >= top && r.bottom <= bottom) return;
    want = top + (bottom - top - r.height) / 2;
  } else if (r.height <= vh - top - 16) {
    if (r.top >= top && r.bottom <= vh - 16) return;
    want = top + (vh - top - 16 - r.height) / 2;
  } else {
    want = top;
  }
  window.scrollBy({ top: r.top - want, behavior: 'instant' });
}
const same = (a, b) => !!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
const box = (r) => ({ top: r.top, left: r.left, width: r.width, height: r.height, right: r.right, bottom: r.bottom });

export default function Tour({ onClose }) {
  const list = useRef(steps()).current;
  const [i, setI] = useState(-1); // -1 is the welcome card, list.length the last one
  const [rect, setRect] = useState(null);
  const [card, setCard] = useState(null);
  const [lost, setLost] = useState(false);
  const [placed, setPlaced] = useState(false); // the card glides between corners, but doesn't fly in from (0, 0)
  const [glide, setGlide] = useState(false); // the light glides once to each new target, then follows it exactly
  const cardRef = useRef(null);
  const target = useRef(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const s = i >= 0 && i < list.length ? list[i] : null;

  const go = useCallback((want) => {
    let n = want;
    // going back onto a step that needs an earlier press (an open dialog), go back to the press itself
    if (n < i) while (n > 0 && list[n]?.keep) n -= 1;
    const next = list[n];
    // on the same page the light glides from the last target to the next; on a new page it starts from the middle
    const cur = list[i];
    if (!cur || !next || next.keep || JSON.stringify(cur.page) !== JSON.stringify(next.page) || cur.tab !== next.tab) setRect(null);
    setLost(false);
    target.current = null;
    setI(n);
    if (!next || next.keep) return;
    try { window.sessionStorage.setItem('aa-desk-tab', next.tab ?? 'desk'); } catch { /* private mode */ }
    nav.set(next.page);
    window.dispatchEvent(new CustomEvent('aa-desk-tab', { detail: next.tab ?? 'desk' }));
  }, [list, i]);

  // find the target once the page has drawn it and bring it into view at once; light it only when it has stopped
  // moving, so the light goes straight there instead of chasing a scrolling page; then follow it exactly
  useEffect(() => {
    if (!s) {
      setRect(null);
      return undefined;
    }
    let raf = 0;
    let alive = true;
    let timer = 0;
    const t0 = performance.now();
    let found = 0;
    let last = null;
    let still = 0;
    let lit = false;
    const tick = () => {
      if (!alive) return;
      const el = find(s.target);
      if (!el) {
        if (performance.now() - t0 > FIND_MS) {
          if (s.optional) return go(i + 1);
          setLost(true);
          setRect(null);
        }
        raf = requestAnimationFrame(tick);
        return;
      }
      target.current = el;
      if (!found) found = performance.now();
      let r = el.getBoundingClientRect();
      still = same(last, r) ? still + 1 : 0;
      last = box(r);
      if (!lit) {
        // wait until the page has stopped shifting, then jump it and move the light in the same frame
        if (still >= 8 || performance.now() - found > SETTLE_MS) {
          bringIntoView(el, cardRef.current?.offsetHeight ?? 240);
          r = el.getBoundingClientRect();
          last = box(r);
          lit = true;
          setGlide(!reduced);
          setRect(box(r));
          timer = setTimeout(() => alive && setGlide(false), 380);
        }
      } else {
        setRect((old) => (same(old, r) ? old : box(r)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  // a step that asks for a press moves on by itself once the press has worked
  useEffect(() => {
    if (!s?.act) return undefined;
    const id = setInterval(() => {
      if (s.act.until()) {
        clearInterval(id);
        setTimeout(() => go(i + 1), 450);
      }
    }, 150);
    return () => clearInterval(id);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const cw = el.offsetWidth;
    const ch = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (i < 0 || i >= list.length) {
      setCard({ x: (vw - cw) / 2, y: Math.max(12, (vh - ch) / 2), side: 'centre' });
      return;
    }
    const r = rect && { top: rect.top - PAD, left: rect.left - PAD, right: rect.right + PAD, bottom: rect.bottom + PAD };
    const next = dock(r, cw, ch, vw, vh);
    setCard((old) => (old && old.x === next.x && old.y === next.y ? old : next));
  }, [rect, i, lost]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (card && !placed) requestAnimationFrame(() => setPlaced(true));
  }, [card, placed]);

  // room below the page, so the last part of a page can still be brought above the card
  useEffect(() => {
    document.documentElement.classList.add('touring');
    return () => document.documentElement.classList.remove('touring');
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && i < list.length) go(i + 1);
      else if (e.key === 'ArrowLeft' && i > 0) go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, go, onClose, list.length]);

  const chapters = CHAPTERS(list);
  const chapter = s ? chapters.find((c) => c.name === s.chapter) : null;
  const welcome = i < 0;
  const done = i >= list.length;
  const spot = s && rect ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : null;

  return (
    <>
      <div className={`tour-dim${spot ? ' tour-dim-hole' : ''}${glide ? ' tour-dim-glide' : ''}${welcome || done ? ' tour-dim-full' : ''}`} aria-hidden="true"
        style={spot ? { top: spot.top, left: spot.left, width: spot.width, height: spot.height } : undefined}>
        {spot && s?.act && <span className="tour-pulse" />}
      </div>
      <div ref={cardRef} className={`tour-card${placed ? ' tour-glide' : ''}`} role="dialog" aria-label="Guided tour" aria-live="polite"
        style={card ? { transform: `translate(${card.x}px, ${card.y}px)` } : { visibility: 'hidden' }}>
        {welcome ? (
          <div className="tour-body">
            <div className="row-between"><span className="tour-kicker">Guided tour · about 3 minutes</span><button type="button" className="tour-x" aria-label="Close the tour" onClick={onClose}>✕</button></div>
            <div className="tour-title">See Asked &amp; Answered at work</div>
            <p>A fictional council’s records team, running the app’s real code. The tour lights up one thing at a time and asks you to press the real buttons.</p>
            <ol className="tour-chapters">
              {chapters.map((c, n) => (
                <li key={c.name}><button type="button" onClick={() => go(c.first)}><span className="tour-ch-n">{n + 1}</span>{c.name}<span className="tour-ch-c">{c.count} {c.count === 1 ? 'step' : 'steps'}</span></button></li>
              ))}
            </ol>
            <div className="row-between"><button type="button" className="tour-link" onClick={onClose}>Explore on my own</button><button type="button" className="btn btn-sm tour-next" onClick={() => go(0)} autoFocus>Start the tour</button></div>
          </div>
        ) : done ? (
          <div className="tour-body">
            <div className="row-between"><span className="tour-kicker">That’s the tour</span><button type="button" className="tour-x" aria-label="Close the tour" onClick={onClose}>✕</button></div>
            <div className="tour-title">Nothing answered twice from scratch</div>
            <p>Everything you saw runs the same code as the Forge app. Reset at the top right puts the demo back as it was.</p>
            <div className="row-between"><button type="button" className="tour-link" onClick={() => go(-1)}>Pick a chapter</button><button type="button" className="btn btn-sm tour-next" onClick={onClose} autoFocus>Explore</button></div>
          </div>
        ) : (
          <div className="tour-body">
            <div className="row-between">
              <span className="tour-kicker">{chapter.name} · {i - chapter.first + 1} of {chapter.count}</span>
              <button type="button" className="tour-x" aria-label="Close the tour" onClick={onClose}>✕</button>
            </div>
            <div className="tour-title">{s.title}</div>
            <p>{s.text}</p>
            {s.act && <p className="tour-try">Try it. The tour moves on when it works.</p>}
            {lost && <p className="tour-try">This part isn’t on the screen. Press Next to carry on.</p>}
            <div className="tour-progress" aria-hidden="true"><i style={{ width: `${((i + 1) / list.length) * 100}%` }} /></div>
            <div className="row-between">
              <span className="small tour-count">{i + 1} / {list.length}</span>
              <span className="row" style={{ gap: 6 }}>
                {i > 0 && <button type="button" className="btn btn-sm tour-back" onClick={() => go(i - 1)}>Back</button>}
                <button type="button" className="btn btn-sm tour-next" onClick={() => go(i + 1)}>{s.act ? 'Skip' : i === list.length - 1 ? 'Finish' : 'Next'}</button>
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

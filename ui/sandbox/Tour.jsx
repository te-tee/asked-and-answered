import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { site } from './site.js';
import { nav } from './nav.js';

// The judge tour: each step opens its page, brings the part it talks about into view, lights it and dims the rest.
// The card stays in one corner so Next is always in the same place. Some steps ask the judge to press the real button,
// then light what it did and wait for Next. The
// dimming never blocks a click: the whole app stays usable while the tour is open.

const PAD = 8;
const EDGE = 24;
const SETTLE_MS = 900;
const FIND_MS = 6000;
const GONE_MS = 1500; // a lit part that disappears for this long is really gone, not redrawing
const ELSE_MS = 3500;
const MOVE_ON_MS = 6000; // time to read what Send did before the tour carries on

const visible = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
/**
 * A target: a selector, optionally the one whose text includes `text`, optionally widened to its `closest` box.
 * With `to`, everything from the last match down to that part, lit as one: the newest answer and the questions under it.
 */
function find(t) {
  if (!t) return null;
  if (t.to) {
    const from = [...document.querySelectorAll(t.sel)].filter(visible).at(-1);
    const to = find({ sel: t.to });
    if (!from || !to) return null;
    const rect = () => {
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const left = Math.min(a.left, b.left);
      return new DOMRect(left, a.top, Math.max(a.right, b.right) - left, b.bottom - a.top);
    };
    return { is: from, getBoundingClientRect: rect, closest: (x) => from.closest(x) };
  }
  const all = [...document.querySelectorAll(t.sel)].filter(visible);
  // with text, the innermost element that holds it, not the page around it
  const el = t.text ? all.filter((e) => e.textContent.includes(t.text)).sort((a, b) => a.textContent.length - b.textContent.length)[0] : all[0];
  if (!el) return null;
  return t.closest ? el.closest(t.closest) ?? el : el;
}
const exists = (t) => () => !!find(t);
/** The request on screen has been answered: its summary starts with the date, not "Answered before". */
const answered = () => /^Answered \d/.test(find({ sel: '.verdict-title' })?.textContent ?? '');
/** The app shows the page a step is about. The judge can click anywhere, so a step must not read another page. */
const onPage = (page) => nav.page.kind === page.kind && (!page.key || nav.page.key === page.key);
const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable="true"]');

// A step that rests on an earlier press (keep) says how to redo it in `ensure`: when the judge skipped that press, the
// step makes it itself before it looks for its target.
// A step that asks for a press waits until it works, then shows what it did: `after` lights the result and says what
// happened, and the judge moves on with Next. Without `after`, the press itself is the way on (it opens a page).
// `finish` is the work done to the end (the letter sent, the drafts saved): the step says so, whether the judge just did
// it or comes back to it later, and never asks for a press that is no longer there.
function steps() {
  const h = site.hero;
  // its label can be outside the picture (zoomed, turned, a narrow window), and still opens it
  const openCyber = () => [...document.querySelectorAll('.city-label')].find((e) => e.textContent.includes('Cyber'))?.click();
  const cyberOpen = exists({ sel: '.city-detail', text: 'Cyber' });
  return [
    // a real council's log, as a city: the picture of the problem
    { chapter: 'A real council', page: { kind: 'desk' }, tab: 'map', target: { sel: '.seg-btn', text: 'Barnet' },
      title: 'A real council, as a city', text: 'This is how a council’s own log looks to the app. Press "Barnet’s real log" to load 9,049 real requests from the London Borough of Barnet.', act: { until: exists({ sel: '.city-stat-label', text: 'Barnet' }) },
      after: { target: { sel: '.city-stage' }, title: 'Barnet’s real log', text: 'Each tower is a subject Barnet was asked about more than once. A floor is green when that request matched an earlier answer the day it arrived. Press "Play the years" to watch them arrive, then Next.' } },
    // from a tower into the work
    { chapter: 'Into the work', page: { kind: 'desk' }, tab: 'map', source: 'project', target: { sel: '.city-label', text: 'Cyber' },
      title: 'Our council: start from a tower', text: 'Now the demo council, Wrenmouth, where you can do the work. Its tallest tower is cyber attacks: 16 requests, 12 answered before. Click its label, or the tower.', else: { sel: '.city-stage' }, act: { until: cyberOpen }, reset: () => {
        find({ sel: '.city-detail button', text: 'Close' })?.click();
        find({ sel: '.city-tools button', text: 'Reset view' })?.click();
      } },
    // if the tower wasn't clicked (Skip), the step clicks it itself, so what it points at is there
    { chapter: 'Into the work', page: { kind: 'desk' }, tab: 'map', source: 'project', keep: true, target: { sel: '.city-next' },
      ensure: { ok: cyberOpen, run: openCyber },
      title: 'The one still to answer', text: `${h.cyber} is still open, sent by twelve journalists in one week. Press "Answer ${h.cyber}" to open it.`, act: { until: () => onPage({ kind: 'issue', key: h.cyber }) && !!find({ sel: '.verdict' }) },
      finish: { until: () => cyberOpen() && !find({ sel: '.city-next' }), target: { sel: '.city-detail' }, title: 'Nothing left to answer here', text: `You’ve already answered ${h.cyber}, so this tower has no open request. Its answer is the one the next person’s request will match.` } },
    { chapter: 'Into the work', page: { kind: 'issue', key: h.cyber }, target: { sel: '.verdict .ai-check' },
      title: `${h.cyber}: only what’s new is left`, text: `You’re on ${h.cyber} now. 2 of its 4 parts were answered before. Press "Ask the teams for the 2 new parts".`, act: { until: exists({ sel: '.new-parts-list' }) },
      after: { target: { sel: '.new-parts-list', closest: '.new-parts' }, title: 'Two sub-tasks, not new requests', text: `Each new part is now a sub-task of ${h.cyber} for the team that holds it, due before the legal date. When they reply, the draft from the earlier answer leaves gaps for exactly these two.` },
      finish: { until: answered, target: { sel: '.verdict' }, title: `${h.cyber} is answered`, text: 'The letter is sent and the answer is on record, so the next request about it will match this one.' } },
    { chapter: 'Into the work', page: { kind: 'issue', key: h.consultants }, target: { sel: '.verdict' },
      title: `${h.consultants}: answered before, in full`, text: `A different request now: ${h.consultants}. All 5 of its parts were answered before, so the letter can be drafted now. Press the blue "Draft answer" button.`, act: { until: exists({ sel: '.draft' }) },
      after: { target: { sel: '.draft' }, title: `The reply to ${h.consultants}`, text: 'Written from the earlier answer, to this requester, with this reference. Under it, press "Use the demo’s file" to see a hidden sheet stopped. Nothing is sent until an officer presses Send.' },
      finish: { until: answered, target: { sel: '.verdict' }, title: 'Sent and recorded', text: `${h.consultants} is answered and on record. The next person who asks the same thing will match this answer.` } },
    { chapter: 'The desk', page: { kind: 'desk' }, tab: 'desk', target: { sel: '.desk-hero' },
      title: 'The rest of the pile', text: 'Most of the open requests can reuse an answer the council already gave. Press the blue "Draft all" button.', act: { until: exists({ sel: '[aria-label="Draft all ready requests"]' }) },
      after: { target: { sel: '.batch' }, title: 'One draft per earlier answer', text: 'A round-robin’s draft covers every request sent with it. Save keeps them as internal notes on each request: the requesters see nothing until an officer sends.' },
      finish: { until: exists({ sel: '.desk-hero .pill-ok', text: 'Drafts saved' }), target: { sel: '.desk-hero' }, title: 'Saved, not sent', text: 'Each draft is now an internal note on its request, ready for an officer to check and send. The requesters have seen nothing.' } },
    // the portal and Rovo
    { chapter: 'The public', page: { kind: 'portal' }, target: { sel: '.portal' },
      title: 'Before they even ask', text: 'This is the request form the public sees. Type "parking fines 2025".', act: { until: exists({ sel: '.portal-answer' }) },
      after: { target: { sel: '.portal' }, title: 'Answered as they type', text: 'Published answers appear before anything is sent. An answer for another year says it doesn’t cover 2025. "This answers my question" ends it without a request.' } },
    // rovo
    { chapter: 'Rovo', page: { kind: 'rovo' }, target: { sel: '.sb-starters' },
      title: 'Ask the Records Officer', text: 'The Rovo agent has answered "Are we on track?" above. Press any question here.', act: { until: () => document.querySelectorAll('.sb-turn .sb-bubble.grow').length > 1 },
      after: { target: { sel: '.sb-turn', to: '.sb-composer' }, title: 'Answered from your own desk', text: 'It reads the same deadlines and earlier answers as the desk, and saves nothing until you say yes. The same tools are an MCP server. Ask another below the answer, or press Finish.' } },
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
  const [stage, setStage] = useState(0); // 0 asks for the press, 1 shows what it did, 2 the work is finished
  const [moving, setMoving] = useState(false); // finished just now, by the judge: carry on without a press
  const [run, setRun] = useState(0); // counts every start of a step, so "Take me back" can start the same one again
  const [size, setSize] = useState(0); // the window changed size: place the card again
  const cardRef = useRef(null);
  const target = useRef(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const s = i >= 0 && i < list.length ? list[i] : null;
  const result = stage === 2 ? s?.finish : stage === 1 ? s?.after : null;
  const showing = result ? { ...s, ...result, act: null } : s;

  const go = useCallback((want) => {
    let n = want;
    // going back onto a step that needs an earlier press (an open dialog), go back to the press itself
    if (n < i) while (n > 0 && list[n]?.keep) n -= 1;
    const next = list[n];
    // on the same page the light glides from the last target to the next; on a new page it starts from the middle
    const cur = list[i];
    // a kept step whose earlier press didn't happen (Skip) opens its page afresh and makes the press itself
    const stay = next?.keep && (!next.ensure || next.ensure.ok());
    if (!cur || !next || stay || JSON.stringify(cur.page) !== JSON.stringify(next.page) || cur.tab !== next.tab) setRect(null);
    setLost(false);
    setStage(0);
    setMoving(false);
    target.current = null;
    setI(n);
    setRun((x) => x + 1);
    if (!next || stay) return;
    // a dialog the judge opened would stay on top of the next page
    if (nav.modal) nav.closeModal();
    next.reset?.();
    try { window.sessionStorage.setItem('aa-desk-tab', next.tab ?? 'desk'); } catch { /* private mode */ }
    nav.set(next.page);
    window.dispatchEvent(new CustomEvent('aa-desk-tab', { detail: next.tab ?? 'desk' }));
    if (next.source) window.dispatchEvent(new CustomEvent('aa-map-source', { detail: next.source }));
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
    let tried = 0;
    let seen = 0; // when the target was last on the page
    const tick = () => {
      if (!alive) return;
      if (!stage && onPage(s.page) && s.ensure && !s.ensure.ok() && performance.now() - tried > 700) {
        tried = performance.now();
        s.ensure.run();
      }
      // `else` is the wider part to light when the small one can't be shown, as a tower's label in a narrow window
      const el = onPage(s.page) ? find(showing.target) ?? (performance.now() - t0 > ELSE_MS ? find(showing.else) : null) : null;
      if (!el) {
        const gone = performance.now() - (seen || t0);
        // the judge went to another page or closed what was lit: don't light an empty spot
        if (gone > (seen ? 300 : 900)) {
          setRect(null);
          lit = false;
          found = 0;
          last = null;
        }
        if (gone > (seen || !onPage(s.page) ? GONE_MS : FIND_MS)) {
          // closed on the same page (Cancel, a draft kept as a note): the step can be asked again
          if (stage === 1 && onPage(s.page) && s.act && !s.act.until()) return setStage(0);
          setLost(true);
          setRect(null);
        }
        raf = requestAnimationFrame(tick);
        return;
      }
      seen = performance.now();
      setLost(false);
      // a newer answer took its place: bring that one into view, from its start
      if (target.current?.is && target.current.is !== el.is) {
        found = 0;
        last = null;
        still = 0;
        lit = false;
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
  }, [i, stage, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // a step that asks for a press moves on by itself once the press has worked
  useEffect(() => {
    if (!s?.act || stage === 2) return undefined;
    let finished = 0;
    let worked = 0;
    const id = setInterval(() => {
      const here = onPage(s.page);
      // twice in a row, so a page that is only just being replaced doesn't count
      finished = here && s.finish?.until() ? finished + 1 : 0;
      if (finished >= 2) {
        setMoving(stage === 1);
        setStage(2);
        return;
      }
      if (stage) return;
      worked = (here || !s.after) && s.act.until() ? worked + 1 : 0;
      // show what the press did; only a press that opens another page moves on by itself
      if (worked === 4) (s.after ? setStage(1) : go(i + 1));
    }, 150);
    return () => clearInterval(id);
  }, [i, stage, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // the judge finished the work: give them time to read what happened, then carry on. Any click or key in the app
  // means they are looking around, so the tour waits for Next instead.
  useEffect(() => {
    if (!moving) return undefined;
    const stop = (e) => !cardRef.current?.contains(e.target) && setMoving(false);
    const id = setTimeout(() => go(i + 1), MOVE_ON_MS);
    window.addEventListener('pointerdown', stop);
    window.addEventListener('keydown', stop);
    window.addEventListener('wheel', stop, { passive: true });
    return () => {
      clearTimeout(id);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
      window.removeEventListener('wheel', stop);
    };
  }, [moving]); // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [rect, i, lost, stage, moving, size]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (card && !placed) requestAnimationFrame(() => setPlaced(true));
  }, [card, placed]);

  useEffect(() => {
    const onSize = () => setSize((n) => n + 1);
    window.addEventListener('resize', onSize);
    return () => window.removeEventListener('resize', onSize);
  }, []);

  // room below the page, so the last part of a page can still be brought above the card
  useEffect(() => {
    document.documentElement.classList.add('touring');
    return () => document.documentElement.classList.remove('touring');
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      // arrows move the cursor in the letter, not the tour; Escape closes an open dialog first
      if (typing(e.target) || (e.key === 'Escape' && nav.modal)) return;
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
        {spot && showing?.act && <span className="tour-pulse" />}
      </div>
      <div ref={cardRef} className={`tour-card${placed ? ' tour-glide' : ''}`} role="dialog" aria-label="Guided tour" aria-live="polite"
        style={card ? { transform: `translate(${card.x}px, ${card.y}px)` } : { visibility: 'hidden' }}>
        {welcome ? (
          <div className="tour-body">
            <div className="row-between"><span className="tour-kicker">Guided tour · about 3 minutes</span><button type="button" className="tour-x" aria-label="Close the tour" onClick={onClose}>✕</button></div>
            <div className="tour-title">See Asked &amp; Answered at work</div>
            <p>A real council’s log first, then a fictional council’s records team running the app’s real code. The tour lights up one thing at a time and asks you to press the real buttons.</p>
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
            {result && <span className="tour-done">Done</span>}
            <div className="tour-title">{showing.title}</div>
            <p>{showing.text}</p>
            {moving && <p className="tour-try">The tour carries on in a few seconds.</p>}
            {showing.act && !lost && <p className="tour-try">Try it. The tour moves on when it works.</p>}
            {lost && <p className="tour-try">This part isn’t on the screen. <button type="button" className="tour-link" onClick={() => go(i)}>Take me back to it</button></p>}
            <div className="tour-progress" aria-hidden="true"><i style={{ width: `${((i + 1) / list.length) * 100}%` }} /></div>
            <div className="row-between">
              <span className="small tour-count">{i + 1} / {list.length}</span>
              <span className="row" style={{ gap: 6 }}>
                {i > 0 && <button type="button" className="btn btn-sm tour-back" onClick={() => go(i - 1)}>Back</button>}
                <button type="button" className="btn btn-sm tour-next" onClick={() => go(i + 1)}>{showing.act && !lost ? 'Skip' : i === list.length - 1 ? 'Finish' : 'Next'}</button>
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

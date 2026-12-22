import React, { useEffect, useRef, useState } from 'react';
import { createCity } from './cityScene.js';
import { plural } from '../format.js';

// where a label may stand: the length of its stem, and how far along the label (0 to 1) the stem meets it. Straight
// above the tower first; to one side when something is in the way there.
const SPOTS = [0.5, 0.94, 0.06].flatMap((along) => [22, 46, 70].map((stem) => ({ stem, along })));
const SETTLE = 450; // ms a label stays shown or hidden before it may change again
const short = (s, n = 34) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * The 3D canvas with its labels and controls. Loaded on its own, with three.js.
 * @param towers     [{ x, z, n, lit, title }] from the city layout
 * @param districts  [{ name, x, z, w, d, towers, small }]
 * @param featured   tower indexes that get a label, most important first
 */
export default function CityStage({ towers, districts, featured, selected, onPick, onFailed, precision = null, onTime }) {
  const host = useRef(null);
  const tip = useRef(null);
  const tLabels = useRef(new Map());
  const dLabels = useRef([]);
  const city = useRef(null);
  const sel = useRef(selected);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [built, setBuilt] = useState(0); // times the city had to be built again after the browser dropped its graphics
  const timeCb = useRef(onTime);
  timeCb.current = onTime;
  sel.current = selected;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const L = { last: performance.now(), looked: -1e9, taken: [], memo: new WeakMap() }; // what the labels remember between frames
    let c;
    try {
      c = createCity(host.current, { towers, districts, precision }, {
        reduced,
        onLost: () => {
          setPlaying(false);
          timeCb.current?.(null);
          if (built < 3) setBuilt(built + 1);
          else onFailed();
        },
        onTime: (day) => {
          if (day == null) setPlaying(false);
          timeCb.current?.(day);
        },
        onPick: (i) => onPick(i),
        onHover: (i, x, y) => {
          const el = tip.current;
          if (!el) return;
          if (i == null) {
            el.hidden = true;
            return;
          }
          const t = towers[i];
          const r = host.current.getBoundingClientRect();
          el.hidden = false;
          el.querySelector('.city-tip-title').textContent = t.title;
          el.querySelector('.city-tip-meta').textContent = `${plural(t.n, 'request')}, ${t.lit} matched an earlier answer`;
          el.style.transform = `translate(${Math.min(x - r.left + 14, r.width - 260)}px, ${Math.max(0, y - r.top - 58)}px)`;
        },
        onFrame: (project, now) => {
          // The districts' names first, each on its own kerb, then the tower labels, most important first, which can
          // move out of the way. A label keeps the stem it has while that still fits, and one that changes its mind waits
          // a moment first, so nothing blinks as the city turns.
          const dt = Math.min(0.05, (now - L.last) / 1000);
          L.last = now;
          const W = host.current.clientWidth;
          const H = host.current.clientHeight;
          // the stat card, the tools and the detail panel sit over the canvas, so their space counts as taken
          if (now - L.looked > 200) {
            L.looked = now;
            const hr = host.current.getBoundingClientRect();
            L.taken = [];
            for (const o of host.current.closest('.city-frame')?.querySelectorAll('.city-stat, .city-tools, .city-detail') || []) {
              const r = o.getBoundingClientRect();
              if (r.width && r.bottom > hr.top && r.top < hr.bottom) L.taken.push([r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top]);
            }
          }
          const placed = [...L.taken];
          const names = [];
          // slack: how far a label already shown may lean into another before it has to go
          const fits = (b, slack = 0) => b[0] >= 2 - slack && b[2] <= W - 2 + slack && b[1] >= 2 - slack && b[3] <= H - 2 + slack
            && !placed.some((p) => b[0] < p[2] + 6 - slack && b[2] > p[0] - 6 + slack && b[1] < p[3] + 4 - slack && b[3] > p[1] - 4 + slack);
          const sized = (el) => {
            let o = L.memo.get(el);
            if (!o) L.memo.set(el, (o = { on: false, spot: SPOTS[0], drawn: SPOTS[0].stem, along: SPOTS[0].along, since: -1e9, chars: -1 }));
            const chars = el.textContent.length;
            if (o.chars !== chars || o.look !== el.dataset.picked || !o.w) Object.assign(o, { chars, look: el.dataset.picked, w: el.offsetWidth, h: el.offsetHeight });
            return o;
          };
          const show = (el, o, on) => {
            if (o.on === on && o.set) return;
            if (o.set && !reduced && now - o.since < SETTLE) return;
            Object.assign(o, { on, set: true, since: now });
            el.classList.toggle('city-shown', on);
          };
          districts.forEach((d, k) => {
            const el = dLabels.current[k];
            if (!el) return;
            const p = project.district(k);
            const o = sized(el);
            const y = p.y - o.h * 0.4;
            const b = [p.x - o.w / 2, y, p.x + o.w / 2, y + o.h];
            show(el, o, p.visible && fits(b, o.on ? 8 : 3));
            if (o.on && o.w) { // no width: names are left out on a phone
              names.push(b);
              placed.push(b);
            }
            el.style.transform = `translate3d(${b[0]}px, ${b[1]}px, 0)`;
          });
          placed.length = L.taken.length; // stems may pass in front of a name, so the names are checked on their own
          const offNames = (b, slack = 0) => !names.some((n) => b[0] < n[2] + 2 - slack && b[2] > n[0] - 2 + slack && b[1] < n[3] + 2 - slack && b[3] > n[1] - 2 + slack);
          const order = sel.current != null ? [sel.current, ...featured.filter((i) => i !== sel.current)] : featured;
          for (const [i, el] of tLabels.current) if (!order.includes(i)) show(el, sized(el), false);
          for (const i of order) {
            const el = tLabels.current.get(i);
            if (!el) continue;
            const p = project.tower(i);
            // while the years play, a label counts the requests that have arrived so far
            const nEl = el.firstChild;
            if (nEl && !p.empty && nEl.textContent !== String(p.n)) nEl.textContent = String(p.n);
            const o = sized(el);
            const at = ({ stem, along }) => [p.x - o.w * along, p.y - stem - o.h, p.x + o.w * (1 - along), p.y - stem];
            let spot = null;
            if (p.visible && !p.empty) {
              // neither the label nor its stem may cross another label, and the label keeps off the districts' names
              const clear = (x, slack = 0) => fits(at(x), slack) && offNames(at(x), slack) && fits([p.x - 1, p.y - x.stem, p.x + 1, p.y], slack);
              if (o.on && clear(o.spot, 8)) spot = o.spot;
              else spot = SPOTS.find((x) => clear(x)) ?? null;
            }
            if (spot && spot !== o.spot) {
              // a hidden label can start in its new place; a shown one slides there
              if (!o.on) Object.assign(o, { drawn: spot.stem, along: spot.along });
              o.spot = spot;
            }
            show(el, o, spot != null);
            const slide = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
            o.drawn += (o.spot.stem - o.drawn) * slide;
            o.along += (o.spot.along - o.along) * slide;
            if (o.on) {
              placed.push(at(o.spot));
              placed.push([p.x - 1, p.y - o.spot.stem, p.x + 1, p.y]);
            }
            el.style.setProperty('--stem', `${o.drawn}px`);
            el.style.setProperty('--along', `${o.along * 100}%`);
            el.style.transform = `translate3d(${p.x - o.w * o.along}px, ${p.y - o.drawn - o.h}px, 0)`;
          }
        },
      });
    } catch {
      onFailed();
      return undefined;
    }
    city.current = c;
    setReady(true);
    return () => {
      c.dispose();
      city.current = null;
    };
  }, [towers, districts, built]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    city.current?.select(selected);
    if (selected != null) city.current?.flyTo(selected);
  }, [selected]);

  const labelled = selected != null && !featured.includes(selected) ? [...featured, selected] : featured;
  return (
    <div className="city-stage" ref={host}>
      {ready && labelled.map((i) => (
        // a label is a way into its tower as well: the list below the city does the same for keyboards
        <span key={i} className="city-label" data-picked={i === selected || undefined} ref={(el) => { if (el) tLabels.current.set(i, el); else tLabels.current.delete(i); }} onClick={() => onPick(i)} aria-hidden="true">
          <span className="city-label-n num">{towers[i].n}</span> {short(towers[i].title)}
        </span>
      ))}
      {ready && districts.map((d, k) => (
        <span key={d.name} className="city-district" ref={(el) => { dLabels.current[k] = el; }} aria-hidden="true">{d.name}</span>
      ))}
      <div className="city-tip" ref={tip} hidden aria-hidden="true">
        <div className="city-tip-title" />
        <div className="city-tip-meta" />
      </div>
      {ready && (
        <div className="city-tools">
          <button type="button" className="btn btn-sm city-tool" onClick={() => city.current?.zoom(0.75)} aria-label="Zoom in" title="Zoom in">+</button>
          <button type="button" className="btn btn-sm city-tool" onClick={() => city.current?.zoom(1.33)} aria-label="Zoom out" title="Zoom out">−</button>
          <button type="button" className="btn btn-sm" onClick={() => { onPick(null); city.current?.home(); }}>Reset view</button>
          {city.current?.canPlay ? (
            playing ? (
              <button type="button" className="btn btn-sm" onClick={() => city.current?.stop()}>Stop</button>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => { onPick(null); city.current?.home(); city.current?.play(); setPlaying(true); }}>Play the years</button>
            )
          ) : (
            !city.current?.reduced && <button type="button" className="btn btn-sm" onClick={() => { onPick(null); city.current?.replay(); }}>Build it again</button>
          )}
        </div>
      )}
    </div>
  );
}

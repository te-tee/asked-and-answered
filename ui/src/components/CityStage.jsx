import React, { useEffect, useRef, useState } from 'react';
import { createCity } from './cityScene.js';
import { plural } from '../format.js';

const STEMS = [22, 46, 70];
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
  const timeCb = useRef(onTime);
  timeCb.current = onTime;
  sel.current = selected;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let c;
    try {
      c = createCity(host.current, { towers, districts, precision }, {
        reduced,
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
        onFrame: (project) => {
          // tower labels first, most important first; each takes the shortest stem that doesn't cover one already
          // placed, and stays hidden if none fits
          // the stat card, the tools and the detail panel sit over the canvas, so their space counts as taken
          const hr = host.current.getBoundingClientRect();
          const W = host.current.clientWidth;
          const placed = [];
          for (const o of host.current.closest('.city-frame')?.querySelectorAll('.city-stat, .city-tools, .city-detail') || []) {
            const r = o.getBoundingClientRect();
            if (r.width && r.bottom > hr.top && r.top < hr.bottom) placed.push([r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top]);
          }
          const fits = (b) => b[0] >= 2 && b[2] <= W - 2 && !placed.some((p) => b[0] < p[2] + 6 && b[2] > p[0] - 6 && b[1] < p[3] + 4 && b[3] > p[1] - 4);
          const order = sel.current != null ? [sel.current, ...featured.filter((i) => i !== sel.current)] : featured;
          for (const [i, el] of tLabels.current) if (!order.includes(i)) el.style.visibility = 'hidden';
          for (const i of order) {
            const el = tLabels.current.get(i);
            if (!el) continue;
            const p = project.tower(i);
            // while the years play, a label counts the requests that have arrived so far
            const nEl = el.firstChild;
            if (nEl && nEl.textContent !== String(p.n)) nEl.textContent = String(p.n);
            const w = el.offsetWidth;
            const h = el.offsetHeight;
            let shown = false;
            if (p.visible && !p.empty) {
              for (const stem of STEMS) {
                const b = [p.x - w / 2, p.y - stem - h, p.x + w / 2, p.y];
                if (b[1] < 2 || !fits(b)) continue;
                placed.push([b[0], b[1], b[2], b[1] + h]);
                placed.push([p.x - 1, p.y - stem, p.x + 1, p.y]);
                el.style.setProperty('--stem', `${stem}px`);
                el.style.transform = `translate(${p.x - w / 2}px, ${p.y - stem - h}px)`;
                shown = true;
                break;
              }
            }
            el.style.visibility = shown ? 'visible' : 'hidden';
          }
          districts.forEach((d, k) => {
            const el = dLabels.current[k];
            if (!el) return;
            const p = project.district(k);
            const w = el.offsetWidth;
            const h = el.offsetHeight;
            const b = [p.x - w / 2, p.y + 4, p.x + w / 2, p.y + 4 + h];
            const show = p.visible && fits(b) && b[3] < host.current.clientHeight - 2;
            if (show) placed.push(b);
            el.style.visibility = show ? 'visible' : 'hidden';
            el.style.transform = `translate(${b[0]}px, ${b[1]}px)`;
          });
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
  }, [towers, districts]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    city.current?.select(selected);
    if (selected != null) city.current?.flyTo(selected);
  }, [selected]);

  const labelled = selected != null && !featured.includes(selected) ? [...featured, selected] : featured;
  return (
    <div className="city-stage" ref={host}>
      {ready && labelled.map((i) => (
        // a label is a way into its tower as well: the list below the city does the same for keyboards
        <span key={i} className={`city-label${i === selected ? ' city-label-picked' : ''}`} ref={(el) => { if (el) tLabels.current.set(i, el); else tLabels.current.delete(i); }} onClick={() => onPick(i)} aria-hidden="true">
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

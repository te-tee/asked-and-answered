import React, { useEffect, useRef, useState } from 'react';
import { createCity } from './cityScene.js';
import { plural } from '../format.js';

const LABELS = 4;

/** The 3D canvas, its hover tip and labels on the tallest towers. Loaded on its own, with three.js. */
export default function CityStage({ subjects, selected, onPick, onFailed, replayKey }) {
  const host = useRef(null);
  const tip = useRef(null);
  const labels = useRef([]);
  const city = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let c;
    try {
      c = createCity(host.current, subjects.map((s) => ({ n: s.n, lit: s.lit })), {
        reduced,
        onPick: (i) => onPick(i),
        onHover: (i, x, y) => {
          const el = tip.current;
          if (!el) return;
          if (i == null) {
            el.hidden = true;
            return;
          }
          const s = subjects[i];
          const r = host.current.getBoundingClientRect();
          el.hidden = false;
          el.querySelector('.city-tip-title').textContent = s.title;
          el.querySelector('.city-tip-meta').textContent = `${plural(s.n, 'request')}, ${s.lit} matched an earlier answer`;
          el.style.transform = `translate(${Math.min(x - r.left + 14, r.width - 260)}px, ${Math.max(0, y - r.top - 54)}px)`;
        },
        onFrame: (screenOf) => {
          // a label that would cover one already placed stays hidden this frame
          const placed = [];
          for (let i = 0; i < LABELS && i < subjects.length; i++) {
            const el = labels.current[i];
            if (!el) continue;
            const p = screenOf(i);
            const w = el.offsetWidth;
            const h = el.offsetHeight;
            const box = [p.x - w / 2, p.y - h, p.x + w / 2, p.y];
            const clash = placed.some((b) => box[0] < b[2] + 4 && box[2] > b[0] - 4 && box[1] < b[3] + 2 && box[3] > b[1] - 2);
            const show = p.visible && !clash && box[1] > 0;
            el.style.visibility = show ? 'visible' : 'hidden';
            el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
            if (show) placed.push(box);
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
  }, [subjects]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    city.current?.select(selected);
    if (selected != null) city.current?.focus(selected);
  }, [selected]);

  useEffect(() => {
    if (replayKey) city.current?.replay();
  }, [replayKey]);

  return (
    <div className="city-stage" ref={host}>
      {ready && subjects.slice(0, LABELS).map((s, i) => (
        <span key={s.id} className="city-label" ref={(el) => { labels.current[i] = el; }} aria-hidden="true">
          <span className="city-label-n num">{s.n}</span> {s.title.length > 34 ? `${s.title.slice(0, 32)}…` : s.title}
        </span>
      ))}
      <div className="city-tip" ref={tip} hidden aria-hidden="true">
        <div className="city-tip-title" />
        <div className="city-tip-meta" />
      </div>
    </div>
  );
}

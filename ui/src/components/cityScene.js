// The Repeat City scene: one tower per subject, its height the number of requests about it and its lit part the
// requests that matched an earlier answer the day they arrived. Busiest subjects stand in the middle. Loaded only when
// the city is opened, so three.js never weighs on the rest of the app.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const CELL = 1.25;
const SIDE = 0.86;
const RISE_MS = 1800;

/** Grid cells sorted by distance from the centre, so tower i sits further out the less often it was asked. */
function spiral(n) {
  const r = Math.ceil(Math.sqrt(n) / 2) + 2;
  const cells = [];
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) cells.push([x, z, Math.hypot(x, z), Math.atan2(z, x)]);
  cells.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
  return cells.slice(0, n).map(([x, z]) => [x * CELL, z * CELL]);
}

const cssColor = (name, fallback) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  try {
    return new THREE.Color(v || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
};

/**
 * @param el        the element the canvas fills
 * @param towers    [{ n, lit }] busiest first
 * @param opts      { reduced, onHover(i | null, clientX, clientY), onPick(i | null), onReady() }
 */
export function createCity(el, towers, { reduced = false, onHover, onPick, onFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
  const max = Math.max(1, ...towers.map((t) => t.n));
  const pos = spiral(towers.length);
  const radius = Math.max(4, Math.max(...pos.map(([x, z]) => Math.hypot(x, z))) + CELL);
  // a small city gets shorter towers, so the tallest never turns into a needle
  const TALLEST = Math.min(22, Math.max(7, radius * 1.15));
  const unit = TALLEST / max;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(radius * 0.6, radius * 1.6, radius * 0.9);
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.12, 96), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const litMat = new THREE.MeshLambertMaterial();
  const restMat = new THREE.MeshLambertMaterial();
  const lit = new THREE.InstancedMesh(box, litMat, towers.length);
  const rest = new THREE.InstancedMesh(box, restMat, towers.length);
  for (const m of [lit, rest]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
  }
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < towers.length; i++) {
    lit.setColorAt(i, white);
    rest.setColorAt(i, white);
  }
  litMat.color.copy(white);
  restMat.color.copy(white);

  // materials stay white and each tower carries its own colour, so a hovered or picked tower can change alone
  const colors = {};
  const paint = () => {
    colors.lit = cssColor('--ok-bold', '#1f845a');
    colors.rest = cssColor('--border-bold', '#758195').lerp(cssColor('--surface', '#ffffff'), 0.35);
    colors.pick = cssColor('--accent-bold', '#6e5dc6');
    colors.pickRest = colors.pick.clone().lerp(cssColor('--surface', '#ffffff'), 0.45);
    ground.material.color.copy(cssColor('--sunken', '#f7f8f9'));
  };
  paint();
  const themeWatch = new MutationObserver(() => {
    paint();
    tint();
    draw();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode', 'data-theme', 'class', 'style'] });

  let grow = reduced ? 1 : 0;
  const m4 = new THREE.Matrix4();
  const place = () => {
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      // the busiest rise first, the rest follow outward
      const delay = (i / Math.max(1, towers.length)) * 0.45;
      const g = Math.min(1, Math.max(0, (grow - delay) / (1 - 0.45)));
      const e = 1 - (1 - g) ** 3;
      const hl = Math.max(0.0001, t.lit * unit * e);
      const hr = Math.max(0.0001, (t.n - t.lit) * unit * e);
      const [x, z] = pos[i];
      lit.setMatrixAt(i, m4.makeScale(SIDE, hl, SIDE).setPosition(x, 0, z));
      rest.setMatrixAt(i, m4.makeScale(SIDE, hr, SIDE).setPosition(x, hl, z));
    }
    lit.instanceMatrix.needsUpdate = true;
    rest.instanceMatrix.needsUpdate = true;
    lit.computeBoundingSphere();
    rest.computeBoundingSphere();
  };

  let hovered = null;
  let selected = null;
  const tint = () => {
    for (let i = 0; i < towers.length; i++) {
      const on = i === hovered || i === selected;
      lit.setColorAt(i, on ? colors.pick : colors.lit);
      rest.setColorAt(i, on ? colors.pickRest : colors.rest);
    }
    lit.instanceColor.needsUpdate = true;
    rest.instanceColor.needsUpdate = true;
  };

  // framed so the widest ring and the tallest tower both fit, seen from about 30 degrees up
  const dist = Math.max(radius * 2.35, TALLEST * 2.9);
  const el30 = Math.PI / 6.2;
  const az = Math.PI / 4.5;
  camera.position.set(dist * Math.cos(el30) * Math.sin(az), dist * Math.sin(el30) + TALLEST * 0.25, dist * Math.cos(el30) * Math.cos(az));
  const controls = new OrbitControls(camera, renderer.domElement);
  // a wide city sits a little higher in the frame, so its near edge isn't cut off
  controls.target.set(0, Math.max(TALLEST * 0.2, TALLEST * 0.36 - Math.max(0, radius - 10) * 0.2), 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 6;
  controls.maxDistance = radius * 5;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.55;
  controls.update();
  const stopSpin = () => {
    controls.autoRotate = false;
  };
  renderer.domElement.addEventListener('pointerdown', stopSpin);
  renderer.domElement.addEventListener('wheel', stopSpin, { passive: true });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (ev) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const [hit] = raycaster.intersectObjects([lit, rest], false);
    return hit?.instanceId ?? null;
  };
  const onMove = (ev) => {
    const i = pick(ev);
    if (i !== hovered) {
      hovered = i;
      tint();
    }
    renderer.domElement.style.cursor = i == null ? 'grab' : 'pointer';
    onHover?.(i, ev.clientX, ev.clientY);
  };
  const onLeave = () => {
    hovered = null;
    tint();
    onHover?.(null);
  };
  let down = null;
  const onDown = (ev) => {
    down = [ev.clientX, ev.clientY];
  };
  const onUp = (ev) => {
    // a drag turns the city; only a click without movement picks a tower
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 5) return;
    onPick?.(pick(ev));
  };
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);

  const size = () => {
    const w = el.clientWidth || 600;
    const h = el.clientHeight || 420;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(() => {
    size();
    draw();
  });
  ro.observe(el);
  size();

  const v = new THREE.Vector3();
  /** Where a tower's top is on screen, for labels drawn in HTML. */
  const screenOf = (i) => {
    const [x, z] = pos[i];
    v.set(x, towers[i].n * unit * Math.min(1, grow) + 0.6, z).project(camera);
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight, visible: v.z < 1 };
  };

  const draw = () => {
    renderer.render(scene, camera);
    onFrame?.(screenOf);
  };
  let raf = 0;
  const began = performance.now();
  let alive = true;
  const loop = (now) => {
    if (!alive) return;
    if (grow < 1) {
      grow = Math.min(1, (now - began) / RISE_MS);
      place();
    }
    controls.update();
    draw();
    raf = requestAnimationFrame(loop);
  };
  place();
  tint();
  raf = requestAnimationFrame(loop);

  return {
    select(i) {
      selected = i;
      tint();
    },
    /** Turn the camera to look at a tower, for keyboard and list users. */
    focus(i) {
      if (i == null || !pos[i]) return;
      stopSpin();
      const [x, z] = pos[i];
      controls.target.set(x, Math.min(TALLEST * 0.5, towers[i].n * unit * 0.5), z);
      controls.update();
    },
    replay() {
      if (reduced) return;
      grow = 0;
      const t0 = performance.now();
      const step = (now) => {
        grow = Math.min(1, (now - t0) / RISE_MS);
        place();
        if (grow < 1 && alive) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeWatch.disconnect();
      controls.dispose();
      box.dispose();
      litMat.dispose();
      restMat.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
      lit.dispose();
      rest.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

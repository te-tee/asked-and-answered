// The Repeat City scene: one tower per subject, standing in its district. A tower's height is the number of requests
// about the subject and its lit part the requests that matched an earlier answer the day they arrived. Loaded only
// when the city is opened, so three.js never weighs on the rest of the app.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const SIDE = 0.9;
const RISE_MS = 2200;
const INTRO_MS = 2600;
const FLY_MS = 900;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const cssColor = (name, fallback) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  try {
    return new THREE.Color(v || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
};
const isDark = () => document.documentElement.dataset.colorMode === 'dark';

/**
 * @param el      the element the canvas fills
 * @param plan    { towers: [{ x, z, n, lit, when?, litWhen? }], districts: [{ name, x, z, w, d }], precision? }
 *                when and litWhen: sorted day numbers of the tower's requests and of its matched ones, for the
 *                time-lapse. precision: the share of matches a judged sample found right (0 to 1); the lit part is
 *                then drawn in two greens, an even estimate per tower.
 * @param opts    { reduced, onHover(i | null, clientX, clientY), onPick(i | null), onFrame(project), onTime(day | null) }
 */
export function createCity(el, plan, { reduced = false, onHover, onPick, onFrame, onTime } = {}) {
  const { towers, districts } = plan;
  const right = plan.precision > 0 && plan.precision < 1 ? plan.precision : null;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 4000);

  // extent of the whole city
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const d of districts) {
    minX = Math.min(minX, d.x - d.w / 2); maxX = Math.max(maxX, d.x + d.w / 2);
    minZ = Math.min(minZ, d.z - d.d / 2); maxZ = Math.max(maxZ, d.z + d.d / 2);
  }
  if (!districts.length) { minX = minZ = -4; maxX = maxZ = 4; }
  const span = Math.max(maxX - minX, maxZ - minZ, 6);
  const radius = Math.hypot(maxX - minX, maxZ - minZ) / 2;
  const max = Math.max(1, ...towers.map((t) => t.n));
  // the tallest tower stands about a third as high as the city is wide, however many requests it holds
  const TALLEST = Math.min(26, Math.max(6, span * 0.36));
  const unit = TALLEST / max;
  const heightOf = (t) => Math.max(0.12, t.n * unit);

  // light: a soft sky and one sun that casts shadows across the streets
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa1ad, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-span * 0.55, span * 1.1, span * 0.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 0.5; sc.far = span * 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // the ground and one plate per district
  // the ground itself is see-through and only catches shadows, so the city stands on the frame's own colour
  const ground = new THREE.Mesh(new THREE.CircleGeometry(span * 12, 64), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  scene.add(ground);
  const plateMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const plateGeo = new THREE.BoxGeometry(1, 0.08, 1);
  for (const d of districts) {
    const m = new THREE.Mesh(plateGeo, plateMat);
    m.scale.set(d.w, 1, d.d);
    m.position.set(d.x, -0.04, d.z);
    m.receiveShadow = true;
    scene.add(m);
  }

  // towers: the lit part and the rest, each an instanced mesh with a colour per tower
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const litMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
  const maybeMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.03 });
  const restMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.02 });
  // from the ground up: matched and likely right, matched but may not be the same (only with a precision), the rest
  const lit = new THREE.InstancedMesh(box, litMat, Math.max(1, towers.length));
  const maybe = new THREE.InstancedMesh(box, maybeMat, Math.max(1, towers.length));
  const rest = new THREE.InstancedMesh(box, restMat, Math.max(1, towers.length));
  const parts = [lit, maybe, rest];
  for (const m of parts) m.count = towers.length;
  for (const m of parts) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < towers.length; i++) for (const m of parts) m.setColorAt(i, white);

  const colors = {};
  let hovered = null;
  let selected = null;
  const paint = () => {
    const dark = isDark();
    const surface = cssColor('--surface', '#ffffff');
    colors.lit = cssColor('--ok-bold', '#1f845a');
    colors.rest = dark ? cssColor('--border-bold', '#758195').lerp(surface, 0.25) : new THREE.Color('#cbd1da');
    colors.pick = cssColor('--accent-bold', '#6e5dc6');
    colors.pickRest = colors.pick.clone().lerp(surface, 0.5);
    // matched but maybe not the same question: the same green, paler
    colors.maybe = colors.lit.clone().lerp(dark ? surface : new THREE.Color('#ffffff'), dark ? 0.45 : 0.55);
    const floor = cssColor('--sunken', '#f7f8f9');
    ground.material.opacity = dark ? 0.35 : 0.14;
    plateMat.color.copy(dark ? cssColor('--raised', '#22272b').lerp(surface, 0.2) : new THREE.Color('#eceef2'));
    // at night the matched floors glow a little
    litMat.emissive.copy(colors.lit).multiplyScalar(dark ? 0.35 : 0.06);
    maybeMat.emissive.copy(colors.maybe).multiplyScalar(dark ? 0.18 : 0.03);
    hemi.intensity = dark ? 0.9 : 1.5;
    sun.intensity = dark ? 1.6 : 2.4;
    // the ground fades into the frame's own colour, so the city has no edge
    // one fog, recoloured: a new fog object makes every material switch shader on the next frame
    if (scene.fog) scene.fog.color.copy(floor);
    else scene.fog = new THREE.Fog(floor, span * 1.4, span * 3.6);
  };
  // a picked or hovered tower keeps its two colours, brightened, and the rest of the city steps back
  const tint = () => {
    const faded = new THREE.Color();
    const bright = colors.lit.clone().lerp(new THREE.Color(1, 1, 1), 0.18);
    const brightMaybe = colors.maybe.clone().lerp(new THREE.Color(1, 1, 1), 0.18);
    for (let i = 0; i < towers.length; i++) {
      const on = i === hovered || i === selected;
      const back = selected != null && !on;
      lit.setColorAt(i, on ? bright : back ? faded.copy(colors.lit).lerp(colors.rest, 0.6) : colors.lit);
      maybe.setColorAt(i, on ? brightMaybe : back ? faded.copy(colors.maybe).lerp(colors.rest, 0.6) : colors.maybe);
      rest.setColorAt(i, on ? colors.pickRest : colors.rest);
    }
    for (const m of parts) m.instanceColor.needsUpdate = true;
  };
  paint();
  // Repaint only when the theme really changes. Inside Jira the host can touch the root element's style and class
  // for other reasons, and a repaint on each touch would reset every tower's colour while the camera moves.
  const themeKey = () => {
    const r = document.documentElement;
    return [isDark(), r.getAttribute('data-color-mode'), r.getAttribute('data-theme'), cssColor('--surface', '#ffffff').getHexString()].join('|');
  };
  let theme = themeKey();
  const themeWatch = new MutationObserver(() => {
    const next = themeKey();
    if (next === theme) return;
    theme = next;
    paint();
    tint();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode', 'data-theme', 'class', 'style'] });

  // rising: every tower grows from the ground, the tallest first
  let grow = reduced ? 1 : 0;
  const rank = towers.map((t, i) => i).sort((a, b) => towers[b].n - towers[a].n);
  const delayOf = new Float32Array(towers.length);
  rank.forEach((i, r) => { delayOf[i] = (r / Math.max(1, towers.length)) * 0.5; });
  const m4 = new THREE.Matrix4();
  // the time-lapse: with a cutoff day, each tower holds only the requests that had arrived by then
  let cutoff = null;
  const upTo = (list, day) => {
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid] <= day) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const countsOf = (t) => (cutoff == null || !t.when ? [t.n, t.lit] : [upTo(t.when, cutoff), upTo(t.litWhen ?? [], cutoff)]);
  const set = (m, i, h, y, t) => m.setMatrixAt(i, h > 1e-3 ? m4.makeScale(SIDE, h, SIDE).setPosition(t.x, y, t.z) : m4.makeScale(0, 0, 0));
  const place = () => {
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const g = Math.min(1, Math.max(0, (grow - delayOf[i]) / 0.5));
      const e = 1 - (1 - g) ** 3;
      const [n, nl] = countsOf(t);
      const h = n ? Math.max(0.12, n * unit) * e : 0;
      const hl = h * Math.min(1, nl / Math.max(1, n));
      const hTrue = right ? hl * right : hl;
      const hMaybe = hl - hTrue;
      const hr = h - hl;
      // a part with no height is left out, not drawn paper-thin: a sliver on top of another part
      // shares its top face, and the two flicker against each other as the camera moves
      set(lit, i, hTrue, 0, t);
      set(maybe, i, hMaybe, hTrue, t);
      set(rest, i, hr, hl, t);
    }
    for (const m of parts) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
  };
  const first = Math.min(...towers.flatMap((t) => (t.when?.length ? [t.when[0]] : [])));
  const last = Math.max(...towers.flatMap((t) => (t.when?.length ? [t.when.at(-1)] : [])));
  const canLapse = Number.isFinite(first) && Number.isFinite(last) && last > first;
  let lapse = null; // { t0, ms }

  // camera: from high above, down to a three-quarter view
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const homeTarget = new THREE.Vector3(cx, TALLEST * 0.18, cz);
  const dist = Math.max(radius * 2.15, TALLEST * 2.6, 14);
  const homePos = new THREE.Vector3(cx + dist * 0.6, dist * 0.62, cz + dist * 0.78);
  const introPos = new THREE.Vector3(cx + dist * 0.12, dist * 1.45, cz + dist * 0.22);
  // a depth range that fits this city: too wide a range leaves too little precision, and nearby faces flicker
  camera.near = Math.max(0.25, dist * 0.004);
  camera.far = dist * 4 + span * 4;
  camera.updateProjectionMatrix();
  camera.position.copy(reduced ? homePos : introPos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(homeTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = Math.max(3, camera.near * 12);
  controls.maxDistance = dist * 3;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.screenSpacePanning = false;
  controls.autoRotateSpeed = 0.35;
  controls.update();

  // a camera move: position and target eased together
  let fly = null;
  let userMoved = false;
  const spinAfter = () => { if (!userMoved) controls.autoRotate = true; };
  const intro = () => ({ from: introPos.clone(), to: homePos.clone(), tFrom: homeTarget.clone(), tTo: homeTarget.clone(), t0: performance.now(), ms: INTRO_MS, then: spinAfter });
  if (!reduced) fly = intro();
  const flyTo = (pos, target, ms = FLY_MS) => {
    controls.autoRotate = false;
    if (reduced) {
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      return;
    }
    fly = { from: camera.position.clone(), to: pos, tFrom: controls.target.clone(), tTo: target, t0: performance.now(), ms };
  };
  const stopSpin = () => {
    userMoved = true;
    controls.autoRotate = false;
    fly = null;
  };
  renderer.domElement.addEventListener('pointerdown', stopSpin);
  renderer.domElement.addEventListener('wheel', stopSpin, { passive: true });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (ev) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const [hit] = raycaster.intersectObjects(parts, false);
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
  const onDown = (ev) => { down = [ev.clientX, ev.clientY]; };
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
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  const v = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight, visible: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
  };
  const project = {
    tower: (i) => {
      const n = countsOf(towers[i])[0];
      return { ...toScreen(towers[i].x, (n ? Math.max(0.12, n * unit) : 0) * Math.min(1, grow) + 0.15, towers[i].z), empty: !n, n };
    },
    // a district's name sits on the front edge of its plate
    district: (k) => toScreen(districts[k].x, 0, districts[k].z + districts[k].d / 2),
  };

  let raf = 0;
  let alive = true;
  let riseFrom = performance.now();
  const loop = (now) => {
    if (!alive) return;
    if (grow < 1) {
      grow = Math.min(1, (now - riseFrom) / RISE_MS);
      place();
    }
    if (lapse) {
      const k = Math.min(1, (now - lapse.t0) / lapse.ms);
      cutoff = k >= 1 ? null : first + (last - first) * k;
      if (k >= 1) lapse = null;
      place();
      onTime?.(cutoff);
    }
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms);
      const e = ease(k);
      camera.position.lerpVectors(fly.from, fly.to, e);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, e);
      if (k >= 1) {
        const then = fly.then;
        fly = null;
        then?.();
      }
    }
    controls.update();
    renderer.render(scene, camera);
    onFrame?.(project);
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
    /** Fly to a tower: close enough to read it, with the city still around it. */
    flyTo(i) {
      if (i == null || !towers[i]) return;
      const t = towers[i];
      const h = heightOf(t);
      const target = new THREE.Vector3(t.x, h * 0.45, t.z);
      const away = Math.max(h * 2.4, 10);
      const dir = camera.position.clone().sub(controls.target).setY(0);
      if (dir.lengthSq() < 1e-6) dir.set(0.6, 0, 0.8);
      dir.normalize();
      const pos = target.clone().add(dir.multiplyScalar(away)).setY(target.y + away * 0.55);
      userMoved = true;
      flyTo(pos, target);
    },
    home() {
      userMoved = false;
      flyTo(homePos.clone(), homeTarget.clone());
      fly && (fly.then = spinAfter);
    },
    zoom(f) {
      userMoved = true;
      const off = camera.position.clone().sub(controls.target).multiplyScalar(f);
      const d = off.length();
      if (d < controls.minDistance || d > controls.maxDistance) return;
      flyTo(controls.target.clone().add(off), controls.target.clone(), 350);
    },
    replay() {
      if (reduced) return;
      grow = 0;
      riseFrom = performance.now();
      userMoved = false;
      controls.autoRotate = false;
      fly = intro();
    },
    /** With reduced motion nothing animates, so there is nothing to play or build again. */
    reduced,
    /** Whether the towers carry dates, so the years can be played. */
    canPlay: canLapse && !reduced,
    /** Play the years: the city grows request by request, in the order the requests arrived. */
    play(ms = 12000) {
      if (!canLapse || reduced) return;
      grow = 1;
      lapse = { t0: performance.now(), ms };
      cutoff = first;
      place();
      onTime?.(cutoff);
    },
    /** Stop playing and show the whole city. */
    stop() {
      if (!lapse) return;
      lapse = null;
      cutoff = null;
      place();
      onTime?.(null);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeWatch.disconnect();
      controls.dispose();
      box.dispose();
      plateGeo.dispose();
      plateMat.dispose();
      litMat.dispose();
      maybeMat.dispose();
      restMat.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
      for (const m of parts) m.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

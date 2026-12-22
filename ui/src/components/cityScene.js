// The Repeat City scene: one tower per subject, standing in its district. A tower's height is the number of requests
// about the subject, one floor each, and its lit part the requests that matched an earlier answer the day they
// arrived. Loaded only when the city is opened, so three.js never weighs on the rest of the app.
//
// Nothing here may flicker while the camera moves, so: a tower is one solid whose colours are drawn in its shader (no
// stacked parts sharing a face), floors and windows are filtered to the pixel and melt into their average colour
// before they get too fine to draw, and flat layers sit apart by far more than the depth buffer can confuse.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const SIDE = 0.9;
const RISE_MS = 2200;
const LIGHTS_AT = 1300; // the matched floors light up from the ground while the last towers finish rising
const LIGHTS_MS = 2000;
const INTRO_MS = 3400;
const SPIN = 0.35;
const BASE = 0.34; // how far the district plates stand above the streets' ground
const VIEW = new THREE.Vector3(0.6, 0.56, 0.78).normalize();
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

/** A slab with rounded corners, its top at y = 0 and centred on the origin. */
const slab = (w, d, h, r) => {
  const x = w / 2;
  const z = d / 2;
  const k = Math.min(r, x, z);
  const s = new THREE.Shape();
  s.moveTo(-x + k, -z);
  s.lineTo(x - k, -z);
  s.absarc(x - k, -z + k, k, -Math.PI / 2, 0);
  s.lineTo(x, z - k);
  s.absarc(x - k, z - k, k, 0, Math.PI / 2);
  s.lineTo(-x + k, z);
  s.absarc(-x + k, z - k, k, Math.PI / 2, Math.PI);
  s.lineTo(-x, -z + k);
  s.absarc(-x + k, -z + k, k, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h, 0);
  return g;
};

// The towers' surface: which band a floor belongs to, its windows, and the shade near the street.
const TOWER_VERTEX = /* glsl */ `
attribute vec4 aShape; // floors shown, share likely right, share matched, seed
attribute vec3 aState; // picked, stepped back, just grew
varying vec4 vShape;
varying vec3 vState;
varying vec3 vAt;
varying vec3 vFace;
`;
const TOWER_FRAGMENT = /* glsl */ `
uniform vec3 uLit; uniform vec3 uMaybe; uniform vec3 uRest; uniform vec3 uPick; uniform vec3 uFade; uniform vec3 uGlass;
uniform float uUnit; uniform float uNight;
varying vec4 vShape;
varying vec3 vState;
varying vec3 vAt;
varying vec3 vFace;
vec3 cityGlow = vec3(0.0);
float cityGlass = 0.0;
float cityHash(vec4 p) { return fract(sin(dot(p, vec4(12.9898, 78.233, 37.719, 9.151))) * 43758.5453); }
// a repeating stripe from a to b, as wide as a pixel needs it, and its plain average once it is too fine to draw
float stripe(float x, float a, float b, float w) {
  float f = fract(x);
  float e = max(w, 0.0001);
  float s = smoothstep(a - e, a + e, f) * (1.0 - smoothstep(b - e, b + e, f));
  return mix(s, b - a, smoothstep(0.24, 0.5, w));
}
`;
const TOWER_COLOR = /* glsl */ `
{
  float floors = vAt.y * vShape.x;
  float wf = fwidth(floors);
  float wx = fwidth(vAt.x) * 3.0;
  float wz = fwidth(vAt.z) * 3.0;
  float edge = max(fwidth(vAt.y), 0.0001);
  float matched = vShape.z > 0.0005 ? 1.0 - smoothstep(vShape.z - edge, vShape.z + edge, vAt.y) : 0.0;
  float sure = vShape.y > 0.0005 ? 1.0 - smoothstep(vShape.y - edge, vShape.y + edge, vAt.y) : 0.0;
  // the roof and a tower matched to the top keep one clean colour
  if (vShape.z > 0.9995) matched = 1.0;
  if (vShape.y > 0.9995) sure = 1.0;
  vec3 lit = mix(uMaybe, uLit, sure);
  vec3 rest = mix(uRest, mix(uRest, uPick, 0.55), vState.x);
  vec3 c = mix(rest, lit, matched);
  float roof = step(0.5, vFace.y);
  bool alongZ = abs(vFace.x) > abs(vFace.z);
  float across = (alongZ ? vAt.z : vAt.x) * 3.0 + 1.5;
  float wa = alongZ ? wz : wx;
  // floors and windows melt away together, so a far tower never turns into bare stripes
  float w = max(wf, wa);
  float fine = smoothstep(0.24, 0.5, w);
  float win = stripe(floors, 0.26, 0.8, w) * stripe(across, 0.16, 0.84, w) * (1.0 - roof);
  float some = mix(cityHash(vec4(floor(floors), floor(across), alongZ ? sign(vFace.x) : 2.0 + sign(vFace.z), vShape.w)), 0.5, fine);
  // by day: blue-grey glass in the pale walls, deep green glass in the matched floors. By night: lit rooms.
  vec3 dayPane = mix(mix(uGlass, vec3(1.0), 0.22 * some), c * mix(0.4, 0.68, some), matched);
  vec3 nightPane = mix(c * 0.62, mix(c, vec3(1.0), 0.22 + 0.2 * some), matched);
  vec3 pane = mix(dayPane, nightPane, uNight);
  c = mix(c, pane, win);
  // the roof: a lighter deck inside a parapet
  float rim = max(abs(vAt.x), abs(vAt.z));
  float deck = 1.0 - smoothstep(0.385, 0.385 + max(fwidth(rim), 0.004), rim);
  c = mix(c, mix(c, vec3(1.0), mix(0.3, 0.1, uNight)) * mix(mix(0.8, 1.0, uNight), mix(1.0, 0.9, uNight), deck), roof);
  // less light reaches the street between the towers
  c *= mix(mix(0.66, 1.0, smoothstep(0.0, 1.5, floors * uUnit)), 1.0, roof);
  c = mix(c, uFade, vState.y * mix(0.5, 0.62, uNight));
  c = mix(c, mix(c, vec3(1.0), mix(0.14, 0.04, uNight)), vState.x);
  float topFloor = smoothstep(vShape.x - 1.6, vShape.x - 0.4, floors) * vState.z;
  diffuseColor.rgb = c;
  float on = matched * (1.0 - vState.y * 0.8);
  cityGlow = lit * on * mix(0.04, 0.1, uNight) + lit * on * win * (0.35 + 0.9 * some) * mix(0.0, 0.62, uNight);
  cityGlow += mix(rest, lit, matched) * topFloor * 0.4;
  cityGlass = win * (1.0 - fine);
}
`;

const isDark = () => document.documentElement.dataset.colorMode === 'dark';

/**
 * @param el      the element the canvas fills
 * @param plan    { towers: [{ x, z, n, lit, when?, litWhen? }], districts: [{ name, x, z, w, d }], precision? }
 *                when and litWhen: sorted day numbers of the tower's requests and of its matched ones, for the
 *                time-lapse. precision: the share of matches a judged sample found right (0 to 1); the lit part is
 *                then drawn in two greens, an even estimate per tower.
 * @param opts    { reduced, onHover(i | null, clientX, clientY), onPick(i | null), onFrame(project, now), onTime(day | null),
 *                 onLost() when the browser took the graphics context away and the city has to be built again }
 */
export function createCity(el, plan, { reduced = false, onHover, onPick, onFrame, onTime, onLost } = {}) {
  const { towers, districts } = plan;
  const right = plan.precision > 0 && plan.precision < 1 ? plan.precision : null;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the sun stands still, so shadows are drawn again only when a tower changes
  renderer.shadowMap.autoUpdate = false;
  // keeps the greens the same as in the legend
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 4000);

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

  // light: a soft room around the city, and one sun that casts shadows across the streets
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  room.dispose();
  pmrem.dispose();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa1ad, 1);
  scene.add(hemi);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(cx - span * 0.75, span * 1.05, cz + span * 0.5);
  sun.target.position.set(cx, 0, cz);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  const reach = radius + 4;
  const sc = sun.shadow.camera;
  sc.left = -reach; sc.right = reach; sc.top = reach; sc.bottom = -reach; sc.near = 0.5; sc.far = span * 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const trash = []; // everything to free when the city closes
  const keep = (x) => { trash.push(x); return x; };

  // the floor under everything is see-through and only catches shadows, so the city stands on the frame's own colour
  const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(span * 6, 64)), keep(new THREE.ShadowMaterial({ opacity: 0.14 })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(cx, -BASE - 0.7, cz);
  ground.receiveShadow = true;
  scene.add(ground);

  // the city's ground, with a raised plate and its kerb per district
  const roadMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.95 }));
  const kerbMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  const plateMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  const addSlab = (w, d, h, r, mat, x, y, z, casts) => {
    const m = new THREE.Mesh(keep(slab(w, d, h, r)), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = casts;
    scene.add(m);
  };
  const EDGE = 1.9;
  addSlab(maxX - minX + EDGE * 2, maxZ - minZ + EDGE * 2, 0.7, 1.6, roadMat, cx, -BASE, cz, true);
  for (const d of districts) {
    addSlab(d.w + 0.36, d.d + 0.36, BASE - 0.12, 0.6, kerbMat, d.x, -0.12, d.z, false);
    addSlab(d.w, d.d, 0.12, 0.45, plateMat, d.x, 0, d.z, false);
  }

  // dashed lines along the streets: between the rows of districts, and between neighbours in a row
  const rows = [];
  for (const d of districts) {
    let r = rows.find((x) => Math.abs(x.z - d.z) < 1e-3);
    if (!r) rows.push((r = { z: d.z, depth: 0, items: [] }));
    r.depth = Math.max(r.depth, d.d);
    r.items.push(d);
  }
  rows.sort((a, b) => a.z - b.z);
  const dashes = [];
  const DASH = 0.55;
  const line = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(len / (DASH * 2.2));
    for (let k = 0; k < n; k++) dashes.push([x0 + ((x1 - x0) * (k + 0.5)) / n, z0 + ((z1 - z0) * (k + 0.5)) / n, x0 === x1]);
  };
  rows.forEach((r, k) => {
    const next = rows[k + 1];
    if (next) {
      const z = (r.z + r.depth / 2 + next.z - next.depth / 2) / 2;
      line(minX, z, maxX, z);
    }
    r.items.sort((a, b) => a.x - b.x);
    r.items.slice(1).forEach((d, j) => {
      const p = r.items[j];
      const x = (p.x + p.w / 2 + d.x - d.w / 2) / 2;
      line(x, r.z - r.depth / 2 + 0.3, x, r.z + r.depth / 2 - 0.3);
    });
  });
  const dashMat = keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  const dashGeo = keep(new THREE.PlaneGeometry(DASH, 0.07).rotateX(-Math.PI / 2));
  const m4 = new THREE.Matrix4();
  if (dashes.length) {
    const mesh = keep(new THREE.InstancedMesh(dashGeo, dashMat, dashes.length));
    dashes.forEach(([x, z, turned], k) => mesh.setMatrixAt(k, m4.makeRotationY(turned ? Math.PI / 2 : 0).setPosition(x, -BASE + 0.03, z)));
    scene.add(mesh);
  }

  // towers: one solid each, with softly rounded corners. The shader draws the floors and which of them matched.
  const count = Math.max(1, towers.length);
  const box = keep(slab(1, 1, 1, 0.07));
  box.translate(0, 1, 0);
  const shape = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const state = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  box.setAttribute('aShape', shape);
  box.setAttribute('aState', state);
  const uniforms = {
    uLit: { value: new THREE.Color() }, uMaybe: { value: new THREE.Color() }, uRest: { value: new THREE.Color() },
    uPick: { value: new THREE.Color() }, uFade: { value: new THREE.Color() }, uGlass: { value: new THREE.Color('#6d8199') }, uUnit: { value: unit }, uNight: { value: 0 },
  };
  const towerMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }));
  towerMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = TOWER_VERTEX + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShape = aShape; vState = aState; vAt = position; vFace = normal;');
    sh.fragmentShader = TOWER_FRAGMENT + sh.fragmentShader
      .replace('#include <color_fragment>', TOWER_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, cityGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cityGlow;');
  };
  const mesh = keep(new THREE.InstancedMesh(box, towerMat, count));
  mesh.count = towers.length;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  // clicks and hovers look for towers inside this sphere, whatever height they have right now
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 0, cz), radius + TALLEST + 2);

  // the soft pool at each tower's foot: a shadow by day, the light of its matched floors by night
  const poolMat = keep(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color() } },
    vertexShader: 'attribute float aPool; varying vec2 vUv; varying float vPool; void main() { vUv = uv * 2.0 - 1.0; vPool = aPool; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; varying vec2 vUv; varying float vPool; void main() { float a = 1.0 - smoothstep(0.1, 1.0, length(vUv)); gl_FragColor = vec4(uColor, a * a * vPool); }',
  }));
  const poolGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const pool = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  poolGeo.setAttribute('aPool', pool);
  const pools = keep(new THREE.InstancedMesh(poolGeo, poolMat, count));
  pools.count = towers.length;
  pools.frustumCulled = false;
  towers.forEach((t, i) => {
    const w = 2 + Math.min(3.4, t.n * unit * 0.5);
    pools.setMatrixAt(i, m4.makeScale(w, 1, w).setPosition(t.x, 0.04, t.z));
  });
  scene.add(pools);

  // the frame on the ground around the picked tower
  const ringMat = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.8, 0.9, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2)), ringMat);
  ring.visible = false;
  scene.add(ring);

  const colors = {};
  let hovered = null;
  let selected = null;
  let dirty = true; // towers have to be placed again
  const paint = () => {
    const dark = isDark();
    const surface = cssColor('--surface', '#ffffff');
    colors.lit = cssColor('--ok-bold', '#1f845a');
    colors.rest = dark ? new THREE.Color('#6a717c') : new THREE.Color('#d9dee6');
    colors.pick = cssColor('--accent-bold', '#6e5dc6');
    // matched but maybe not the same question: the same green, paler
    colors.maybe = colors.lit.clone().lerp(dark ? surface : new THREE.Color('#ffffff'), dark ? 0.45 : 0.34);
    uniforms.uLit.value.copy(colors.lit);
    uniforms.uMaybe.value.copy(colors.maybe);
    uniforms.uRest.value.copy(colors.rest);
    uniforms.uPick.value.copy(colors.pick);
    uniforms.uFade.value.set(dark ? '#2f353d' : '#ccd2da');
    uniforms.uNight.value = dark ? 1 : 0;
    ground.material.opacity = dark ? 0.4 : 0.12;
    roadMat.color.set(dark ? '#1b1b1c' : '#8f969f');
    kerbMat.color.set(dark ? '#4a4c50' : '#f1f3f6');
    plateMat.color.set(dark ? '#303134' : '#dfe3e9');
    dashMat.color.set(dark ? '#6b7280' : '#f4f6f9');
    poolMat.uniforms.uColor.value.copy(dark ? colors.lit : new THREE.Color('#2c3a4f'));
    ringMat.color.copy(colors.pick);
    scene.environmentIntensity = dark ? 0.32 : 0.5;
    hemi.intensity = dark ? 0.7 : 0.6;
    sun.color.set(dark ? '#d5e0f7' : '#fff3e2');
    sun.intensity = dark ? 1.5 : 2.2;
    // distance softens the far side of the city into the frame's own colour. One fog, recoloured: a new fog object
    // makes every material switch shader on the next frame
    const floor = cssColor('--sunken', '#f7f8f9');
    if (scene.fog) scene.fog.color.copy(floor);
    else scene.fog = new THREE.Fog(floor, 1, 2);
    dirty = true;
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
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode', 'data-theme', 'class', 'style'] });

  // rising: every tower grows from the ground, the tallest first
  let grow = reduced ? 1 : 0;
  let lights = reduced ? 1 : 0;
  const rank = towers.map((t, i) => i).sort((a, b) => towers[b].n - towers[a].n);
  const delayOf = new Float32Array(towers.length);
  rank.forEach((i, r) => { delayOf[i] = (r / Math.max(1, towers.length)) * 0.5; });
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
  const seed = towers.map((t, i) => (i * 0.618034) % 1);
  let settling = false; // after the years stop, the city eases back to full height
  // what is on screen now, easing towards what the data says: floors and matched floors, and each tower's highlight
  const shown = towers.map(() => ({ n: 0, lit: 0, on: 0, back: 0, pulse: 0 }));
  const near0 = (a, b) => Math.abs(a - b) < 0.002;
  const place = (dt) => {
    const quick = reduced ? 1 : 1 - Math.exp(-dt * 9);
    const slow = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    let moving = false;
    let grown = false;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const o = shown[i];
      const g = Math.min(1, Math.max(0, (grow - delayOf[i]) / 0.5));
      const e = 1 - (1 - g) ** 3;
      const l = ease(Math.min(1, Math.max(0, (lights - delayOf[i] * 0.6) / 0.7)));
      const [n, nl] = countsOf(t);
      const wasN = o.n;
      if (cutoff == null && !settling) {
        o.n = n * e;
        o.lit = Math.min(o.n, nl * l);
      } else {
        o.n = near0(o.n, n) ? n : o.n + (n - o.n) * quick;
        o.lit = near0(o.lit, nl) ? nl : o.lit + (nl - o.lit) * quick;
        if (o.n !== n || o.lit !== nl) moving = true;
      }
      if (o.n !== wasN) grown = true;
      const on = i === hovered || i === selected ? 1 : 0;
      const back = selected != null && !on ? 1 : 0;
      o.on = near0(o.on, on) ? on : o.on + (on - o.on) * quick;
      o.back = near0(o.back, back) ? back : o.back + (back - o.back) * quick;
      // a floor that just arrived glows in and out, never at once
      const fresh = lapse && n - o.n > 0.05 ? 1 : 0;
      o.pulse += (fresh - o.pulse) * (fresh ? quick : slow);
      if (o.pulse < 0.004) o.pulse = 0;
      if (o.on !== on || o.back !== back || o.pulse) moving = true;
      const h = o.n * unit;
      mesh.setMatrixAt(i, h > 1e-3 ? m4.makeScale(SIDE, h, SIDE).setPosition(t.x, 0, t.z) : m4.makeScale(1e-4, 1e-4, 1e-4).setPosition(t.x, -0.2, t.z));
      const share = o.n > 0 ? Math.min(1, o.lit / o.n) : 0;
      shape.setXYZW(i, o.n, share * (right ?? 1), share, seed[i]);
      state.setXYZ(i, o.on, o.back, o.pulse);
      const foot = Math.min(1, h / 0.5);
      pool.setX(i, uniforms.uNight.value ? Math.min(0.5, 0.1 + o.lit * unit * 0.12) * Math.min(1, o.lit) * foot * (1 - o.back * 0.8) : Math.min(0.34, 0.16 + h * 0.03) * foot);
    }
    mesh.instanceMatrix.needsUpdate = true;
    shape.needsUpdate = true;
    state.needsUpdate = true;
    pool.needsUpdate = true;
    if (grown) renderer.shadowMap.needsUpdate = true;
    if (settling && !moving && !lapse) settling = false;
    dirty = moving;
  };
  const first = Math.min(...towers.flatMap((t) => (t.when?.length ? [t.when[0]] : [])));
  const last = Math.max(...towers.flatMap((t) => (t.when?.length ? [t.when.at(-1)] : [])));
  const canLapse = Number.isFinite(first) && Number.isFinite(last) && last > first;
  let lapse = null; // { t0, ms }

  // camera: from high above, down to a three-quarter view that fills the frame
  const homeTarget = new THREE.Vector3(cx, 0, cz);
  const homePos = new THREE.Vector3();
  const introPos = new THREE.Vector3();
  let dist = 20;
  const outline = [];
  for (const x of [minX - EDGE, maxX + EDGE]) for (const z of [minZ - EDGE, maxZ + EDGE]) outline.push(new THREE.Vector3(x, -BASE - 0.7, z));
  for (const i of rank.slice(0, 24)) outline.push(new THREE.Vector3(towers[i].x, heightOf(towers[i]) + TALLEST * 0.16, towers[i].z));
  const probe = camera.clone();
  const seen = new THREE.Vector3();
  const across = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const findHome = () => {
    probe.aspect = camera.aspect;
    probe.near = 0.1;
    probe.far = 1e5;
    probe.updateProjectionMatrix();
    homeTarget.set(cx, 0, cz);
    dist = Math.max(radius * 3, 14);
    const tan = Math.tan(THREE.MathUtils.degToRad(probe.fov / 2));
    for (let k = 0; k < 14; k++) {
      probe.position.copy(homeTarget).addScaledVector(VIEW, dist);
      probe.lookAt(homeTarget);
      probe.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of outline) {
        seen.copy(p).project(probe);
        x0 = Math.min(x0, seen.x); x1 = Math.max(x1, seen.x);
        y0 = Math.min(y0, seen.y); y1 = Math.max(y1, seen.y);
      }
      // middle of what is seen to the middle of the frame, then as near as still fits
      across.setFromMatrixColumn(probe.matrixWorld, 0);
      upward.setFromMatrixColumn(probe.matrixWorld, 1);
      homeTarget.addScaledVector(across, ((x0 + x1) / 2) * tan * probe.aspect * dist);
      // on a phone the card covers the top, so the city stands a little lower
      homeTarget.addScaledVector(upward, ((y0 + y1) / 2 + (probe.aspect < 1 ? 0.22 : 0)) * tan * dist);
      dist = Math.max(8, dist * Math.max((x1 - x0) / 1.86, (y1 - y0) / 1.84));
    }
    homePos.copy(homeTarget).addScaledVector(VIEW, dist);
    // nearly the same side it ends on: a wide swing would drag every small tower across the screen at once
    introPos.set(homeTarget.x + dist * 0.42, dist * 0.98, homeTarget.z + dist * 0.72);
    // a depth range that fits this city: too wide a range leaves too little precision, and nearby faces flicker
    camera.near = Math.max(0.4, dist * 0.02);
    camera.far = dist * 3 + span * 4;
    camera.updateProjectionMatrix();
    scene.fog.near = dist * 1.02;
    scene.fog.far = dist * 3.4;
  };
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.screenSpacePanning = false;
  // a camera move: position and target eased together
  let fly = null;
  let userMoved = false;
  let spinning = 0; // seconds since the slow turn began, so it starts gently
  const spinAfter = () => {
    if (userMoved) return;
    spinning = 0;
    controls.autoRotateSpeed = 0;
    controls.autoRotate = true;
  };
  const intro = () => ({ from: introPos.clone(), to: homePos.clone(), tFrom: homeTarget.clone(), tTo: homeTarget.clone(), home: true, t0: performance.now(), ms: INTRO_MS, then: spinAfter });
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
    const [hit] = raycaster.intersectObject(mesh, false);
    return hit?.instanceId ?? null;
  };
  const onMove = (ev) => {
    const i = pick(ev);
    if (i !== hovered) {
      hovered = i;
      dirty = true;
    }
    renderer.domElement.style.cursor = i == null ? 'grab' : 'pointer';
    onHover?.(i, ev.clientX, ev.clientY);
  };
  const onLeave = () => {
    hovered = null;
    dirty = true;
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

  let placedOnce = false;
  const size = () => {
    const w = el.clientWidth || 600;
    const h = el.clientHeight || 420;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    findHome();
    controls.minDistance = Math.max(4, camera.near * 5);
    controls.maxDistance = dist * 1.9;
    if (fly?.home) {
      fly.to.copy(homePos);
      fly.tTo.copy(homeTarget);
    } else if (!userMoved) {
      // keep the angle it has turned to, at the distance that fits the new size
      const dir = camera.position.clone().sub(controls.target);
      if (!placedOnce) dir.copy(VIEW);
      camera.position.copy(homeTarget).addScaledVector(dir.normalize(), dist);
      controls.target.copy(homeTarget);
    }
    placedOnce = true;
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();
  if (!reduced) {
    camera.position.copy(introPos);
    fly = intro();
  }
  controls.update();

  const v = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight, visible: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
  };
  const project = {
    tower: (i) => {
      const n = countsOf(towers[i])[0];
      return { ...toScreen(towers[i].x, shown[i].n * unit + 0.12, towers[i].z), empty: !n || shown[i].n < 0.2, n };
    },
    // a district's name is a plate on its own kerb: the point of the kerb nearest the viewer, sliding round it as the
    // city turns
    district: (k) => {
      const d = districts[k];
      const dx = camera.position.x - controls.target.x;
      const dz = camera.position.z - controls.target.z;
      const far = Math.hypot(dx, dz) || 1;
      const ux = dx / far;
      const uz = dz / far;
      const reach = Math.min(d.w / 2 / Math.max(Math.abs(ux), 1e-6), d.d / 2 / Math.max(Math.abs(uz), 1e-6));
      return toScreen(d.x + ux * reach, 0, d.z + uz * reach);
    },
  };

  let raf = 0;
  let alive = true;
  renderer.domElement.addEventListener('webglcontextlost', () => { if (alive) onLost?.(); });
  let riseFrom = performance.now();
  let before = riseFrom;
  let onScreen = true;
  const watch = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  watch.observe(el);
  const loop = (now) => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
    before = now;
    if (!onScreen && !lapse && !fly && grow >= 1 && lights >= 1) return; // scrolled away: nothing to draw
    if (grow < 1 || lights < 1) {
      grow = Math.min(1, Math.max(0, (now - riseFrom) / RISE_MS));
      lights = Math.min(1, Math.max(0, (now - riseFrom - LIGHTS_AT) / LIGHTS_MS));
      dirty = true;
    }
    if (lapse) {
      const k = Math.min(1, Math.max(0, (now - lapse.t0) / lapse.ms));
      cutoff = k >= 1 ? null : first + (last - first) * k;
      if (k >= 1) lapse = null;
      dirty = true;
      onTime?.(cutoff);
    }
    if (dirty) place(dt);
    if (ring.visible || selected != null) {
      if (selected != null) ring.position.set(towers[selected].x, 0.08, towers[selected].z);
      const want = selected != null ? 1 : 0;
      ringMat.opacity = reduced || near0(ringMat.opacity, want) ? want : ringMat.opacity + (want - ringMat.opacity) * (1 - Math.exp(-dt * 9));
      ring.visible = ringMat.opacity > 0;
    }
    if (fly) {
      const k = Math.min(1, Math.max(0, (now - fly.t0) / fly.ms));
      const e = ease(k);
      camera.position.lerpVectors(fly.from, fly.to, e);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, e);
      if (k >= 1) {
        const then = fly.then;
        fly = null;
        then?.();
      }
    }
    if (controls.autoRotate) {
      spinning += dt;
      controls.autoRotateSpeed = SPIN * Math.min(1, spinning / 2);
    }
    controls.update(dt);
    renderer.render(scene, camera);
    onFrame?.(project, now);
  };
  place(0);
  raf = requestAnimationFrame(loop);

  return {
    select(i) {
      selected = i;
      dirty = true;
      if (i != null) ringMat.opacity = Math.max(ringMat.opacity, 0.01);
    },
    /** Fly to a tower: close enough to read it, with the city still around it. */
    flyTo(i) {
      if (i == null || !towers[i]) return;
      const t = towers[i];
      const h = heightOf(t);
      const target = new THREE.Vector3(t.x, h * 0.45, t.z);
      const away = Math.max(h * 3.3, 13);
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
      if (fly) Object.assign(fly, { home: true, then: spinAfter });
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
      lights = 0;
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
      lights = 1;
      settling = true;
      lapse = { t0: performance.now(), ms };
      cutoff = first;
      dirty = true;
      onTime?.(cutoff);
    },
    /** Stop playing and show the whole city. */
    stop() {
      if (!lapse) return;
      lapse = null;
      cutoff = null;
      dirty = true;
      onTime?.(null);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeWatch.disconnect();
      controls.dispose();
      watch.disconnect();
      for (const x of trash) x.dispose();
      env.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers keep only a few of these, so give it back at once
      renderer.domElement.remove();
    },
  };
}

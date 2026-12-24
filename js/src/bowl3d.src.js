/*
 * LONGHAND: the 3D bowl. Source file; the site loads the bundled js/bowl3d.js.
 * After editing, rebuild with:  node tools/build-3d.mjs
 *
 * The bowl is built from the same data as the menu and the 2D drawings (js/data.js):
 *   bowl      a lathe-turned porcelain bowl with the cobalt strand band painted on a canvas texture
 *   clear     the broth (only for soup bowls)
 *   yellow    the noodles: tubes whose count and thickness come from the number of pulls (4 to 8)
 *   meat / white / red / green   the toppings named in the bowl's `tops` list
 *   sticks    chopsticks, and the strands they lift
 *
 *   const v = LH3D.create(canvas, { bowl, pull, mode: 'explode' | 'viewer' })
 *   v.setProgress(0..1)   scroll choreography: whole bowl → the five colours one by one → the lift
 *   v.setView('turn' | 'side' | 'top' | 'lift' | 'apart')
 *   v.setPull(4..8)       re-pull the noodles
 *   v.setBowl(bowl, pull) another bowl from the menu
 *   opts.onReady()        called after the first frame. The shaders compile in the background before it
 *                         (they used to block the page for about a second); snapshot mode builds at once
 *   v.snapshot()          a PNG data URL of the current frame (refs.html)
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, BoxGeometry,
  TorusGeometry, TubeGeometry, PlaneGeometry, CatmullRomCurve3, SplineCurve, Vector2, Vector3, MeshStandardMaterial, MeshPhysicalMaterial,
  MeshBasicMaterial, CanvasTexture, DirectionalLight, HemisphereLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  RepeatWrapping, Color, MathUtils, WebGLRenderTarget, HalfFloatType, LinearSRGBColorSpace, NoToneMapping,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const ART = window.LH_ART;
const TAU = Math.PI * 2;

/* which of the five colours each topping belongs to */
const LAYER = {
  radish: 'white', tofu: 'white', onion: 'white',
  chili: 'red', tomato: 'red',
  herb: 'green', greens: 'green', cucumber: 'green', pepper: 'green',
  beef: 'meat', chunk: 'meat', mince: 'meat', lamb: 'meat', mushroom: 'meat', egg: 'meat', peanut: 'meat',
};
const LIFT = { bowl: -1.05, clear: -0.42, yellow: 0.12, meat: 0.62, white: 1.0, red: 1.38, green: 1.76, sticks: 2.1 };
/* noodles by pull: how many strands are drawn, how thick, and how flat */
const NOODLE = {
  4: { n: 7, r: 0.15, flat: 0.2 },
  5: { n: 13, r: 0.06, flat: 0.38 },
  6: { n: 22, r: 0.034, flat: 1 },
  7: { n: 34, r: 0.024, flat: 1 },
  8: { n: 54, r: 0.0155, flat: 1 },
};

/* ───── the bowl ───── */
function profile() {
  const wallOut = new SplineCurve([new Vector2(0.68, 0.1), new Vector2(0.9, 0.22), new Vector2(1.22, 0.5), new Vector2(1.47, 0.8), new Vector2(1.6, 1.0), new Vector2(1.67, 1.065)]).getPoints(22);
  const wallIn = new SplineCurve([new Vector2(1.585, 1.045), new Vector2(1.43, 0.84), new Vector2(1.16, 0.53), new Vector2(0.82, 0.27), new Vector2(0.45, 0.15), new Vector2(0, 0.125)]).getPoints(22);
  const pts = [new Vector2(0, 0.03), new Vector2(0.5, 0.03), new Vector2(0.56, 0), new Vector2(0.66, 0)];
  const o0 = pts.length;
  pts.push(...wallOut);
  const o1 = pts.length - 1;
  pts.push(new Vector2(1.672, 1.09), new Vector2(1.64, 1.1), new Vector2(1.605, 1.085));
  const i0 = pts.length;
  pts.push(...wallIn);
  const n = pts.length - 1;
  return { pts, out: [o0 / n, o1 / n], inn: [i0 / n, 1] };
}
/* the painted band: three cobalt strands running round the bowl, between two brushed lines */
function glaze(P) {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const x = c.getContext('2d'), W = c.width, H = c.height;
  x.fillStyle = '#FBF9F3'; x.fillRect(0, 0, W, H);
  const Y = (v) => (1 - v) * H;
  const vOut = (t) => P.out[0] + (P.out[1] - P.out[0]) * t;
  const line = (v, w, a) => { x.globalAlpha = a; x.fillStyle = '#1F3BB8'; x.fillRect(0, Y(v) - w / 2, W, w); x.globalAlpha = 1; };
  line(vOut(0.97), 16, 0.95); line(vOut(0.56), 11, 0.9); line(vOut(0.5), 4, 0.7); line(vOut(0.08), 9, 0.85);
  x.strokeStyle = '#1F3BB8'; x.lineCap = 'round'; x.lineJoin = 'round';
  const mid = (Y(vOut(0.97)) + Y(vOut(0.56))) / 2, amp = Math.abs(Y(vOut(0.97)) - Y(vOut(0.56))) * 0.2, waves = 14;
  for (let k = 0; k < 3; k++) {
    x.lineWidth = 13 - k * 2; x.globalAlpha = 0.95 - k * 0.12;
    x.beginPath();
    for (let i = 0; i <= 512; i++) {
      const u = i / 512, yy = mid + (k - 1) * amp * 0.62 + Math.sin(u * waves * TAU + k * 0.7) * amp;
      if (i) x.lineTo(u * W, yy); else x.moveTo(u * W, yy);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
  const vi = P.inn[0] + (1 - P.inn[0]) * 0.07;
  line(vi, 9, 0.9); line(vi + 0.014, 3.5, 0.65);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 8;
  return t;
}

/* ───── noodles ───── */
function flatten(geo, curve, segs, radial, k) {
  const p = geo.attributes.position, c = new Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      p.setY(idx, c.y + (p.getY(idx) - c.y) * k);
    }
  }
  geo.computeVertexNormals();
}
function nest(pull, soup, seed) {
  const cfg = NOODLE[pull] || NOODLE[7], R = ART.rng(seed), geos = [];
  const Rn = soup ? 1.2 : 1.16, base = soup ? 0.87 : 0.5, h = soup ? 0.24 : 0.5;
  const top = (r) => base + h * (1 - Math.min(1, (r / Rn) * (r / Rn)));
  for (let i = 0; i < cfg.n; i++) {
    const th0 = R() * TAU, dir = R() < 0.5 ? -1 : 1, turns = 0.75 + R() * 0.9, f = 1.2 + R() * 1.6, ph = R(), lay = (i / cfg.n) * 0.8, ph2 = R() * TAU;
    const pts = [], N = 16;
    for (let k = 0; k <= N; k++) {
      const t = k / N, th = th0 + dir * t * turns * TAU;
      const r = Rn * (0.03 + 0.89 * Math.abs(Math.sin(Math.PI * (t * f + ph))));
      pts.push(new Vector3(Math.cos(th) * r, top(r) * (0.82 + 0.18 * lay) + Math.sin(t * 11 + ph2) * 0.03 - (soup ? 0.03 : 0), Math.sin(th) * r));
    }
    const curve = new CatmullRomCurve3(pts, false, 'centripetal'), segs = 64, radial = cfg.flat < 1 ? 6 : 5;
    const g = new TubeGeometry(curve, segs, cfg.r, radial, false);
    if (cfg.flat < 1) flatten(g, curve, segs, radial, cfg.flat);
    geos.push(g);
  }
  const merged = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  return { geo: merged, top, Rn, r: cfg.r * Math.min(1, cfg.flat + 0.3) };
}

/* ───── toppings: small parametric pieces placed on top of the nest ───── */
function toppings(bowl, N, add, seed) {
  const R = ART.rng(seed), soup = !!bowl.broth;
  const M = (color, o) => add.mat(Object.assign({ color, roughness: 0.6 }, o));
  const put = (type, geo, mat, x, z, lift, rot) => {
    const m = new Mesh(geo, mat);
    const r = Math.hypot(x, z);
    m.position.set(x, N.top(r) + N.r + (lift || 0), z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    add.to(LAYER[type], m);
    return m;
  };
  const sectorTypes = bowl.tops.filter((t) => !['chili', 'herb', 'peanut'].includes(t));
  const sector = (t) => (sectorTypes.indexOf(t) / Math.max(1, sectorTypes.length)) * TAU + 0.6;
  const arc = (type, count, rad, spread, fn) => {
    const a0 = sector(type);
    for (let i = 0; i < count; i++) {
      const a = a0 + ((i - (count - 1) / 2) / Math.max(1, count - 1)) * spread;
      fn(Math.cos(a) * rad, Math.sin(a) * rad, a, i);
    }
  };
  const scatter = (count, rMax, fn) => { for (let i = 0; i < count; i++) { const a = R() * TAU, r = Math.sqrt(R()) * rMax; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };

  for (const type of bowl.tops) {
    if (type === 'radish') {
      const g = new CylinderGeometry(0.175, 0.175, 0.035, 28), m = M('#F7F6EE', { roughness: 0.45, opacity: 0.96 });
      arc(type, 5, 0.78, 1.5, (x, z, a, i) => put(type, g, m, x, z, 0.02 + i * 0.012, [0.12, 0, 0.1 * (i % 2 ? 1 : -1)]));
    } else if (type === 'beef') {
      const g = new BoxGeometry(0.52, 0.04, 0.3, 4, 1, 2), m = M('#8A5536', { roughness: 0.75 }), m2 = M('#6E3F27', { roughness: 0.8 });
      arc(type, 5, 0.62, 1.35, (x, z, a, i) => put(type, g, i % 2 ? m : m2, x, z, 0.05 + i * 0.022, [0.28, -a + 1.2, 0.1]));
    } else if (type === 'chunk') {
      const g = new BoxGeometry(0.22, 0.2, 0.24), m = M('#5E2F1B', { roughness: 0.55 });
      arc(type, 6, 0.6, 1.5, (x, z, a, i) => put(type, g, m, x + (R() - 0.5) * 0.14, z + (R() - 0.5) * 0.14, 0.08, [R() * 0.6, R() * 3, R() * 0.6]));
    } else if (type === 'lamb') {
      const g = new BoxGeometry(0.36, 0.05, 0.22, 3, 1, 2), m = M('#8C5A3E', { roughness: 0.7 }), m2 = M('#5F3423', { roughness: 0.7 });
      arc(type, 8, 0.55, 2.0, (x, z, a, i) => put(type, g, i % 3 ? m : m2, x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.05 + R() * 0.08, [R() * 0.5, R() * 3, R() * 0.4]));
    } else if (type === 'mince') {
      const g = new SphereGeometry(0.055, 7, 6), m = M('#70432B', { roughness: 0.85 });
      scatter(34, 0.5, (x, z) => put(type, g, m, x, z, 0.03 + R() * 0.05).scale.set(1 + R() * 0.6, 0.7 + R() * 0.4, 1 + R() * 0.6));
    } else if (type === 'mushroom') {
      const g = new CylinderGeometry(0.17, 0.17, 0.05, 20), m = M('#CDAE84', { roughness: 0.6 }), m2 = M('#A97B4C', { roughness: 0.6 });
      arc(type, 5, 0.66, 1.4, (x, z, a, i) => put(type, g, i % 2 ? m : m2, x, z, 0.04 + i * 0.015, [0.2, a, 0.1]).scale.set(1.45, 1, 0.9));
    } else if (type === 'egg') {
      const g = new SphereGeometry(0.16, 12, 9), m = M('#F5C63F', { roughness: 0.5 }), m2 = M('#FBE48A', { roughness: 0.5 });
      arc(type, 9, 0.55, 3.2, (x, z, a, i) => put(type, g, i % 3 ? m : m2, x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.0).scale.set(1 + R() * 0.5, 0.32, 0.8 + R() * 0.5));
    } else if (type === 'tomato') {
      const g = new SphereGeometry(0.15, 12, 9), m = M('#D7381C', { roughness: 0.35 });
      arc(type, 6, 0.8, 3.4, (x, z, a) => put(type, g, m, x, z, 0.0, [0, a, 0]).scale.set(1.25, 0.5, 0.7));
    } else if (type === 'tofu') {
      const g = new BoxGeometry(0.34, 0.025, 0.1, 4, 1, 1), m = M('#EBD79C', { roughness: 0.7 });
      arc(type, 6, 0.7, 1.3, (x, z, a, i) => put(type, g, m, x, z, 0.03 + i * 0.012, [0.1, -a + 0.4 * (i % 2), 0.12]));
    } else if (type === 'greens') {
      const leaf = new SphereGeometry(0.2, 12, 8), stem = new SphereGeometry(0.11, 10, 8), ml = M('#2E7A3C', { roughness: 0.5 }), ms = M('#DDEBC4', { roughness: 0.4 });
      arc(type, 3, 0.72, 0.9, (x, z, a) => {
        put(type, leaf, ml, x, z, 0.03, [0, -a, 0]).scale.set(1.5, 0.22, 0.75);
        put(type, stem, ms, x * 0.72, z * 0.72, 0.04, [0, -a, 0]).scale.set(1.4, 0.4, 0.7);
      });
    } else if (type === 'cucumber') {
      const g = new BoxGeometry(0.36, 0.03, 0.035), m = M('#B5D99A', { roughness: 0.45 }), m2 = M('#3F8F4F', { roughness: 0.45 });
      arc(type, 12, 0.6, 1.4, (x, z, a, i) => put(type, g, i % 4 ? m : m2, x + (R() - 0.5) * 0.25, z + (R() - 0.5) * 0.25, 0.03 + R() * 0.06, [R() * 0.3, R() * 3, R() * 0.3]));
    } else if (type === 'pepper') {
      const g = new BoxGeometry(0.34, 0.03, 0.08, 3, 1, 1), m = M('#4E9A3F', { roughness: 0.35 });
      arc(type, 7, 0.6, 1.8, (x, z, a, i) => put(type, g, m, x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.06 + R() * 0.08, [R() * 0.4, R() * 3, R() * 0.4]));
    } else if (type === 'onion') {
      const g = new TorusGeometry(0.14, 0.02, 6, 14, Math.PI), m = M('#F1E4EC', { roughness: 0.4, opacity: 0.95 });
      arc(type, 7, 0.55, 2.2, (x, z, a, i) => put(type, g, m, x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.07 + R() * 0.06, [Math.PI / 2 + R() * 0.5, 0, R() * 3]));
    } else if (type === 'peanut') {
      const g = new SphereGeometry(0.05, 8, 6), m = M('#DDB87C', { roughness: 0.7 });
      scatter(16, 0.85, (x, z) => put(type, g, m, x, z, 0.05 + R() * 0.03).scale.set(1.35, 0.9, 0.9));
    } else if (type === 'chili') {
      /* the oil floats on a broth and coats a dry bowl; flakes ride on it */
      const pool = new SphereGeometry(1, 16, 8), mo = M('#C4220A', { roughness: 0.35, opacity: 0.94, emissive: '#7A0E00', emissiveIntensity: 0.55 }), flake = new BoxGeometry(0.035, 0.012, 0.03), mf = M('#8E1D08', { roughness: 0.5 });
      scatter(soup ? 11 : 7, soup ? 1.28 : 0.8, (x, z) => {
        const s = 0.08 + R() * 0.15, m = new Mesh(pool, mo), r = Math.hypot(x, z);
        m.position.set(x, soup ? Math.max(0.872, N.top(r) - 0.02 + (r < 0.9 ? N.r * 1.4 : 0)) : N.top(r) + N.r * 1.5, z);
        m.scale.set(s, soup ? 0.012 : 0.03, s * (0.7 + R() * 0.5));
        add.to('red', m);
      });
      scatter(46, soup ? 1.3 : 0.9, (x, z) => {
        const m = new Mesh(flake, mf), r = Math.hypot(x, z);
        m.position.set(x, Math.max(soup ? 0.876 : 0, N.top(r) + N.r * 1.6), z);
        m.rotation.y = R() * 3;
        add.to('red', m);
      });
    } else if (type === 'herb') {
      const leaf = new SphereGeometry(0.06, 7, 5), m1 = M('#3F8F4F', { roughness: 0.55 }), m2 = M('#2C6B3A', { roughness: 0.55 });
      const ring = new CylinderGeometry(0.032, 0.032, 0.05, 8, 1, true), m3 = M('#8DC063', { roughness: 0.5 });
      scatter(30, 0.62, (x, z, a, i) => put(type, leaf, i % 2 ? m1 : m2, x, z, 0.09 + R() * 0.08, [R() * 0.8, R() * 3, R() * 0.8]).scale.set(1.5, 0.22, 1));
      scatter(14, 0.8, (x, z) => put(type, ring, m3, x, z, 0.08 + R() * 0.05, [R() * 1.2, R() * 3, R() * 1.2]));
    }
  }
}

function shadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 12, 128, 128, 128);
  gr.addColorStop(0, 'rgba(4,8,30,.5)'); gr.addColorStop(0.45, 'rgba(4,8,30,.26)'); gr.addColorStop(0.8, 'rgba(4,8,30,.05)'); gr.addColorStop(1, 'rgba(4,8,30,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const m = new Mesh(new PlaneGeometry(3.6, 3.6), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ───── scroll choreography ───── */
const K = [
  { rx: 0.62, ry: 0.45, e: 0, lift: 0, focus: null },
  { rx: 0.36, ry: 0.85, e: 1, lift: 0, focus: 'clear' },
  { rx: 0.36, ry: 1.2, e: 1, lift: 0, focus: 'white' },
  { rx: 0.36, ry: 1.55, e: 1, lift: 0, focus: 'red' },
  { rx: 0.36, ry: 1.9, e: 1, lift: 0, focus: 'green' },
  { rx: 0.36, ry: 2.25, e: 1, lift: 0, focus: 'yellow' },
  { rx: 0.5, ry: 2.9, e: 0, lift: 1, focus: null },
];
const VIEWS = {
  turn: { rx: 0.62, ry: 0.45, e: 0, lift: 0 },
  side: { rx: 0.24, ry: 0.45, e: 0, lift: 0 },
  top: { rx: 1.5, ry: 0, e: 0, lift: 0 },
  lift: { rx: 0.42, ry: 0.5, e: 0, lift: 1 },
  apart: { rx: 0.34, ry: 0.9, e: 1, lift: 0 },
};
const smooth = (t) => t * t * (3 - 2 * t);

export function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

export function create(canvas, opts) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.snapshot });
  renderer.setPixelRatio(opts.snapshot ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure || 0.92;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  if (opts.bg) scene.background = new Color(opts.bg);
  scene.environmentIntensity = 0.55;
  scene.add(new HemisphereLight(0xffffff, 0x1b2550, 0.35));
  const key = new DirectionalLight(0xfff1dc, 2.0); key.position.set(3.5, 7, 4.5); scene.add(key);
  const rim = new DirectionalLight(0xa9bcff, 0.7); rim.position.set(-5, 3, -4); scene.add(rim);

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  const pivot = new Group();
  scene.add(pivot);
  const world = new Group();
  world.position.y = -0.62;
  pivot.add(world);
  const shade = shadow();
  shade.position.y = 0.002;
  world.add(shade);

  const layers = {};
  ['bowl', 'clear', 'yellow', 'meat', 'white', 'red', 'green', 'sticks'].forEach((n) => { layers[n] = new Group(); world.add(layers[n]); });
  let mats = [], owner = new Map(), built = [], liftGroup = null, sticks = null;
  const add = {
    mat(o) { const m = new MeshStandardMaterial(Object.assign({ metalness: 0, transparent: true }, o)); m.userData.base = m.opacity; return m; },
    to(layer, mesh) { layers[layer].add(mesh); built.push(mesh); if (!owner.has(mesh.material)) { owner.set(mesh.material, layer); mats.push(mesh.material); } },
  };

  /* the bowl itself is built once */
  const P = profile();
  const porcelain = new MeshPhysicalMaterial({ map: glaze(P), color: '#ffffff', roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.15, transparent: true });
  porcelain.userData.base = 1;
  const bowlMesh = new Mesh(new LatheGeometry(P.pts, 96), porcelain);
  layers.bowl.add(bowlMesh);
  owner.set(porcelain, 'bowl');

  let bowl = opts.bowl, pull = opts.pull || (bowl && bowl.pull) || 7, only = opts.only || null;
  const spread = opts.spread || 1; /* how far the layers separate; smaller on a small screen */

  function clear() {
    built.forEach((m) => { m.parent && m.parent.remove(m); if (m.geometry && !m.userData.shared) m.geometry.dispose(); });
    mats.forEach((m) => { if (m !== porcelain) m.dispose(); });
    if (sticks) layers.sticks.remove(sticks);
    if (liftGroup) layers.yellow.remove(liftGroup);
    built = []; mats = [porcelain]; owner = new Map([[porcelain, 'bowl']]);
    liftGroup = null; sticks = null;
  }
  function build() {
    clear();
    if (!bowl || (only && only.length === 1 && only[0] === 'bowl')) { dirty(); return; }
    const soup = !!bowl.broth, seed = ART.hash(bowl.id) + pull * 97;
    if (soup) {
      const broth = new Mesh(new CircleGeometry(1.44, 72), new MeshPhysicalMaterial({ color: bowl.broth, roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.12, transparent: true, opacity: 0.9 }));
      broth.material.userData.base = 0.9;
      broth.rotation.x = -Math.PI / 2; broth.position.y = 0.87;
      add.to('clear', broth);
    }
    const N = nest(pull, soup, seed);
    const noodleMat = add.mat({ color: '#EDC25A', roughness: 0.5 });
    add.to('yellow', new Mesh(N.geo, noodleMat));
    toppings(bowl, N, add, seed + 5);

    /* chopsticks: at rest across the rim, or lifting a bunch of strands */
    sticks = new Group();
    const wood = add.mat({ color: '#2B1A12', roughness: 0.5 });
    const stick = new CylinderGeometry(0.03, 0.02, 3.5, 10);
    [-0.05, 0.05].forEach((o) => { const m = new Mesh(stick, wood); m.rotation.z = Math.PI / 2; m.position.set(0, 0, o); m.userData.shared = false; sticks.add(m); built.push(m); });
    owner.set(wood, 'sticks'); mats.push(wood);
    layers.sticks.add(sticks);
    liftGroup = new Group();
    const R = ART.rng(seed + 9), cfg = NOODLE[pull] || NOODLE[7], strands = [];
    const count = Math.max(5, Math.min(14, Math.round(cfg.n * 0.3)));
    for (let i = 0; i < count; i++) {
      const a = R() * TAU, r0 = 0.1 + R() * 0.45, x1 = (R() - 0.5) * 0.34, z1 = (R() - 0.5) * 0.08, w = (R() - 0.5) * 0.3;
      const c = new CatmullRomCurve3([
        new Vector3(Math.cos(a) * r0, 0, Math.sin(a) * r0), new Vector3(Math.cos(a) * r0 * 0.55 + w, 0.3, Math.sin(a) * r0 * 0.55),
        new Vector3(x1 * 1.4 - w * 0.4, 0.68, z1), new Vector3(x1, 1, z1), new Vector3(x1 + 0.18, 1.02, z1 + 0.1),
      ]);
      const g = new TubeGeometry(c, 26, cfg.r * (cfg.flat < 1 ? 0.8 : 1), 5, false);
      strands.push(g);
    }
    const lm = new Mesh(mergeGeometries(strands), noodleMat);
    strands.forEach((g) => g.dispose());
    liftGroup.add(lm); built.push(lm);
    liftGroup.position.y = N.top(0) - 0.02;
    liftGroup.userData.top = N.top(0);
    layers.yellow.add(liftGroup);
    if (only) Object.keys(layers).forEach((n) => { layers[n].visible = only.includes(n); });
    dirty();
  }

  /* state */
  const cur = { rx: K[0].rx, ry: K[0].ry, e: 0, lift: 0 };
  const tgt = { ...cur };
  let focus = null, visible = true, raf = 0, last = performance.now();
  let drag = null, idleSpin = opts.mode === 'viewer' && !opts.still, aspect = 1, vel = 0, lastInput = 0, shownDeg = -1;
  const user = { rx: 0, ry: 0 };
  if (opts.view && VIEWS[opts.view]) { Object.assign(cur, VIEWS[opts.view]); Object.assign(tgt, VIEWS[opts.view]); }

  function frame() {
    /* pull the camera back just far enough for the bowl (and the exploded stack) to fit */
    const hNeed = 2.5 + cur.e * 2.9 * spread + cur.lift * 1.5, wNeed = 3.9, t = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const z = Math.max(hNeed / 2 / t, wNeed / 2 / (t * aspect)) / (opts.fill || 0.86);
    camera.position.set(0, 0.25 + cur.e * 0.35 * spread + cur.lift * 0.5, z);
    camera.lookAt(0, cur.e * 0.35 * spread + cur.lift * 0.5, 0);
  }
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, opts.width || r.width), h = Math.max(1, opts.height || r.height);
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    dirty();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);

  function apply(k) {
    let moving = false;
    for (const p of ['rx', 'ry', 'e', 'lift']) {
      const d = tgt[p] - cur[p];
      if (Math.abs(d) > 0.0005) { cur[p] += d * k; moving = true; } else cur[p] = tgt[p];
    }
    /* momentum after a release; in the scroll scene the user's turn then eases back to the pose */
    if (!drag && Math.abs(vel) > 0.0004) {
      if (opts.mode === 'viewer') tgt.ry += vel; else user.ry += vel;
      vel *= 0.93; moving = true;
    } else if (!drag) vel = 0;
    if (opts.mode !== 'viewer' && !drag && performance.now() - lastInput > 900 && (Math.abs(user.ry) > 0.0005 || Math.abs(user.rx) > 0.0005)) {
      user.ry *= 1 - k * 0.5; user.rx *= 1 - k * 0.5; moving = true;
    } else if (Math.abs(user.ry) > 0.0005 || Math.abs(user.rx) > 0.0005) moving = true;
    pivot.rotation.set(cur.rx + user.rx, cur.ry + user.ry, 0, 'XYZ');
    const deg = Math.round((((cur.ry + user.ry) % TAU + TAU) % TAU) * 57.2958);
    if (deg !== shownDeg && canvas.hasAttribute('role')) { shownDeg = deg; canvas.setAttribute('aria-valuenow', String(deg)); canvas.setAttribute('aria-valuetext', 'Turned ' + deg + ' degrees'); }
    const e = cur.e;
    for (const n in layers) layers[n].position.y = LIFT[n] * e * spread;
    shade.material.opacity = 1 - 0.7 * e;
    if (sticks && liftGroup) {
      const l = cur.lift, top = liftGroup.userData.top;
      liftGroup.scale.y = Math.max(0.0001, l * 1.5);
      liftGroup.visible = l > 0.01;
      /* at rest the sticks lie across the rim; lifting, they come to the middle and rise */
      sticks.position.set(lerp(0.2, 0.4, l), lerp(1.13, top + 1.5 + 0.03, l), lerp(-1.1, 0.02, l));
      sticks.rotation.set(0, lerp(0.5, 0.25, l), lerp(0, 0.12, l));
    }
    for (const m of mats) {
      const o = owner.get(m);
      const dim = focus && o !== focus ? (o === 'bowl' ? 0.3 : 0.1) : 1;
      const want = dim * (m.userData.base ?? 1);
      if (Math.abs(m.opacity - want) > 0.004) { m.opacity += (want - m.opacity) * k; moving = true; } else m.opacity = want;
      m.depthWrite = m.opacity > 0.8;
    }
    frame();
    return moving;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (idleSpin && !drag) tgt.ry += dt * 0.22;
    const moving = apply(1 - Math.exp(-dt * 6));
    if (!prepared) return;
    renderer.render(scene, camera);
    if (visible && (moving || idleSpin || drag)) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  function dirty() { wake(); }

  /* getting ready. Asking a shader for its uniforms waits until the driver has compiled it, so every shader is
     handed over first, polled until it is done, and only then used. `prepared` holds back all drawing until then. */
  let prepared = false, dead = false, room = null, pmrem = null;
  function light() { if (!scene.environment) scene.environment = (pmrem || new PMREMGenerator(renderer)).fromScene(room || new RoomEnvironment(), 0.04).texture; }
  function finish() {
    if (prepared || dead) return;
    light();
    prepared = true;
    apply(1);
    renderer.render(scene, camera);
    wake();
    if (opts.onReady) opts.onReady();
  }
  async function prepare() {
    const pause = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 30)));
    try {
      renderer.debug.checkShaderErrors = false;
      /* the room that lights the bowl is drawn into a linear half-float cube, without tone mapping: compile it for that */
      room = new RoomEnvironment();
      const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace, depthBuffer: true });
      const tone = renderer.toneMapping;
      renderer.toneMapping = NoToneMapping;
      renderer.setRenderTarget(rt);
      const cam = new PerspectiveCamera(90, 1, 0.1, 100);
      /* the two filter shaders are private to PMREMGenerator and made on first use: let it run once with
         drawing switched off, then compile what it made */
      const gen = new PMREMGenerator(renderer), draw = renderer.render, filters = new Scene();
      renderer.render = () => {};
      try { gen.fromScene(room, 0.04).dispose(); } finally { renderer.render = draw; }
      [gen._ggxMaterial, gen._blurMaterial].forEach((m) => { if (m) filters.add(new Mesh(new PlaneGeometry(1, 1), m)); });
      pmrem = gen;
      renderer.setRenderTarget(rt);
      const warm = Promise.all([renderer.compileAsync(room, cam), renderer.compileAsync(filters, cam)]);
      renderer.setRenderTarget(null);
      renderer.toneMapping = tone;
      await warm; await pause();
      if (prepared || dead) return;
      light();
      rt.dispose();
      await pause();
      if (prepared || dead) return;
      apply(1);
      await renderer.compileAsync(scene, camera);
      await pause();
    } catch (e) { /* no async compile: finish() still builds it the plain way */ }
    finish();
  }

  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); });
  io.observe(canvas);

  /* grab: in the viewer a turn stays where you leave it; in the scroll scene it is added on top of the
     choreographed pose and eases back once you let go. Both keep a little momentum, and both take arrow keys. */
  if (!opts.snapshot) {
    const viewerMode = opts.mode === 'viewer';
    const turn = (dx, dy) => {
      if (viewerMode) { tgt.ry += dx; tgt.rx = MathUtils.clamp(tgt.rx + dy, 0.05, 1.55); }
      else { user.ry += dx; user.rx = MathUtils.clamp(user.rx + dy * 0.6, -0.3, 0.5); }
      lastInput = performance.now();
      wake();
    };
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'slider');
    canvas.setAttribute('aria-valuemin', '0');
    canvas.setAttribute('aria-valuemax', '360');
    canvas.setAttribute('aria-orientation', 'horizontal');
    if (!canvas.getAttribute('aria-label')) canvas.setAttribute('aria-label', 'The bowl in 3D. Drag it, or use the arrow keys, to turn it.');
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; vel = 0; idleSpin = false; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} wake(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      vel = (e.clientX - drag.x) * 0.01;
      turn(vel, (e.clientY - drag.y) * 0.006);
      drag = { x: e.clientX, y: e.clientY };
    });
    const end = () => { drag = null; lastInput = performance.now(); wake(); };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.35, 0], ArrowRight: [0.35, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
      if (!d) return;
      e.preventDefault();
      idleSpin = false;
      turn(d[0], d[1]);
    });
  }

  resize();
  build();
  /* a canvas that only draws inside an animation loop is blank in a hidden tab: finish() draws once itself */
  if (opts.snapshot || opts.now) finish(); else prepare();

  return {
    setProgress(p) {
      const n = K.length - 1, x = MathUtils.clamp(p, 0, 1) * n;
      const i = Math.min(n - 1, Math.floor(x)), t = smooth(MathUtils.clamp((x - i - 0.18) / 0.64, 0, 1));
      const a = K[i], b = K[i + 1];
      for (const k of ['rx', 'ry', 'e', 'lift']) tgt[k] = a[k] + (b[k] - a[k]) * t;
      focus = (t < 0.5 ? a : b).focus;
      wake();
      return t < 0.5 ? i : i + 1;
    },
    setView(name) {
      const v = VIEWS[name] || VIEWS.turn;
      idleSpin = false;
      const turns = Math.round((cur.ry - v.ry) / TAU);
      tgt.ry = v.ry + turns * TAU; tgt.rx = v.rx; tgt.e = v.e; tgt.lift = v.lift;
      focus = null;
      wake();
    },
    setPull(n) { if (n !== pull) { pull = n; build(); } },
    setBowl(b, n) { bowl = b; pull = n || b.pull; build(); },
    spin(on) { idleSpin = on; wake(); },
    /* jump straight to the target and draw now (tests, snapshots, reduced motion) */
    settle() { finish(); apply(1); apply(1); renderer.render(scene, camera); },
    snapshot() { finish(); apply(1); apply(1); renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); clear(); renderer.dispose(); },
  };
}

window.LH3D = { create, supported };

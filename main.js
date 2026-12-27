import * as THREE from 'three';
import { createWorld, step, ARENA, ATTACKS } from './sim.js';
import { HEROES, KINDS, ITEMS, STAGES } from './data.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Scena ----------
const sky = new THREE.HemisphereLight(0xaebcff, 0x3a2348, 1.8);
scene.add(sky);
let level = new THREE.Group();
const sun = new THREE.DirectionalLight(0xfff0dd, 2.4);
sun.position.set(-6, 14, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 14, bottom: -14 });
scene.add(sun);

const toon = (color) => new THREE.MeshToonMaterial({ color });
const glow = (color) => new THREE.MeshBasicMaterial({ color });
function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  level.add(m);
  return m;
}
function windows() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#20264f';
  g.fillRect(0, 0, 64, 128);
  for (let y = 6; y < 122; y += 12) for (let x = 6; x < 58; x += 14) {
    g.fillStyle = Math.random() < 0.45 ? ['#ffd98a', '#ff8fb8', '#8fe4ff'][Math.floor(Math.random() * 3)] : '#171b3b';
    g.fillRect(x, y, 8, 7);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function shape(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  level.add(m);
  return m;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const spread = (n, fn) => { for (let i = 0; i < n; i++) fn(-33 + (66 * (i + Math.random() * 0.6)) / n, i); };
const THEMES = {
  city: { sky: 0x151a3d, floor: 0x4a4f78, light: 1.8, build() {
    for (let i = 0; i < 16; i++) {
      const h = rnd(9, 22);
      box(4, h, 4, new THREE.MeshBasicMaterial({ map: windows() }), -34 + i * 4.6, h / 2 - 3, -13 - Math.random() * 6);
    }
    [0xff3d81, 0x35e0ff, 0xffc53d, 0x9c5cff].forEach((c, i) => {
      box(0.25, 5, 0.25, toon(0x2b2f52), -12 + i * 8, 2.5, -6.2);
      box(1.1, 1.5, 0.3, glow(c), -12 + i * 8, 4.3, -6);
    });
  } },
  forest: { sky: 0x9fd8c4, floor: 0x6f9a4e, light: 2.2, build() {
    spread(60, (x) => {
      const h = rnd(8, 15);
      const m = shape(new THREE.CylinderGeometry(0.16, 0.2, h, 8), toon(Math.random() < 0.5 ? 0x5fa845 : 0x7dbb52), x, h / 2, rnd(-16, -7));
      m.rotation.z = rnd(-0.07, 0.07);
    });
    spread(30, (x) => shape(new THREE.IcosahedronGeometry(rnd(1.2, 2.6), 0), toon(0x3f8a48), x, rnd(5, 11), rnd(-17, -9)));
    spread(12, (x) => shape(new THREE.DodecahedronGeometry(rnd(0.3, 0.7)), toon(0x8b9488), x, 0.2, -6.3));
  } },
  snow: { sky: 0xb9d4ee, floor: 0xe8f1fb, light: 1.9, build() {
    spread(9, (x) => shape(new THREE.ConeGeometry(rnd(6, 9), rnd(10, 17), 5), toon(0x9db9d6), x, 4, rnd(-34, -26)));
    box(16, 6, 5, toon(0x8c3b3b), 0, 3, -13);
    for (const [w, y] of [[20, 6.4], [14, 9]]) shape(new THREE.ConeGeometry(w / 1.7, 2.6, 4), toon(0x33465f), 0, y + 0.9, -13).rotation.y = Math.PI / 4;
    for (const x of [-11, 11]) {
      box(0.5, 6, 0.5, toon(0xc23b3b), x - 2, 3, -7);
      box(0.5, 6, 0.5, toon(0xc23b3b), x + 2, 3, -7);
      box(6, 0.5, 0.6, toon(0xc23b3b), x, 5.8, -7);
    }
    spread(16, (x) => shape(new THREE.ConeGeometry(1.4, rnd(3, 5), 7), toon(0x3f6b62), x, 1.8, rnd(-22, -17)));
  } },
  lava: { sky: 0x2a0f14, floor: 0x54404a, light: 1.5, build() {
    box(70, 0.2, 10, glow(0xff5a1f), 0, -0.3, -12);
    spread(26, (x) => shape(new THREE.ConeGeometry(rnd(1, 2.4), rnd(4, 13), 6), toon(0x3b2730), x, 2.5, rnd(-24, -17)));
    spread(20, (x) => { shape(new THREE.ConeGeometry(rnd(0.6, 1.5), rnd(4, 8), 6), toon(0x2e1f27), x, 13, rnd(-15, -9)).rotation.x = Math.PI; });
    spread(14, (x) => box(rnd(0.6, 1.8), 0.03, 0.12, glow(0xff7a2b), x, 0.02, rnd(-5, 5)));
  } },
  palace: { sky: 0x1d1030, floor: 0x3c2a55, light: 1.7, build() {
    box(70, 20, 1, toon(0x2a1a40), 0, 8, -12);
    box(70, 0.03, 3, toon(0x8c1d3f), 0, 0.01, 0);
    for (let x = -30; x <= 30; x += 6) {
      shape(new THREE.CylinderGeometry(0.7, 0.8, 14, 12), toon(0x6b4c96), x, 7, -8);
      box(1.8, 5, 0.1, toon(0xa3224d), x + 3, 6.5, -11.4);
      shape(new THREE.OctahedronGeometry(0.4), glow(0xc77dff), x + 3, 2.6, -8);
    }
  } },
};
function loadLevel(i) {
  scene.remove(level);
  level.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
  level = new THREE.Group();
  scene.add(level);
  const t = THEMES[STAGES[i].theme];
  scene.background = new THREE.Color(t.sky);
  scene.fog = new THREE.Fog(t.sky, 22, 60);
  sky.intensity = t.light;
  box(70, 1, 14, toon(t.floor), 0, -0.5, 0).receiveShadow = true;
  const line = toon(new THREE.Color(t.floor).multiplyScalar(0.72));
  for (let x = -33; x <= 33; x += 3) box(0.05, 0.02, 13, line, x, 0.01, 0);
  box(70, 0.3, 0.4, line, 0, 0.15, -6.6);
  t.build();
}

// ---------- Postacie ----------
const LOOK = {
  ren: { skin: 0xffd3b0, hair: 0xe2332f, top: 0x23263a, legs: 0x8c1d2f, trim: 0xffb02e, extra: ['scarf'] },
  yuki: { skin: 0xffe0cc, hair: 0xa8e6ff, top: 0xf2f5ff, legs: 0x244c8f, trim: 0x2f8cff, extra: ['tail'] },
  kaito: { skin: 0xf3c49c, hair: 0x1f2a4d, top: 0x2f6fb5, legs: 0xe9edf5, trim: 0xd9dde8, extra: ['tail'] },
  mei: { skin: 0xffdcc4, hair: 0xffd15c, top: 0xffffff, legs: 0xf08fb0, trim: 0xff6f9f, extra: ['buns'] },
  hana: { skin: 0xf5c9a4, hair: 0x6b3f22, top: 0x3f9a5a, legs: 0x5b4630, trim: 0xe8d9a0, extra: ['tail', 'scarf'] },
  shin: { skin: 0xf0c8a6, hair: 0x2b2e3b, top: 0x3a3f58, legs: 0x262a3d, trim: 0xb23bff, extra: ['mask', 'scarf'] },
  goro: { skin: 0xc98d62, hair: 0xffe14a, top: 0x5a3fa0, legs: 0x2d2550, trim: 0xffd400, extra: ['pads'] },
  tora: { skin: 0xf2bd8c, hair: 0xff8c1a, top: 0xf0f0f0, legs: 0x2a2a2a, trim: 0xff8c1a, extra: ['ears'] },
  bandit: { skin: 0xd9a27c, hair: 0x2b2b33, top: 0x5c7a3b, legs: 0x3d3a35, trim: 0x20241a, extra: [] },
  hunter: { skin: 0xd9a27c, hair: 0x7a4a24, top: 0x8a6a3a, legs: 0x4a3a24, trim: 0x3a5a2a, extra: ['hat'] },
  brute: { skin: 0xc48a63, hair: 0x5a2a1a, top: 0xb5542f, legs: 0x33333d, trim: 0x15151c, extra: ['pads'] },
  jack: { skin: 0xf0c39c, hair: 0xe6d24a, top: 0x3b6ea5, legs: 0x2b3a55, trim: 0xe05a3a, extra: [] },
  monk: { skin: 0xe3b088, hair: 0xe3b088, top: 0xe08a2a, legs: 0xc46f1c, trim: 0x7a3a10, extra: ['bald'] },
  sorcerer: { skin: 0xe6c3ad, hair: 0x7a3dc2, top: 0x43206e, legs: 0x2a1545, trim: 0xff7bd5, extra: ['hat'] },
  wolf: { skin: 0xb9a08c, hair: 0x7f8796, top: 0x4a4f5e, legs: 0x2b2e38, trim: 0xd9dde8, extra: ['ears', 'tail'] },
  knight: { skin: 0x9aa3b5, hair: 0x8791a6, top: 0xaab3c6, legs: 0x6d768a, trim: 0xb23a3a, extra: ['bald', 'pads'] },
  oni: { skin: 0xc94b45, hair: 0xf4f0e6, top: 0x2a1a22, legs: 0x4a2030, trim: 0xffc53d, extra: ['horns'] },
  wraith: { skin: 0xb9c4d9, hair: 0x2a0f3a, top: 0x3a1450, legs: 0x1c0a2a, trim: 0xe0364f, extra: ['ears', 'scarf'] },
  shogun: { skin: 0xe3b088, hair: 0x15151c, top: 0x9c1f2e, legs: 0x2a1a1a, trim: 0xffc53d, extra: ['horns', 'pads'] },
  dragon: { skin: 0x7fb069, hair: 0xffe9a8, top: 0x14524a, legs: 0x0d332f, trim: 0xff7a2b, extra: ['horns', 'tail'] },
  emperor: { skin: 0xd8d0e8, hair: 0xf0ecff, top: 0x1a1028, legs: 0x120a1e, trim: 0xb23bff, extra: ['horns', 'pads', 'scarf'] },
};
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0b0d1c, side: THREE.BackSide });

function part(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  const o = new THREE.Mesh(geo, outlineMat);
  o.scale.setScalar(1.1);
  m.add(o);
  parent.add(m);
  return m;
}
const G = {
  ball: new THREE.SphereGeometry(1, 20, 16),
  limb: new THREE.CapsuleGeometry(0.1, 0.3, 4, 10),
  torso: new THREE.CapsuleGeometry(0.24, 0.36, 6, 14),
  spike: new THREE.ConeGeometry(0.13, 0.42, 6),
  belt: new THREE.CylinderGeometry(0.25, 0.25, 0.1, 14),
};
function limb(parent, upper, lower, end, x, y, z) {
  const a = new THREE.Group();
  a.position.set(x, y, z);
  parent.add(a);
  part(a, G.limb, upper, 0, -0.2, 0);
  const b = new THREE.Group();
  b.position.y = -0.42;
  a.add(b);
  part(b, G.limb, lower, 0, -0.18, 0);
  part(b, G.ball, end, 0.03, -0.42, 0, 0.14, 0.12, 0.13);
  return { a, b };
}

function buildFighter(kind) {
  const c = LOOK[kind];
  const mats = Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'extra').map(([k, v]) => [k, toon(v)]));
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);
  part(body, G.torso, mats.top, 0, 0.35, 0);
  part(body, G.belt, mats.trim, 0, 0.08, 0);
  const head = new THREE.Group();
  head.position.y = 1;
  body.add(head);
  part(head, G.ball, mats.skin, 0, 0, 0, 0.3, 0.31, 0.29);
  part(head, G.ball, mats.hair, -0.06, 0.08, 0, 0.31, 0.29, 0.32);
  for (const z of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(G.ball, glow(0x14182c));
    eye.position.set(0.28, -0.02, z);
    eye.scale.set(0.03, 0.075, 0.045);
    head.add(eye);
    const shine = new THREE.Mesh(G.ball, glow(0xffffff));
    shine.position.set(0.308, 0.015, z + 0.012);
    shine.scale.setScalar(0.016);
    head.add(shine);
  }
  // Fryzura: kolce z tyłu i nad czołem
  const has = (e) => c.extra.includes(e);
  if (!has('bald') && !has('hat')) for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = part(head, G.spike, mats.hair, Math.cos(a) * 0.2 - 0.07, 0.27, Math.sin(a) * 0.22);
    s.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
  }
  if (has('tail')) part(head, G.limb, mats.hair, -0.36, -0.12, 0, 1.2, 1.6, 1.2).rotation.z = -0.35;
  if (has('scarf')) part(body, G.belt, mats.trim, 0, 0.7, 0, 0.8, 1.4, 0.8);
  if (has('mask')) part(head, G.ball, mats.top, 0.03, -0.14, 0, 0.29, 0.14, 0.27);
  if (has('hat')) {
    part(head, G.belt, mats.top, 0, 0.18, 0, 1.9, 0.6, 1.9);
    part(head, G.spike, mats.top, 0, 0.42, 0, 1.9, 1.2, 1.9);
  }
  for (const z of [-0.17, 0.17]) {
    if (has('horns')) part(head, G.spike, mats.trim, 0.12, 0.42, z, 0.8, 1.2, 0.8);
    if (has('ears')) part(head, G.spike, mats.hair, -0.02, 0.4, z * 1.1, 1, 0.9, 1);
    if (has('buns')) part(head, G.ball, mats.hair, -0.08, 0.3, z * 1.5, 0.14, 0.14, 0.14);
    if (has('pads')) part(body, G.ball, mats.trim, 0, 0.66, z * 1.9, 0.19, 0.15, 0.17);
  }

  root.scale.setScalar(KINDS[kind].scale || 1);
  const bar = new THREE.Group();
  if (!HEROES[kind]) {
    const plane = new THREE.PlaneGeometry(1, 0.1);
    const back = new THREE.Mesh(plane, glow(0x0b0d1c));
    back.scale.set(1.06, 1.6, 1);
    bar.fill = new THREE.Mesh(plane, glow(0xff4664));
    bar.fill.position.z = 0.01;
    bar.add(back, bar.fill);
  }
  scene.add(root, bar);
  return {
    root, body, head, bar, mats: Object.values(mats),
    armL: limb(body, mats.top, mats.skin, mats.trim, 0, 0.62, -0.32),
    armR: limb(body, mats.top, mats.skin, mats.trim, 0, 0.62, 0.32),
    legL: limb(body, mats.legs, mats.legs, mats.trim, 0, 0, -0.14),
    legR: limb(body, mats.legs, mats.legs, mats.trim, 0, 0, 0.14),
  };
}

// Pozy: kąty [ramięL, łokiećL, ramięP, łokiećP, nogaL, kolanoL, nogaP, kolanoP, pochylenie]; + = do przodu
const POSE = {
  idle: [0.6, 1.5, 0.3, 1.7, 0.25, -0.35, -0.25, -0.2, 0.05],
  punch1: [0.4, 1.9, 1.55, 0, 0.5, -0.5, -0.5, -0.1, 0.2],
  punch2: [1.55, 0, 0.2, 1.9, -0.5, -0.1, 0.5, -0.5, 0.25],
  upper: [-0.5, 1, 2.7, 0.2, 0.6, -0.9, -0.6, 0, -0.15],
  kick: [-0.7, 1, 0.8, 1.5, 0.4, -1.9, 1.35, 0, -0.35],
  jump: [1.8, 0.8, -0.7, 0.8, 1, -1.6, 0.1, -0.9, 0.1],
  block: [1.5, 1.8, 1.3, 1.9, 0.5, -0.8, -0.3, -0.6, 0.15],
  cast: [1.5, 0.1, 1.5, 0.1, 0.6, -0.6, -0.6, 0, 0.1],
  wind: [0.9, 1.6, -1.2, 1.8, 0.1, -0.5, -0.4, -0.3, -0.25],
  hurt: [-0.6, 0.4, -0.9, 0.4, 0.3, -0.6, -0.1, -0.4, -0.5],
  run: [0.8, 1.6, -0.8, 1.6, 1.1, -1.2, -0.8, -0.8, 0.45],
  runattack: [-0.6, 0.9, 1.7, 0, -0.5, -0.9, 0.9, -0.2, 0.55],
  dash: [-0.8, 0.8, -0.8, 0.8, 0.9, -1.5, -0.5, -0.9, 0.5],
  dashkick: [-0.8, 0.9, 0.6, 1.4, -0.6, -1.4, 1.6, 0, -0.5],
  roll: [1.6, 2, 1.6, 2, 1.9, -2.2, 1.9, -2.2, 0.9],
  dizzy: [0.1, 0.2, -0.1, 0.2, 0.2, -0.4, -0.1, -0.3, 0.35],
  broken: [-0.9, 0.3, -1.1, 0.3, 0.4, -0.6, -0.3, -0.3, -0.4],
  frozen: [0.9, 0.9, -0.5, 1, 0.4, -0.5, -0.3, -0.3, -0.1],
  catch: [1.5, 0.3, 1.4, 0.6, 0.4, -0.5, -0.4, -0.2, 0.15],
  caught: [-0.3, 0.3, -0.4, 0.3, 0.1, -0.5, -0.1, -0.4, -0.2],
  fall: [2, 0.4, 2.4, 0.3, 0.6, -0.7, 0.2, -0.4, 0],
  throw: [1.8, 0.1, 1.9, 0.1, 0.6, -0.6, -0.6, 0, 0.35],
  pick: [0.8, 0.2, 0.8, 0.2, 0.9, -1.5, 0.5, -1.3, 0.8],
  drink: [0.3, 1.5, 1.9, 1.7, 0.1, -0.2, -0.1, -0.2, -0.15],
  swing: [0.4, 1.4, 1.5, 0.1, 0.5, -0.5, -0.5, -0.1, 0.25],
  down: [2.2, 0.3, 2.5, 0.2, 0.3, -0.3, 0, -0.1, 0],
};
const models = new Map();

function animate(f, m, dt, time) {
  let p = POSE[f.state] || POSE.idle;
  if (f.state === 'cast' && f.move.type === 'rush') p = POSE.dashkick;
  if (f.state === 'cast' && (f.move.type === 'upper' || f.move.type === 'nova')) p = f.t < f.move.at ? POSE.roll : POSE.upper;
  if (f.state === 'walk' || f.state === 'run') {
    const fast = f.state === 'run';
    const s = Math.sin(time * (fast ? 17 : 12)) * (fast ? 1.2 : 0.8);
    p = [s, 1.1, -s, 1.1, -s, Math.min(0, -s) - 0.2, s, Math.min(0, s) - 0.2, fast ? 0.45 : 0.2];
  }
  if (f.item && ITEMS[f.item.kind].heavy) p = [2.9, 0.1, 2.9, 0.1, ...p.slice(4)];
  const lying = f.state === 'down' || f.state === 'fall';
  const k = 1 - Math.exp(-(ATTACKS[f.state] ? 40 : 16) * dt);
  const to = (o, v) => { o.rotation.z += (v - o.rotation.z) * k; };
  [m.armL.a, m.armL.b, m.armR.a, m.armR.b, m.legL.a, m.legL.b, m.legR.a, m.legR.b].forEach((o, i) => to(o, p[i]));
  to(m.body, lying ? 1.5 : f.state === 'dizzy' ? -p[8] + Math.sin(time * 7) * 0.2 : -p[8]);
  const low = lying && f.y < 0.3 ? 0.3 : f.state === 'roll' || f.state === 'pick' ? 0.6 : 0.95 + Math.sin(time * 4 + f.id) * 0.02;
  m.body.position.y += (low - m.body.position.y) * k;

  m.root.position.set(f.x, f.y, f.z);
  const turn = f.face > 0 ? -0.35 : Math.PI + 0.35; // lekki obrót twarzy do kamery
  m.root.rotation.y += (turn - m.root.rotation.y) * (1 - Math.exp(-20 * dt));
  m.root.visible = (f.state === 'roll' || f.inv <= 0 || Math.sin(time * 40) > -0.3) && (f.hidden <= 0 || (f.team === 'hero' && Math.sin(time * 25) > 0.4));
  const tint = f.state === 'hurt' && f.t < 0.1 ? 0xaa3333 : f.state === 'frozen' ? 0x2a86c8 : f.burn > 0 ? 0xc84a10 : f.state === 'wind' ? 0x552200 : 0;
  for (const mat of m.mats) mat.emissive.setHex(tint);

  if (m.bar.fill) {
    const r = f.hp / f.max;
    m.bar.position.set(f.x, f.y + 2.55 * (KINDS[f.kind].scale || 1), f.z);
    m.bar.quaternion.copy(camera.quaternion);
    m.bar.fill.scale.x = Math.max(0.001, r);
    m.bar.fill.position.x = (r - 1) / 2;
    m.bar.visible = f.hp > 0;
  }
}
function dropFighter(id) {
  const m = models.get(id);
  scene.remove(m.root, m.bar);
  m.mats.forEach((x) => x.dispose());
  models.delete(id);
}

// ---------- Pociski i iskry ----------
const COLORS = { fire: 0xff8a2b, ice: 0x7fe3ff, wind: 0x9dffc4, light: 0xfff2a0, bolt: 0xffe600, dark: 0xb23bff, none: 0xffe08a, block: 0xffffff };
const shotModels = new Map();
const sparks = [];
const sparkGeo = new THREE.OctahedronGeometry(0.11);
let shake = 0;
function burst(e, color, n, power) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, glow(color));
    m.position.set(e.x, e.y, e.z);
    scene.add(m);
    const a = Math.random() * Math.PI * 2;
    sparks.push({ m, vx: Math.cos(a) * power, vy: Math.sin(a) * power + 2, vz: (Math.random() - 0.5) * power, t: 0.4 });
  }
}
const SHOT_GEO = {
  ball: new THREE.IcosahedronGeometry(0.36, 1),
  ice: new THREE.OctahedronGeometry(0.4),
  spike: new THREE.ConeGeometry(0.5, 2, 5),
  star: new THREE.OctahedronGeometry(0.2),
  arrow: new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6).rotateZ(Math.PI / 2),
};
function ring(e) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 40), new THREE.MeshBasicMaterial({ color: COLORS[e.element], transparent: true }));
  m.rotation.x = Math.PI / 2;
  m.position.set(e.x, 0.3, e.z);
  scene.add(m);
  rings.push({ m, t: 0, r: e.radius });
}
const rings = [];
const itemModels = new Map();
function buildItem(kind) {
  const g = new THREE.Group();
  const cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 12);
  const cube = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  if (kind === 'milk' || kind === 'cola') {
    part(g, cyl(0.13, 0.34), toon(kind === 'milk' ? 0xffffff : 0x2f8cff), 0, 0.17, 0);
    part(g, cyl(0.06, 0.14), toon(kind === 'milk' ? 0xe04a4a : 0xffd400), 0, 0.4, 0);
  } else if (kind === 'crate') {
    part(g, cube(0.95, 0.9, 0.9), toon(0xb07a3f), 0, 0.45, 0);
    part(g, cube(1, 0.12, 0.95), toon(0x7d5226), 0, 0.45, 0);
  } else if (kind === 'boulder') part(g, new THREE.DodecahedronGeometry(0.55), toon(0x8b8f99), 0, 0.5, 0);
  else if (kind === 'boomerang') {
    part(g, cube(0.12, 0.5, 0.08), toon(0xe0912f), 0, 0.2, 0).rotation.z = 0.7;
    part(g, cube(0.12, 0.5, 0.08), toon(0xe0912f), 0, 0.5, 0).rotation.z = -0.7;
  } else {
    const [len, color] = { knife: [0.45, 0xdfe6f2], bat: [0.95, 0xc98d4a], sword: [1.05, 0xe8eefc], iceblade: [1.15, 0x7fe3ff] }[kind];
    part(g, cyl(0.05, 0.25), toon(0x4a3020), 0, 0.05, 0);
    part(g, kind === 'bat' ? cyl(0.09, len) : cube(0.13, len, 0.05), toon(color), 0, 0.17 + len / 2, 0);
  }
  scene.add(g);
  return g;
}
function dropItem(id) {
  const g = itemModels.get(id);
  scene.remove(g);
  g.traverse((o) => {
    o.geometry?.dispose();
    if (o.material !== outlineMat) o.material?.dispose();
  });
  itemModels.delete(id);
}
function updateItems(time) {
  const alive = new Set(world.items.map((i) => i.id));
  for (const id of [...itemModels.keys()]) if (!alive.has(id)) dropItem(id);
  for (const it of world.items) {
    if (!itemModels.has(it.id)) itemModels.set(it.id, buildItem(it.kind));
    const g = itemModels.get(it.id);
    const h = it.holder;
    g.position.set(it.x, it.y, it.z);
    g.visible = !h || h.hidden <= 0;
    if (h && !ITEMS[it.kind].heavy) g.rotation.z = h.state === 'swing' ? -h.face * Math.min(2.2, h.t * 14 - 0.8) : h.state === 'drink' ? h.face * 1.9 : -h.face * 0.35;
    else if (it.team) g.rotation.z = -time * 16;
    else g.rotation.z = h || it.y > 0.3 || ITEMS[it.kind].heavy || ITEMS[it.kind].drink ? 0 : 1.45;
  }
}
function updateEffects(dt) {
  for (const s of world.shots) {
    if (!shotModels.has(s.id)) {
      const m = new THREE.Mesh(SHOT_GEO[s.look || (s.element === 'ice' ? 'ice' : 'ball')], glow(COLORS[s.element] ?? 0xe8d9b0));
      if (!s.look) m.scale.setScalar(s.r / 0.7);
      scene.add(m);
      shotModels.set(s.id, m);
    }
    const m = shotModels.get(s.id);
    m.position.set(s.x, s.look === 'spike' ? 0.8 : s.y, s.z);
    if (s.look === 'arrow') m.rotation.y = -Math.atan2(s.vz, s.vx);
    else if (s.look !== 'spike') m.rotation.x += dt * 12;
    if (s.element && Math.random() < dt * 30) burst(s, COLORS[s.element], 1, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.t += dt * 3;
    r.m.scale.setScalar(Math.max(0.01, r.r * Math.min(1, r.t)));
    r.m.material.opacity = Math.max(0, 1.5 - r.t);
    if (r.t >= 1.5) {
      scene.remove(r.m);
      r.m.geometry.dispose();
      r.m.material.dispose();
      rings.splice(i, 1);
    }
  }
  const live = new Set(world.shots.map((s) => s.id));
  for (const [id, m] of shotModels) if (!live.has(id)) {
    scene.remove(m);
    m.material.dispose();
    shotModels.delete(id);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.t -= dt;
    s.vy -= 14 * dt;
    s.m.position.add(new THREE.Vector3(s.vx * dt, s.vy * dt, s.vz * dt));
    s.m.scale.setScalar(Math.max(0.01, s.t * 2.5));
    if (s.t <= 0) {
      scene.remove(s.m);
      s.m.material.dispose();
      sparks.splice(i, 1);
    }
  }
}

// ---------- Sterowanie ----------
const PADS = [
  { KeyW: 'U', KeyS: 'V', KeyA: 'L', KeyD: 'R', KeyJ: 'A', KeyK: 'J', KeyL: 'D' },
  { ArrowUp: 'U', ArrowDown: 'V', ArrowLeft: 'L', ArrowRight: 'R', Numpad1: 'A', Numpad2: 'J', Numpad3: 'D', Comma: 'A', Period: 'J', Slash: 'D' },
];
const held = [new Set(), new Set()];
const press = [[], []];
const clearInput = () => held.forEach((h, i) => {
  h.clear();
  press[i].length = 0;
});
// W grze solo oba zestawy klawiszy sterują tą samą postacią.
const padOf = (code) => {
  const i = PADS.findIndex((p) => p[code]);
  return i < 0 ? null : { key: PADS[i][code], who: world.players.length > 1 ? i : 0 };
};
addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  const p = running && !e.ctrlKey && !e.metaKey && padOf(e.code);
  if (!p) return;
  e.preventDefault();
  if (e.repeat) return;
  press[p.who].push(p.key);
  held[p.who].add(p.key);
});
addEventListener('keyup', (e) => {
  const p = padOf(e.code);
  if (p) held[p.who].delete(p.key);
});
addEventListener('blur', () => { if (running) togglePause(); });
const readInputs = () => held.map((h, i) => ({
  x: h.has('R') - h.has('L'),
  z: h.has('V') - h.has('U'),
  defend: h.has('D'),
  press: press[i].splice(0),
}));

// ---------- Menu ----------
let world = createWorld(['ren']);
let running = false;
let started = false;
let bannerTimer;
let solo = true;
let picked = [];
let unlocked = 0;
try { unlocked = Math.min(STAGES.length - 1, Number(localStorage.getItem('neonfist.stage')) || 0); } catch { /* bez zapisu postępu */ }

const KEYCAPS = { D: 'Obrona', F: '←/→', U: '↑', V: '↓', A: 'Atak', J: 'Skok' };
function showMoves(id) {
  $('moves').innerHTML = HEROES[id].moves.map((m) => `<tr><td>${[...m.seq].map((k) => `<kbd>${KEYCAPS[k]}</kbd>`).join(' ')}</td><td>${m.name}${m.repeat ? ' (dalej: Atak, Atak…)' : ''}</td><td>${m.mp} mocy${m.hp ? ` + ${m.hp} życia` : ''}</td></tr>`).join('');
}
for (const [id, h] of Object.entries(HEROES)) {
  const b = document.createElement('button');
  b.dataset.hero = id;
  b.style.setProperty('--c', `#${LOOK[id].hair.toString(16).padStart(6, '0')}`);
  b.innerHTML = `${h.name}<small>${h.role}</small>`;
  b.onfocus = b.onmouseenter = () => showMoves(id);
  b.onclick = () => pick(id);
  $('heroes').append(b);
}
function fillStages(select) {
  $('stage').replaceChildren(...STAGES.slice(0, unlocked + 1).map((s, i) => new Option(`${i + 1}. ${s.name}`, i)));
  $('stage').value = Math.min(select, unlocked);
}
function setSolo(v) {
  solo = v;
  picked = [];
  $('one').setAttribute('aria-pressed', v);
  $('two').setAttribute('aria-pressed', !v);
  $('sub').textContent = v ? 'Wybierz postać:' : 'Gracz 1: wybierz postać';
}
$('one').onclick = () => setSolo(true);
$('two').onclick = () => setSolo(false);
function pick(id) {
  picked.push(id);
  if (!solo && picked.length < 2) {
    $('sub').textContent = `Gracz 1: ${HEROES[id].name}. Gracz 2: wybierz postać`;
    return;
  }
  start(picked, Number($('stage').value));
  picked = [];
}
function start(heroes, stage) {
  [...models.keys()].forEach(dropFighter);
  world = createWorld(heroes, stage);
  loadLevel(stage);
  buildHud();
  started = true;
  clearInput();
  banner(STAGES[stage].name.toUpperCase());
  resume();
}
function banner(text) {
  $('banner').textContent = text;
  $('banner').style.opacity = 1;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { $('banner').style.opacity = 0; }, 1300);
}
function showMenu(title, sub, canResume) {
  running = false;
  clearInput();
  setSolo(solo);
  fillStages(world.stage);
  $('title').textContent = title;
  if (sub) $('sub').textContent = sub;
  $('resume').hidden = !canResume;
  $('menu').hidden = false;
  (canResume ? $('resume') : $('heroes').firstChild).focus();
}
function togglePause() {
  if (!started) return;
  if (running) showMenu('PAUZA', 'Wróć do walki albo wybierz postać i zacznij od nowa:', true);
  else resume();
}
function resume() {
  $('menu').hidden = true;
  document.activeElement?.blur();
  running = true;
}
$('resume').onclick = resume;

let hudParts = [];
function buildHud() {
  $('hud').hidden = false;
  $('hud').innerHTML = world.players.map((p) => `<div><b>${KINDS[p.kind].name}</b><div class="bar"><i class="cap"></i><i class="hp"></i></div><div class="bar mp"><i></i></div></div>`).join('') + '<div id="info"></div>';
  hudParts = [...$('hud').children].slice(0, -1).map((d) => ({ cap: d.querySelector('.cap'), hp: d.querySelector('.hp'), mp: d.querySelector('.mp i'), mpBar: d.querySelector('.mp') }));
}
function updateHud() {
  hudParts.forEach((h, i) => {
    const p = world.players[i];
    h.cap.style.width = `${(p.cap / p.max) * 100}%`;
    h.hp.style.width = `${(p.hp / p.max) * 100}%`;
    h.mp.style.width = `${p.mp}%`;
  });
  $('info').textContent = `${STAGES[world.stage].name} · Fala ${world.wave}/${STAGES[world.stage].waves.length} · Wynik ${world.score}`;
}

function handleEvents() {
  for (const e of world.events) {
    if (e.type === 'wave') banner(e.last ? 'BOSS!' : `FALA ${e.wave}`);
    else if (e.type === 'stage') {
      loadLevel(e.stage);
      banner(`POZIOM ${e.stage + 1}: ${STAGES[e.stage].name.toUpperCase()}`);
      unlocked = Math.max(unlocked, e.stage);
      try { localStorage.setItem('neonfist.stage', unlocked); } catch { /* bez zapisu postępu */ }
    } else if (e.type === 'hit') {
      burst(e, COLORS[e.element || 'none'], e.big ? 16 : 8, e.big ? 6 : 4);
      shake = Math.max(shake, e.big ? 0.25 : 0.1);
    } else if (e.type === 'nova') {
      ring(e);
      burst(e, COLORS[e.element], 24, 8);
      shake = 0.4;
    } else if (e.type === 'nomp') {
      const h = hudParts[world.players.findIndex((p) => Math.abs(p.x - e.x) < 0.01 && Math.abs(p.z - e.z) < 0.01)];
      h?.mpBar.classList.add('empty');
      setTimeout(() => h?.mpBar.classList.remove('empty'), 250);
    } else if (e.type === 'block') burst(e, COLORS.block, 5, 3);
    else if (e.type === 'break') burst(e, 0xff5577, 20, 6);
    else if (e.type === 'smash') burst(e, 0xc98d4a, 12, 4);
    else if (e.type === 'heal') burst(e, 0x7dff9a, 8, 2);
    else if (e.type === 'cast') burst(e, COLORS[e.element || 'none'], 8, 3);
  }
  world.events.length = 0;
}

loadLevel(0);
setSolo(true);
fillStages(unlocked);
showMoves('ren');

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
let time = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (running) {
    time += dt;
    acc += dt;
    while (acc >= STEP) {
      step(world, STEP, readInputs());
      acc -= STEP;
    }
    handleEvents();
    updateHud();
    if (world.status !== 'play') {
      started = false;
      showMenu(world.status === 'won' ? 'ZWYCIĘSTWO!' : 'PORAŻKA', `Wynik: ${world.score}. Wybierz postać i zagraj jeszcze raz:`, false);
    }
    updateEffects(dt);
  }
  const alive = new Set(world.fighters.map((f) => f.id));
  for (const id of [...models.keys()]) if (!alive.has(id)) dropFighter(id);
  for (const f of world.fighters) {
    if (!models.has(f.id)) models.set(f.id, buildFighter(f.kind));
    animate(f, models.get(f.id), running ? dt : 0, time);
  }
  updateItems(time);

  const live = world.players.filter((p) => !p.gone);
  const mid = live.length ? live.reduce((s, p) => s + p.x, 0) / live.length : camera.position.x;
  const gap = live.length > 1 ? Math.abs(live[0].x - live[1].x) : 0;
  const ease = 1 - Math.exp(-5 * dt);
  const cx = THREE.MathUtils.clamp(mid, -ARENA.x + 6, ARENA.x - 6);
  camera.position.x += (cx - camera.position.x) * ease;
  camera.position.z += (Math.max(12, gap * 0.8 + 4) - camera.position.z) * ease;
  shake *= Math.exp(-10 * dt);
  camera.position.y = 5 + (Math.random() - 0.5) * shake;
  camera.lookAt(camera.position.x, 1.6, 0);
  renderer.render(scene, camera);
});

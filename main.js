import * as THREE from 'three';
import { createWorld, step, KINDS, WAVES, ARENA, ATTACKS } from './sim.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x151a3d);
scene.fog = new THREE.Fog(0x151a3d, 22, 60);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Scena ----------
scene.add(new THREE.HemisphereLight(0xaebcff, 0x3a2348, 1.8));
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
  scene.add(m);
  return m;
}
box(70, 1, 14, toon(0x4a4f78), 0, -0.5, 0).receiveShadow = true;
box(70, 0.3, 0.4, toon(0x8a90c0), 0, 0.15, -6.6);
for (let x = -33; x <= 33; x += 3) box(0.05, 0.02, 13, toon(0x3a3f66), x, 0.01, 0);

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
for (let i = 0; i < 16; i++) {
  const h = 9 + Math.random() * 13;
  box(4, h, 4, new THREE.MeshBasicMaterial({ map: windows() }), -34 + i * 4.6, h / 2 - 3, -13 - Math.random() * 6);
}
[0xff3d81, 0x35e0ff, 0xffc53d, 0x9c5cff].forEach((c, i) => {
  box(0.25, 5, 0.25, toon(0x2b2f52), -12 + i * 8, 2.5, -6.2);
  box(1.1, 1.5, 0.3, glow(c), -12 + i * 8, 4.3, -6);
});
const moon = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.MeshBasicMaterial({ color: 0xffe9c4, fog: false }));
moon.position.set(9, 17, -40);
scene.add(moon);

// ---------- Postacie ----------
const LOOK = {
  ren: { skin: 0xffd3b0, hair: 0xe2332f, top: 0x23263a, legs: 0x8c1d2f, trim: 0xffb02e },
  yuki: { skin: 0xffe0cc, hair: 0xa8e6ff, top: 0xf2f5ff, legs: 0x244c8f, trim: 0x2f8cff },
  thug: { skin: 0xd9a27c, hair: 0x2b2b33, top: 0x5c7a3b, legs: 0x3d3a35, trim: 0x20241a },
  mage: { skin: 0xe6c3ad, hair: 0x7a3dc2, top: 0x43206e, legs: 0x2a1545, trim: 0xff7bd5 },
  boss: { skin: 0xc94b45, hair: 0xf4f0e6, top: 0x2a1a22, legs: 0x4a2030, trim: 0xffc53d },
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
  const mats = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, toon(v)]));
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
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = part(head, G.spike, mats.hair, Math.cos(a) * 0.2 - 0.07, 0.27, Math.sin(a) * 0.22);
    s.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
  }
  if (kind === 'yuki') part(head, G.limb, mats.hair, -0.36, -0.12, 0, 1.2, 1.6, 1.2).rotation.z = -0.35;
  if (kind === 'boss') for (const z of [-0.17, 0.17]) part(head, G.spike, mats.trim, 0.12, 0.42, z, 0.8, 1.2, 0.8);
  if (kind === 'ren') part(body, G.belt, mats.trim, 0, 0.7, 0, 0.8, 1.4, 0.8);

  root.scale.setScalar(KINDS[kind].scale || 1);
  const bar = new THREE.Group();
  if (kind !== 'ren' && kind !== 'yuki') {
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
  down: [2.2, 0.3, 2.5, 0.2, 0.3, -0.3, 0, -0.1, 0],
};
const models = new Map();

function animate(f, m, dt, time) {
  let p = POSE[f.state] || POSE.idle;
  if (f.state === 'walk') {
    const s = Math.sin(time * 12) * 0.8;
    p = [s, 1.1, -s, 1.1, -s, Math.min(0, -s) - 0.2, s, Math.min(0, s) - 0.2, 0.2];
  }
  const k = 1 - Math.exp(-(ATTACKS[f.state] ? 40 : 16) * dt);
  const to = (o, v) => { o.rotation.z += (v - o.rotation.z) * k; };
  [m.armL.a, m.armL.b, m.armR.a, m.armR.b, m.legL.a, m.legL.b, m.legR.a, m.legR.b].forEach((o, i) => to(o, p[i]));
  to(m.body, f.state === 'down' ? 1.5 : -p[8]);
  const low = f.state === 'down' && f.y < 0.3 ? 0.3 : 0.95 + Math.sin(time * 4 + f.id) * 0.02;
  m.body.position.y += (low - m.body.position.y) * k;

  m.root.position.set(f.x, f.y, f.z);
  const turn = f.face > 0 ? -0.35 : Math.PI + 0.35; // lekki obrót twarzy do kamery
  m.root.rotation.y += (turn - m.root.rotation.y) * (1 - Math.exp(-20 * dt));
  m.root.visible = f.inv <= 0 || Math.sin(time * 40) > -0.3;
  const tint = f.state === 'hurt' && f.t < 0.1 ? 0xaa3333 : f.slow > 0 ? 0x123c66 : f.state === 'wind' ? 0x552200 : 0;
  for (const mat of m.mats) mat.emissive.setHex(tint);

  if (m.bar.fill) {
    const r = f.hp / KINDS[f.kind].hp;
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
const COLORS = { fire: 0xff8a2b, ice: 0x7fe3ff, none: 0xffe08a, block: 0xffffff };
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
function updateEffects(dt) {
  for (const s of world.shots) {
    if (!shotModels.has(s.id)) {
      const m = new THREE.Mesh(s.element === 'ice' ? new THREE.OctahedronGeometry(0.4) : new THREE.IcosahedronGeometry(0.36, 1), glow(COLORS[s.element]));
      scene.add(m);
      shotModels.set(s.id, m);
    }
    const m = shotModels.get(s.id);
    m.position.set(s.x, s.y, s.z);
    m.rotation.x += dt * 12;
    if (Math.random() < dt * 40) burst(s, COLORS[s.element], 1, 1);
  }
  const live = new Set(world.shots.map((s) => s.id));
  for (const [id, m] of shotModels) if (!live.has(id)) {
    scene.remove(m);
    m.geometry.dispose();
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
const held = new Set();
const pressed = { attack: false, jump: false, special: false };
const EDGE = { KeyJ: 'attack', KeyK: 'jump', KeyU: 'special' };
const clearInput = () => {
  held.clear();
  pressed.attack = pressed.jump = pressed.special = false;
};
addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  if (!running) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (EDGE[e.code] && !e.repeat) pressed[EDGE[e.code]] = true;
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => { if (running) togglePause(); });
const axis = (neg, pos) => (pos.some((k) => held.has(k)) ? 1 : 0) - (neg.some((k) => held.has(k)) ? 1 : 0);
const readInput = () => ({
  x: axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']),
  z: axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']),
  block: held.has('KeyL'),
  ...pressed,
});

// ---------- Przebieg gry ----------
let world = createWorld('ren');
let running = false;
let started = false;
let bannerTimer;

function banner(text) {
  $('banner').textContent = text;
  $('banner').style.opacity = 1;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { $('banner').style.opacity = 0; }, 1300);
}
function showMenu(title, sub, canResume) {
  running = false;
  clearInput();
  $('title').textContent = title;
  $('sub').textContent = sub;
  $('resume').hidden = !canResume;
  $('menu').hidden = false;
  $('menu').querySelector('button:not([hidden])').focus();
}
function togglePause() {
  if (!started) return;
  if (running) showMenu('PAUZA', 'Wróć do walki albo zacznij od nowa:', true);
  else resume();
}
function resume() {
  $('menu').hidden = true;
  document.activeElement?.blur();
  running = true;
}
$('resume').onclick = resume;
for (const b of document.querySelectorAll('[data-hero]')) b.onclick = () => {
  [...models.keys()].forEach(dropFighter);
  world = createWorld(b.dataset.hero);
  started = true;
  $('hud').hidden = false;
  $('name').textContent = KINDS[b.dataset.hero].name;
  clearInput();
  resume();
};

function handleEvents() {
  for (const e of world.events) {
    if (e.type === 'wave') banner(e.wave === WAVES.length ? 'BOSS!' : `FALA ${e.wave}`);
    else if (e.type === 'hit') {
      burst(e, COLORS[e.element || 'none'], e.big ? 16 : 8, e.big ? 6 : 4);
      shake = Math.max(shake, e.big ? 0.25 : 0.1);
    } else if (e.type === 'block') burst(e, COLORS.block, 5, 3);
    else if (e.type === 'cast') burst(e, COLORS[e.element], 8, 3);
  }
  world.events.length = 0;
}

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
      step(world, STEP, readInput());
      pressed.attack = pressed.jump = pressed.special = false;
      acc -= STEP;
    }
    handleEvents();
    if (world.status !== 'play') {
      started = false;
      const won = world.status === 'won';
      showMenu(won ? 'ZWYCIĘSTWO!' : 'PORAŻKA', `Wynik: ${world.score}. Zagraj jeszcze raz:`, false);
    }
    updateEffects(dt);
  }
  const alive = new Set(world.fighters.map((f) => f.id));
  for (const id of [...models.keys()]) if (!alive.has(id)) dropFighter(id);
  for (const f of world.fighters) {
    if (!models.has(f.id)) models.set(f.id, buildFighter(f.kind));
    animate(f, models.get(f.id), running ? dt : 0, time);
  }
  const p = world.player;
  $('hp').style.width = `${(p.hp / KINDS[p.kind].hp) * 100}%`;
  $('mp').style.width = `${p.mp}%`;
  $('info').textContent = `Fala ${world.wave}/${WAVES.length} · Wynik ${world.score}`;

  const cx = THREE.MathUtils.clamp(p.x, -ARENA.x + 6, ARENA.x - 6);
  camera.position.x += (cx - camera.position.x) * (1 - Math.exp(-5 * dt));
  shake *= Math.exp(-10 * dt);
  camera.position.y = 5 + (Math.random() - 0.5) * shake;
  camera.position.z = 12;
  camera.lookAt(camera.position.x, 1.6, 0);
  renderer.render(scene, camera);
});

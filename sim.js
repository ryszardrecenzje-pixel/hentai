// Logika walki bez grafiki, dzięki czemu działa też w testach Node.
import { KINDS, ITEMS, DROPS, STAGES } from './data.js';

export const ARENA = { x: 14, z: 4.5 };
export const COMBO_GAP = 0.45; // najdłuższa przerwa między klawiszami sekwencji
const TAP_GAP = 0.28;
const DIZZY = 45;
const FALL = 60;
const GUARD_BREAK = 60;
const GRAVITY = 24;
const FOE_DMG = 0.55; // obrażenia zadawane bohaterom, dostrojone botem z testów
const WAVE_HEAL = 30;

export const ATTACKS = {
  punch1: { dur: 0.28, from: 0.07, to: 0.16, range: 1.5, dmg: 6, fall: 16, guard: 14 },
  punch2: { dur: 0.28, from: 0.07, to: 0.16, range: 1.5, dmg: 6, fall: 16, guard: 14 },
  upper: { dur: 0.48, from: 0.1, to: 0.25, range: 1.8, dmg: 16, fall: 70, guard: 35 },
  runattack: { dur: 0.45, from: 0.05, to: 0.3, range: 1.6, dmg: 13, fall: 70, guard: 35 },
  kick: { from: 0.05, to: 9, range: 1.5, dmg: 11, fall: 70, guard: 30 },
  dashkick: { from: 0.03, to: 9, range: 1.7, dmg: 16, fall: 70, guard: 50 },
};
const FREE = new Set(['idle', 'walk']);
const COMBO_FROM = new Set(['idle', 'walk', 'run', 'defend', 'punch1', 'punch2']);
const NO_INPUT = { x: 0, z: 0, defend: false, press: [] };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const near = (a, b, dx, dz) => Math.abs(a.x - b.x) <= dx && Math.abs(a.z - b.z) <= dz;

export function createWorld(heroes, stage = 0, rng = Math.random) {
  const w = { fighters: [], shots: [], items: [], events: [], players: [], stage, wave: 0, breakT: 1.5, dropT: 4, time: 0, status: 'play', score: 0, nextId: 1, rng };
  w.players = heroes.map((h, i) => spawn(w, h, 'hero', -4, i * 1.5));
  return w;
}

export function spawn(w, kind, team, x, z) {
  const k = KINDS[kind];
  const max = k.hp * (team === 'foe' && w.players.length > 1 ? 1.4 : 1);
  const f = {
    id: w.nextId++, kind, team, x, y: 0, z, vx: 0, vy: 0, vz: 0, face: x > 0 ? -1 : 1,
    hp: max, cap: max, max, mp: 60, state: 'idle', t: 0, hits: new Set(), queued: false, fired: false, move: null,
    fall: 0, guard: 0, calm: 0, inv: 0, hidden: 0, regen: 0, burn: 0, buf: [], tap: null,
    grab: null, item: null, thrown: null, cd: 0.6 + w.rng(), combo: 0, gone: false,
  };
  w.fighters.push(f);
  if (k.weapon) hold(f, addItem(w, k.weapon, x, z, 0));
  return f;
}

export function addItem(w, kind, x, z, y = 9) {
  const it = { id: w.nextId++, kind, x, y, z, vx: 0, vy: 0, dur: ITEMS[kind].dur, holder: null, team: null, owner: null, hits: new Set() };
  w.items.push(it);
  return it;
}

function hold(f, it) {
  f.item = it;
  Object.assign(it, { holder: f, team: null, owner: null, vx: 0, vy: 0 });
}
function drop(f) {
  if (!f.item) return;
  f.item.holder = null;
  f.item = null;
}
function setState(f, state) {
  Object.assign(f, { state, t: 0, queued: false, fired: false });
  f.hits.clear();
}
function release(f) {
  const o = f.grab;
  f.grab = null;
  if (o?.state === 'caught') setState(o, 'hurt');
}
function knock(f, vx, vy) {
  release(f);
  drop(f);
  setState(f, 'fall');
  Object.assign(f, { vx, vy, vz: 0, y: Math.max(f.y, 0.01) });
}

export function damage(w, f, a) {
  if (f.inv > 0 || f.hp <= 0 || f.state === 'down' || (f.state === 'fall' && a.fall < FALL)) return false;
  if (f.state === 'caught' && !a.grab) return false;
  const ev = (type, big) => w.events.push({ type, x: f.x, y: f.y + 1.2, z: f.z, element: a.element, big });
  f.calm = 0;
  if (f.state === 'defend' && f.face === -a.dir) {
    f.guard += a.guard;
    f.hp = Math.max(1, f.hp - a.dmg * 0.1);
    f.vx = a.dir * 2;
    if (f.guard > GUARD_BREAK) {
      setState(f, 'broken');
      f.guard = 0;
      ev('break');
    } else ev('block');
    return true;
  }
  const shatter = f.state === 'frozen';
  const dmg = a.dmg * (shatter ? 1.4 : 1) * (f.team === 'hero' ? FOE_DMG : 1);
  f.hp = Math.max(0, f.hp - dmg);
  f.cap = Math.max(f.hp, f.cap - dmg / 3); // jedna trzecia obrażeń nie odnawia się sama
  const armor = KINDS[f.kind].armor;
  f.fall += a.fall * (armor ? 0.4 : 1);
  const big = f.fall >= FALL || f.hp <= 0;
  ev('hit', big);
  if (a.grab && f.hp > 0) return true;
  if (f.hp > 0 && a.element === 'ice' && !shatter) {
    release(f);
    setState(f, 'frozen');
    f.vx = f.vz = 0;
  } else if (big || shatter) {
    if (a.element === 'fire') f.burn = 1;
    knock(f, a.dir * 5, 6);
  } else if (f.fall >= DIZZY) {
    release(f);
    setState(f, 'dizzy');
    f.vx = f.vz = 0;
  } else if (!armor) {
    release(f);
    setState(f, 'hurt');
    f.vx = a.dir * 2;
  }
  return true;
}

const foesOf = (w, f) => w.fighters.filter((o) => o.team !== f.team && o.hp > 0);
const nearest = (list, f) => list.reduce((b, o) => (!b || Math.hypot(o.x - f.x, o.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? o : b), null);

// ---------- Sekwencje i moce ----------
function readCombo(w, f, key) {
  f.buf.push({ k: key === 'L' || key === 'R' ? 'F' : key, raw: key, t: w.time });
  if (f.buf.length > 3) f.buf.shift();
  if (f.buf.length < 3 || (key !== 'A' && key !== 'J')) return null;
  const [a, b, c] = f.buf;
  if (b.t - a.t > COMBO_GAP || c.t - b.t > COMBO_GAP) return null;
  const m = KINDS[f.kind].moves?.find((x) => x.seq === a.k + b.k + c.k);
  if (m && b.k === 'F') f.comboFace = b.raw === 'L' ? -1 : 1;
  return m || null;
}

export function startMove(w, f, m) {
  if (f.mp < m.mp || (m.hp && f.hp <= m.hp)) {
    w.events.push({ type: 'nomp', x: f.x, y: 2, z: f.z });
    return false;
  }
  f.mp -= m.mp;
  if (m.hp) f.hp -= m.hp;
  if (f.item && ITEMS[f.item.kind].heavy) drop(f);
  setState(f, 'cast');
  f.move = m;
  f.vx = f.vz = 0;
  if (m.type === 'upper') Object.assign(f, { vy: m.vy, y: 0.01, vx: f.face * m.speed });
  return true;
}

function fireMove(w, f) {
  const m = f.move;
  const power = KINDS[f.kind].power;
  w.events.push({ type: m.type === 'nova' ? 'nova' : 'cast', x: f.x, y: 1.2, z: f.z, element: m.element, radius: m.radius });
  if (m.type === 'shot') {
    const n = m.count || 1;
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) / 2;
      w.shots.push({
        id: w.nextId++, x: f.x + f.face * 0.8, y: 1.2, z: f.z + off * (m.spread || 0) * 0.5, vx: f.face * m.speed, vz: off * (m.spread || 0) * 2,
        speed: m.speed, dmg: m.dmg * power, fall: m.fall, guard: m.guard, element: m.element, look: m.look, r: m.r || 0.7,
        pierce: m.pierce, homing: m.homing, team: f.team, life: m.life || 1.8, hits: new Set(),
      });
    }
  } else if (m.type === 'nova') {
    for (const o of foesOf(w, f)) if (Math.hypot(o.x - f.x, o.z - f.z) <= m.radius) damage(w, o, { ...m, dmg: m.dmg * power, dir: Math.sign(o.x - f.x) || f.face });
  } else if (m.type === 'heal') {
    const ally = m.ally && nearest(w.fighters.filter((o) => o.team === f.team && o !== f && o.hp > 0), f);
    (ally || f).regen += m.amount * (m.ally && !ally ? 0.5 : 1);
  } else if (m.type === 'blink') {
    const o = nearest(foesOf(w, f).filter((x) => !x.hidden), f);
    if (o) {
      const side = o.x - o.face * 1.1;
      f.x = clamp(Math.abs(side) > ARENA.x ? o.x + o.face * 1.1 : side, -ARENA.x, ARENA.x);
      f.z = o.z;
      f.face = Math.sign(o.x - f.x) || f.face;
    }
  } else if (m.type === 'hide') f.hidden = m.time;
  else if (m.type === 'blade') {
    drop(f);
    hold(f, addItem(w, m.item, f.x, f.z, 1));
  }
}

function throwItem(f) {
  const it = f.item;
  drop(f);
  Object.assign(it, { x: f.x + f.face * 0.6, y: f.y + (ITEMS[it.kind].heavy ? 1.9 : 1.3), z: f.z, vx: f.face * (ITEMS[it.kind].heavy ? 10 : 15), vy: 2.5, team: f.team, owner: f });
  it.hits.clear();
  setState(f, 'throw');
}

function attackPress(w, f) {
  const k = KINDS[f.kind];
  const spec = f.item && ITEMS[f.item.kind];
  if (spec?.heavy) return throwItem(f);
  if (spec) return setState(f, spec.drink ? 'drink' : 'swing');
  const it = w.items.find((i) => !i.holder && i.y < 0.3 && near(i, f, 0.9, 0.8));
  if (it) {
    hold(f, it);
    return setState(f, 'pick');
  }
  const front = foesOf(w, f).filter((o) => (o.x - f.x) * f.face > -0.3 && near(o, f, 1.6, 0.9));
  if (front.some((o) => o.state === 'dizzy' || o.state === 'broken')) return setState(f, 'upper');
  if (k.bow && !front.length) {
    f.move = { type: 'shot', at: 0.15, dur: 0.4, look: 'arrow', speed: 15, dmg: 7, fall: 18, guard: 10 };
    return setState(f, 'cast');
  }
  setState(f, 'punch1');
}

// ---------- Sterowanie ----------
function control(w, f, inp) {
  const k = KINDS[f.kind];
  const heavy = f.item && ITEMS[f.item.kind].heavy;
  const speed = k.speed * (heavy ? 0.6 : 1);
  const A = inp.press.includes('A');
  const J = inp.press.includes('J');
  const D = inp.press.includes('D');
  const s = f.state;

  let run = 0;
  for (const key of inp.press) {
    const m = readCombo(w, f, key);
    if (m && COMBO_FROM.has(s)) {
      if (m.seq[1] === 'F') f.face = f.comboFace;
      f.buf = [];
      startMove(w, f, m);
      return;
    }
    if (key === 'L' || key === 'R') {
      if (f.tap?.key === key && w.time - f.tap.t < TAP_GAP) run = key === 'L' ? -1 : 1;
      f.tap = { key, t: w.time };
    } else f.tap = null;
  }

  if (FREE.has(s) || (s === 'defend' && f.t > 0.22 && !inp.defend)) {
    const len = Math.hypot(inp.x, inp.z) || 1;
    if (inp.x) f.face = Math.sign(inp.x);
    if (A) {
      f.vx = f.vz = 0;
      attackPress(w, f);
    } else if (J && !heavy) {
      setState(f, 'jump');
      Object.assign(f, { vy: 9, vx: (inp.x / len) * speed, vz: (inp.z / len) * speed });
    } else if ((D || inp.defend) && !heavy) setState(f, 'defend');
    else if (run && !heavy) {
      setState(f, 'run');
      f.face = run;
    } else {
      const dizzy = (inp.x || inp.z) && !f.item && foesOf(w, f).find((o) => o.state === 'dizzy' && near(o, f, 0.9, 0.6) && (o.x - f.x) * f.face >= 0);
      if (dizzy) {
        setState(f, 'catch');
        setState(dizzy, 'caught');
        f.grab = dizzy;
        f.vx = f.vz = 0;
        return;
      }
      const next = inp.x || inp.z ? 'walk' : 'idle';
      if (s !== next) setState(f, next);
      f.vx = (inp.x / len) * speed;
      f.vz = (inp.z / len) * speed * 0.7;
    }
    return;
  }

  const atk = ATTACKS[s];
  if (s === 'run') {
    f.vx = f.face * speed * 1.7;
    f.vz = inp.z * speed * 0.5;
    if (A) f.item ? throwItem(f) : setState(f, 'runattack');
    else if (J) {
      setState(f, 'dash');
      Object.assign(f, { vy: 6, vx: f.face * speed * 2.1 });
    } else if (D) setState(f, 'roll');
    else if (inp.x === -f.face || Math.abs(f.x) >= ARENA.x) setState(f, 'idle');
  } else if (s === 'roll') {
    f.vx = f.face * speed * 1.8;
    f.inv = Math.max(f.inv, 0.05);
    if (f.t > 0.42) setState(f, 'idle');
  } else if (s === 'jump' || s === 'dash') {
    if (A) f.item ? throwItem(f) : setState(f, s === 'jump' ? 'kick' : 'dashkick');
  } else if (s === 'punch1' || s === 'punch2') {
    if (A) f.queued = true;
    if (f.t >= atk.dur) {
      if (!f.queued) return setState(f, 'idle');
      if (inp.x) f.face = Math.sign(inp.x);
      const next = s === 'punch1' ? 'punch2' : 'punch1';
      attackPress(w, f);
      if (f.state === 'punch1') setState(f, next);
    }
  } else if (s === 'cast') castStep(w, f, A);
  else if (s === 'catch') catchStep(w, f, inp, A);
  else if (s === 'fall') {
    // Zręcznościowy ratunek: skok w locie po ciosie
    if (J && f.hp > 0 && f.t > 0.15 && !f.burn && f.y > 0.3) {
      setState(f, 'jump');
      f.fall = 0;
      f.inv = 0.35;
      f.vy = Math.max(f.vy, 3);
    }
  } else if (s === 'down') {
    if (f.t > 0.9) {
      if (f.hp <= 0) f.gone = true;
      else {
        setState(f, 'idle');
        f.inv = 0.8;
        f.fall = f.guard = 0;
      }
    }
  } else if (s === 'drink') {
    if (!f.fired && f.t > 0.35) {
      f.fired = true;
      const d = ITEMS[f.item.kind].drink;
      f.cap = Math.min(f.max, f.cap + d.hp);
      f.hp = Math.min(f.cap, f.hp + d.hp);
      f.mp = Math.min(100, f.mp + d.mp);
      w.events.push({ type: 'heal', x: f.x, y: 1.6, z: f.z });
      wear(w, f.item);
    }
    if (f.t > 0.5) setState(f, 'idle');
  } else if (s === 'swing') {
    if (f.t > 0.38) setState(f, 'idle');
  } else if (s === 'wind') {
    if (f.t > 0.36) {
      f.queued = false;
      if (f.item) attackPress(w, f);
      else setState(f, k.boss && w.rng() < 0.4 ? 'upper' : 'punch1');
    }
  } else {
    const END = { upper: 0.48, runattack: 0.45, hurt: 0.3, dizzy: 1.7, broken: 1, frozen: k.boss ? 0.7 : 1.6, throw: 0.3, pick: 0.2 };
    if (f.t > END[s]) {
      if (s === 'dizzy') f.fall = 0;
      setState(f, 'idle');
    }
  }
}

function castStep(w, f, A) {
  const m = f.move;
  if (!f.fired && f.t >= m.at) {
    f.fired = true;
    fireMove(w, f);
  }
  if (m.type === 'rush' && f.t >= m.at) f.vx = f.face * m.speed;
  if (m.repeat && A) f.queued = true;
  if (m.repeat && f.queued && f.fired && f.t > 0.3 && f.mp >= m.mp) {
    startMove(w, f, m);
    return;
  }
  if (f.t >= m.dur && f.y === 0) setState(f, 'idle');
}

function catchStep(w, f, inp, A) {
  const o = f.grab;
  if (!o || o.state !== 'caught') {
    f.grab = null;
    return setState(f, 'idle');
  }
  Object.assign(o, { x: clamp(f.x + f.face * 0.75, -ARENA.x, ARENA.x), y: 0, z: f.z, vx: 0, vy: 0, vz: 0, face: -f.face });
  if (A && inp.x) {
    f.grab = null;
    f.face = Math.sign(inp.x);
    knock(o, f.face * 12, 5);
    o.thrown = f.team;
    o.hp = Math.max(0, o.hp - 10 * KINDS[f.kind].power);
    setState(f, 'throw');
  } else if (A && w.time - (f.kneeT || 0) > 0.22) {
    f.kneeT = w.time;
    damage(w, o, { dmg: 5 * KINDS[f.kind].power, fall: 0, guard: 0, dir: f.face, grab: true });
  } else if (f.t > 2) {
    f.grab = null;
    knock(o, f.face * 4, 4);
    setState(f, 'idle');
  }
}

function strike(w, f) {
  const cast = f.state === 'cast' && f.move.hit;
  const a = cast ? { ...f.move.hit, from: f.move.at, to: f.move.dur, element: f.move.element }
    : f.state === 'swing' && f.item ? { ...ITEMS[f.item.kind].hit, element: ITEMS[f.item.kind].element } : ATTACKS[f.state];
  if (!a || f.t < a.from || f.t > a.to) return;
  if (a.rehit && f.t - (f.rehitAt || 0) > a.rehit) {
    f.hits.clear();
    f.rehitAt = f.t;
  }
  if (f.t < (f.rehitAt || 0)) f.rehitAt = 0;
  const k = KINDS[f.kind];
  for (const o of foesOf(w, f)) {
    const dx = (o.x - f.x) * f.face;
    if (f.hits.has(o.id) || dx < -0.3 || dx > a.range * (k.scale || 1) || Math.abs(o.z - f.z) > 0.95 || Math.abs(o.y - f.y) > 1.7) continue;
    if (damage(w, o, { ...a, dmg: a.dmg * k.power, dir: f.face })) {
      f.hits.add(o.id);
      f.mp = Math.min(100, f.mp + 2);
      if (f.state === 'swing' && f.item && wear(w, f.item)) return;
    }
  }
}

// ---------- SI przeciwników ----------
export function think(w, f) {
  const inp = { ...NO_INPUT, press: [] };
  const k = KINDS[f.kind];
  if (f.state === 'punch1' || f.state === 'punch2') {
    if (f.hits.size && f.combo > 0 && !f.queued) {
      f.combo--;
      inp.press.push('A');
    }
    return inp;
  }
  const target = nearest(foesOf(w, f).filter((o) => !o.hidden), f);
  if (!target) return inp;
  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const dist = Math.abs(dx);
  if (f.state === 'defend') {
    inp.defend = f.t < 0.6;
    return inp;
  }
  if (!FREE.has(f.state)) return inp;
  f.face = Math.sign(dx) || f.face;
  const threat = ATTACKS[target.state] || target.state === 'cast';
  if (k.guards && threat && target.t < 0.03 && dist < 3 && w.rng() < k.guards) {
    inp.defend = true;
    return inp;
  }
  if (Math.abs(dz) > 0.4) inp.z = Math.sign(dz);
  const open = target.state !== 'down' && target.state !== 'fall' && target.inv <= 0;
  if (f.cd <= 0 && !inp.z && open) {
    const m = k.moves?.filter((x) => f.mp >= x.mp && dist >= x.range[0] && dist <= x.range[1]);
    if (m?.length && w.rng() < 0.7) {
      f.cd = 1.4 + w.rng() * 1.6;
      startMove(w, f, m[Math.floor(w.rng() * m.length)]);
      return NO_INPUT;
    }
    if (m?.length) f.cd = 0.4;
  }
  if (k.ranged && dist > 2) {
    if (dist > 7) inp.x = Math.sign(dx);
    else if (dist < 4 && Math.abs(f.x) < ARENA.x - 1) inp.x = -Math.sign(dx);
    return inp;
  }
  if (dist > 1.2 * (k.scale || 1)) inp.x = Math.sign(dx);
  else if (!inp.z && f.cd <= 0 && open && w.fighters.filter((o) => o.team === f.team && o.state === 'wind').length < 2) {
    f.cd = 0.9 + w.rng() * 1.3;
    f.combo = Math.floor(w.rng() * k.combo);
    setState(f, 'wind');
    f.vx = f.vz = 0;
    return NO_INPUT;
  }
  return inp;
}

// ---------- Ruch, pociski, przedmioty ----------
function move(w, f, dt) {
  if (f.state === 'caught') return;
  f.x = clamp(f.x + f.vx * dt, -ARENA.x, ARENA.x);
  f.z = clamp(f.z + f.vz * dt, -ARENA.z, ARENA.z);
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy * dt;
    f.vy -= GRAVITY * dt;
    if (f.y <= 0) {
      f.y = f.vy = 0;
      f.thrown = null;
      if (f.state === 'fall') {
        setState(f, 'down');
        w.events.push({ type: 'land', x: f.x, y: 0.1, z: f.z });
      } else if (['jump', 'kick', 'dash', 'dashkick'].includes(f.state)) setState(f, 'idle');
    }
    if (f.thrown) for (const o of w.fighters) {
      if (o === f || o.team === f.thrown || f.hits.has(o.id) || !near(o, f, 0.8, 0.8)) continue;
      f.hits.add(o.id);
      damage(w, o, { dmg: 14, fall: 70, guard: 40, dir: Math.sign(f.vx) || 1 });
    }
  } else if (!['walk', 'run', 'roll'].includes(f.state)) {
    const drag = Math.exp(-9 * dt);
    f.vx *= drag;
    f.vz *= drag;
  }
}

function moveShots(w, dt) {
  for (const s of w.shots) {
    const foes = w.fighters.filter((o) => o.team !== s.team && o.hp > 0);
    const t = s.homing && nearest(foes.filter((o) => !o.hidden && o.state !== 'down'), s);
    if (t) {
      const d = Math.hypot(t.x - s.x, t.z - s.z) || 1;
      const k = 1 - Math.exp(-3 * dt);
      s.vx += (((t.x - s.x) / d) * s.speed - s.vx) * k;
      s.vz += (((t.z - s.z) / d) * s.speed - s.vz) * k;
    }
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.life -= dt;
    for (const o of foes) {
      if (s.hits.has(o.id) || !near(o, s, s.r, Math.max(0.8, s.r)) || o.y > 1.3) continue;
      if (!damage(w, o, { ...s, dir: Math.sign(s.vx) || 1 })) continue;
      s.hits.add(o.id);
      if (!s.pierce) {
        s.life = 0;
        break;
      }
    }
  }
  w.shots = w.shots.filter((s) => s.life > 0 && Math.abs(s.x) < ARENA.x + 3);
}

function wear(w, it) {
  if (--it.dur > 0) return false;
  if (it.holder) drop(it.holder);
  w.items = w.items.filter((i) => i !== it);
  w.events.push({ type: 'smash', x: it.x, y: it.y + 0.3, z: it.z });
  if (it.kind === 'crate') addItem(w, w.rng() < 0.6 ? 'milk' : 'cola', clamp(it.x, -ARENA.x, ARENA.x), it.z, 0.6);
  return true;
}

function moveItems(w, dt) {
  for (const it of [...w.items]) {
    const spec = ITEMS[it.kind];
    if (it.holder) {
      const h = it.holder;
      Object.assign(it, { x: h.x + h.face * (spec.heavy ? 0 : 0.55), y: h.y + (spec.heavy ? 1.9 : 1.1), z: h.z + (spec.heavy ? 0 : 0.2) });
      continue;
    }
    if (it.y <= 0 && !it.vx) continue;
    if (spec.returns && it.team) {
      it.vx -= Math.sign(it.owner.x - it.x) * -22 * dt;
      it.vy = 0;
      if (it.owner.hp > 0 && !it.owner.item && Math.abs(it.vx) > 1 && Math.sign(it.vx) === Math.sign(it.owner.x - it.x) && near(it, it.owner, 0.7, 0.9)) {
        hold(it.owner, it);
        continue;
      }
      if (Math.abs(it.x) > ARENA.x || it.owner.gone) it.team = null;
    } else it.vy -= GRAVITY * dt * (it.team && !spec.heavy ? 0.4 : 1);
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    if (Math.abs(it.x) > ARENA.x) {
      it.x = clamp(it.x, -ARENA.x, ARENA.x);
      it.vx *= -0.3;
    }
    if (it.team) for (const o of w.fighters) {
      if (o.team === it.team || it.hits.has(o.id) || !near(o, it, 0.8, 0.9) || Math.abs(it.y - o.y - 1) > 1.3) continue;
      if (!damage(w, o, { dmg: spec.throwDmg, fall: spec.heavy ? 70 : 40, guard: spec.heavy ? 70 : 30, dir: Math.sign(it.vx) || 1, element: spec.element })) continue;
      it.hits.add(o.id);
      if (!spec.returns) {
        it.vx *= -0.25;
        it.team = null;
      }
      wear(w, it);
      break;
    }
    if (it.y <= 0) {
      it.y = 0;
      it.vy = 0;
      if (it.team && spec.heavy) wear(w, it);
      it.team = null;
      it.vx = 0;
    }
  }
  w.dropT -= dt;
  if (w.dropT <= 0) {
    w.dropT = 9 + w.rng() * 6;
    if (w.items.filter((i) => !i.holder).length < 6) addItem(w, DROPS[Math.floor(w.rng() * DROPS.length)], (w.rng() * 2 - 1) * (ARENA.x - 3), (w.rng() * 2 - 1) * (ARENA.z - 0.5));
  }
}

function separate(w, dt) {
  const foes = w.fighters.filter((f) => f.team === 'foe' && FREE.has(f.state));
  for (const a of foes) for (const b of foes) {
    if (a.id >= b.id || !near(a, b, 0.9, 0.8)) continue;
    const push = (a.z >= b.z ? 1 : -1) * 1.5 * dt;
    a.z = clamp(a.z + push, -ARENA.z, ARENA.z);
    b.z = clamp(b.z - push, -ARENA.z, ARENA.z);
  }
}

function waves(w, dt) {
  if (w.players.every((p) => p.gone)) {
    w.status = 'lost';
    return;
  }
  if (w.fighters.some((f) => f.team === 'foe')) return;
  const { waves: list } = STAGES[w.stage];
  w.breakT -= dt;
  if (w.breakT > 0) return;
  w.breakT = 1.5;
  if (w.wave === list.length) {
    if (w.players.every((p) => p.hp <= 0)) return;
    if (w.stage === STAGES.length - 1) {
      w.status = 'won';
      return;
    }
    nextStage(w);
    return;
  }
  list[w.wave].forEach((kind, i) => spawn(w, kind, 'foe', (i % 2 ? -1 : 1) * (ARENA.x - 1), (w.rng() * 2 - 1) * ARENA.z));
  if (w.wave > 0) for (const p of w.players) if (p.hp > 0) p.regen += WAVE_HEAL;
  w.wave++;
  w.events.push({ type: 'wave', wave: w.wave, last: w.wave === list.length });
}

function nextStage(w) {
  Object.assign(w, { stage: w.stage + 1, wave: 0, breakT: 2.5, shots: [], items: w.items.filter((i) => i.holder) });
  w.players.forEach((p, i) => {
    release(p);
    if (p.gone) w.fighters.push(p);
    Object.assign(p, { gone: false, cap: p.max, hp: p.max, mp: Math.max(p.mp, 60), x: -4, y: 0, z: i * 1.5, vx: 0, vy: 0, vz: 0, fall: 0, guard: 0, face: 1 });
    setState(p, 'idle');
  });
  w.events.push({ type: 'stage', stage: w.stage });
}

export function step(w, dt, inputs) {
  if (w.status !== 'play') return;
  w.time += dt;
  for (const f of [...w.fighters]) {
    f.t += dt;
    f.calm += dt;
    f.cd -= dt;
    for (const k of ['inv', 'hidden', 'burn']) f[k] = Math.max(0, f[k] - dt);
    if (f.calm > 0.8) {
      f.fall = Math.max(0, f.fall - 40 * dt);
      f.guard = Math.max(0, f.guard - 40 * dt);
    }
    if (f.hp > 0) {
      const heal = Math.min(f.regen, 20 * dt);
      f.regen -= heal;
      f.cap = Math.min(f.max, f.cap + heal);
      f.hp = Math.min(f.cap, f.hp + heal + (f.team === 'hero' ? 1.2 * dt : 0));
      f.mp = Math.min(100, f.mp + (5 + 6 * (1 - f.hp / f.max)) * dt); // im mniej życia, tym szybciej wraca moc
    }
    const i = w.players.indexOf(f);
    control(w, f, i < 0 ? think(w, f) : { ...NO_INPUT, ...inputs[i] });
    move(w, f, dt);
    strike(w, f);
  }
  moveShots(w, dt);
  moveItems(w, dt);
  separate(w, dt);
  for (const f of w.fighters) if (f.gone) {
    drop(f);
    if (f.team === 'foe') w.score += KINDS[f.kind].hp * 10;
  }
  w.fighters = w.fighters.filter((f) => !f.gone);
  waves(w, dt);
}

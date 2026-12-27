// Logika walki bez grafiki, dzięki czemu działa też w testach Node.
export const ARENA = { x: 14, z: 4.5 };
export const SPECIAL_COST = 30;

export const KINDS = {
  ren: { name: 'Ren', hp: 130, speed: 5.4, power: 1.1, element: 'fire' },
  yuki: { name: 'Yuki', hp: 125, speed: 6.4, power: 1.05, element: 'ice' },
  thug: { name: 'Zbir', hp: 32, speed: 2.8, power: 0.7 },
  mage: { name: 'Mag', hp: 26, speed: 2.6, power: 0.6, element: 'fire', ranged: true },
  boss: { name: 'Oni', hp: 190, speed: 3.1, power: 1.3, scale: 1.5, armor: true },
};

export const WAVES = [
  ['thug', 'thug'],
  ['thug', 'thug', 'mage'],
  ['thug', 'thug', 'mage', 'mage'],
  ['thug', 'thug', 'thug', 'thug', 'mage'],
  ['boss', 'thug', 'thug'],
];

export const ATTACKS = {
  punch1: { dur: 0.28, from: 0.07, to: 0.16, range: 1.5, dmg: 6, next: 'punch2' },
  punch2: { dur: 0.28, from: 0.07, to: 0.16, range: 1.5, dmg: 7, next: 'upper' },
  upper: { dur: 0.48, from: 0.12, to: 0.25, range: 1.8, dmg: 12, launch: true },
  kick: { dur: 9, from: 0.05, to: 9, range: 1.5, dmg: 11, launch: true },
};

const NO_INPUT = { x: 0, z: 0, attack: false, jump: false, block: false, special: false };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createWorld(hero, rng = Math.random) {
  const w = { fighters: [], shots: [], events: [], wave: 0, breakT: 1.5, status: 'play', score: 0, nextId: 1, rng };
  w.player = spawn(w, hero, 'hero', -4, 0);
  return w;
}

export function spawn(w, kind, team, x, z) {
  const k = KINDS[kind];
  const f = {
    id: w.nextId++, kind, team, x, y: 0, z, vx: 0, vy: 0, vz: 0, face: x > 0 ? -1 : 1,
    hp: k.hp, mp: 60, state: 'idle', t: 0, hits: new Set(), queued: false,
    inv: 0, slow: 0, cd: 0.6 + w.rng(), gone: false,
  };
  w.fighters.push(f);
  return f;
}

function setState(f, state) {
  f.state = state;
  f.t = 0;
  f.hits.clear();
  f.queued = false;
}

export function damage(w, f, dmg, dir, launch, element) {
  if (f.inv > 0 || f.hp <= 0 || f.state === 'down') return false;
  const blocked = f.state === 'block' && f.face === -dir;
  f.hp = Math.max(0, f.hp - dmg * (blocked ? 0.2 : 1));
  f.vx = dir * (blocked ? 2 : 3.5);
  w.events.push({ type: blocked ? 'block' : 'hit', x: f.x, y: f.y + 1.2, z: f.z, element, big: launch });
  if (f.hp > 0 && blocked) return true;
  if (element === 'ice') f.slow = 2.5;
  const armored = KINDS[f.kind].armor;
  if (f.hp <= 0 || (launch && !armored)) {
    setState(f, 'down');
    f.vx = dir * 5;
    f.vy = 6;
  } else if (!armored) setState(f, 'hurt');
  return true;
}

function control(w, f, inp) {
  const k = KINDS[f.kind];
  const speed = k.speed * (f.slow > 0 ? 0.45 : 1);
  const atk = ATTACKS[f.state];

  if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
    const len = Math.hypot(inp.x, inp.z) || 1;
    if (inp.x) f.face = Math.sign(inp.x);
    if (inp.special && k.element && f.mp >= SPECIAL_COST) {
      f.mp -= SPECIAL_COST;
      setState(f, 'cast');
    } else if (inp.attack) setState(f, 'punch1');
    else if (inp.jump) {
      setState(f, 'jump');
      f.vy = 9;
      f.vx = (inp.x / len) * speed;
      f.vz = (inp.z / len) * speed;
      return;
    } else if (inp.block) {
      if (f.state !== 'block') setState(f, 'block');
    } else {
      const next = inp.x || inp.z ? 'walk' : 'idle';
      if (f.state !== next) setState(f, next);
      f.vx = (inp.x / len) * speed;
      f.vz = (inp.z / len) * speed * 0.7;
      return;
    }
  } else if (f.state === 'jump') {
    if (inp.attack) setState(f, 'kick');
  } else if (atk?.next) {
    if (inp.attack) f.queued = true;
    if (f.t >= atk.dur) {
      if (f.queued) {
        if (inp.x) f.face = Math.sign(inp.x);
        setState(f, atk.next);
      } else setState(f, 'idle');
    }
  } else if (f.state === 'upper' && f.t >= atk.dur) setState(f, 'idle');
  else if (f.state === 'hurt' && f.t > 0.3) setState(f, 'idle');
  else if (f.state === 'cast') {
    if (f.t > 0.18 && !f.hits.size) {
      f.hits.add(0); // 0 nie jest id żadnej postaci, oznacza wystrzelony pocisk
      w.shots.push({ id: w.nextId++, x: f.x + f.face * 0.8, y: 1.2, z: f.z, dir: f.face, team: f.team, element: k.element, dmg: 18 * k.power, life: 1.8 });
      w.events.push({ type: 'cast', x: f.x, y: 1.2, z: f.z, element: k.element });
    }
    if (f.t > 0.45) setState(f, 'idle');
  } else if (f.state === 'wind' && f.t > 0.38) setState(f, k.armor ? 'upper' : 'punch1');
  else if (f.state === 'down' && f.y === 0 && f.t > 1.1) {
    if (f.hp <= 0) f.gone = true;
    else {
      setState(f, 'idle');
      f.inv = 0.8;
    }
  }
}

function strike(w, f) {
  const a = ATTACKS[f.state];
  if (!a || f.t < a.from || f.t > a.to) return;
  const k = KINDS[f.kind];
  for (const o of w.fighters) {
    if (o.team === f.team || f.hits.has(o.id)) continue;
    const dx = (o.x - f.x) * f.face;
    if (dx < -0.3 || dx > a.range * (k.scale || 1) || Math.abs(o.z - f.z) > 0.95 || Math.abs(o.y - f.y) > 1.7) continue;
    if (damage(w, o, a.dmg * k.power, f.face, a.launch)) {
      f.hits.add(o.id);
      f.mp = Math.min(100, f.mp + 4);
    }
  }
}

export function think(w, f, target) {
  const inp = { ...NO_INPUT };
  if (!target || target.hp <= 0 || (f.state !== 'idle' && f.state !== 'walk')) return inp;
  const k = KINDS[f.kind];
  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const reach = 1.2 * (k.scale || 1);
  f.face = Math.sign(dx) || f.face;
  if (Math.abs(dz) > 0.4) inp.z = Math.sign(dz);
  if (k.ranged && Math.abs(dx) > 2) {
    if (Math.abs(dx) > 7) inp.x = Math.sign(dx);
    else if (Math.abs(dx) < 4 && Math.abs(f.x) < ARENA.x - 1) inp.x = -Math.sign(dx);
    if (!inp.z && !inp.x && f.cd <= 0) {
      inp.special = true;
      f.cd = 2 + w.rng() * 1.5;
    }
    return inp;
  }
  if (Math.abs(dx) > reach) inp.x = Math.sign(dx);
  else if (!inp.z && f.cd <= 0 && target.state !== 'down') {
    f.cd = 0.9 + w.rng() * 1.3;
    setState(f, 'wind');
    f.vx = f.vz = 0;
  }
  return inp;
}

function move(f, dt) {
  f.x = clamp(f.x + f.vx * dt, -ARENA.x, ARENA.x);
  f.z = clamp(f.z + f.vz * dt, -ARENA.z, ARENA.z);
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy * dt;
    f.vy -= 24 * dt;
    if (f.y <= 0) {
      f.y = f.vy = 0;
      if (f.state === 'jump' || f.state === 'kick') setState(f, 'idle');
    }
  } else if (f.state !== 'walk') {
    const drag = Math.exp(-9 * dt);
    f.vx *= drag;
    f.vz *= drag;
  }
}

function moveShots(w, dt) {
  for (const s of w.shots) {
    s.x += s.dir * 11 * dt;
    s.life -= dt;
    for (const o of w.fighters) {
      if (o.team === s.team || Math.abs(o.x - s.x) > 0.7 || Math.abs(o.z - s.z) > 0.8 || o.y > 1.3) continue;
      if (damage(w, o, s.dmg, s.dir, s.element === 'fire', s.element)) {
        s.life = 0;
        break;
      }
    }
  }
  w.shots = w.shots.filter((s) => s.life > 0 && Math.abs(s.x) < ARENA.x + 3);
}

function separate(w, dt) {
  const foes = w.fighters.filter((f) => f.team === 'foe' && f.hp > 0);
  for (const a of foes) for (const b of foes) {
    if (a.id >= b.id || Math.abs(a.x - b.x) > 0.9 || Math.abs(a.z - b.z) > 0.8) continue;
    const push = (a.z >= b.z ? 1 : -1) * 1.5 * dt;
    a.z = clamp(a.z + push, -ARENA.z, ARENA.z);
    b.z = clamp(b.z - push, -ARENA.z, ARENA.z);
  }
}

function waves(w, dt) {
  if (w.player.gone) {
    w.status = 'lost';
    return;
  }
  if (w.fighters.some((f) => f.team === 'foe')) return;
  if (w.wave === WAVES.length) {
    if (w.player.hp > 0) w.status = 'won';
    return;
  }
  w.breakT -= dt;
  if (w.breakT > 0) return;
  WAVES[w.wave].forEach((kind, i) => {
    const side = i % 2 ? -1 : 1;
    spawn(w, kind, 'foe', side * (ARENA.x - 1), (w.rng() * 2 - 1) * ARENA.z);
  });
  if (w.wave > 0 && w.player.hp > 0) w.player.hp = Math.min(KINDS[w.player.kind].hp, w.player.hp + 30);
  w.wave++;
  w.breakT = 1.5;
  w.events.push({ type: 'wave', wave: w.wave });
}

export function step(w, dt, input) {
  if (w.status !== 'play') return;
  for (const f of w.fighters) {
    f.t += dt;
    f.inv = Math.max(0, f.inv - dt);
    f.slow = Math.max(0, f.slow - dt);
    f.cd -= dt;
    f.mp = Math.min(100, f.mp + 7 * dt);
    control(w, f, f === w.player ? { ...NO_INPUT, ...input } : think(w, f, w.player));
    move(f, dt);
    strike(w, f);
  }
  moveShots(w, dt);
  separate(w, dt);
  w.score += w.fighters.filter((f) => f.gone && f.team === 'foe').reduce((s, f) => s + KINDS[f.kind].hp * 10, 0);
  w.fighters = w.fighters.filter((f) => !f.gone);
  waves(w, dt);
}

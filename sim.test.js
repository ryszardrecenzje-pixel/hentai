import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, spawn, step, damage, addItem, ARENA } from './sim.js';
import { HEROES, KINDS, ITEMS, DROPS, STAGES } from './data.js';

const DT = 1 / 60;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function duel(hero = 'ren', foeKind = 'bandit') {
  const w = createWorld([hero], 0, seeded(7));
  w.dropT = 1e9;
  const foe = spawn(w, foeKind, 'foe', -3, 0);
  foe.cd = 1e9;
  return { w, p: w.players[0], foe };
}
const run = (w, n, input = {}) => { for (let i = 0; i < n; i++) step(w, DT, [input]); };
const tap = (w, ...keys) => { for (const k of keys) { step(w, DT, [{ press: [k] }]); run(w, 3); } };
const KEY = { F: 'R', D: 'D', U: 'U', V: 'V', A: 'A', J: 'J' };

test('dane są spójne', () => {
  for (const s of STAGES) for (const wave of s.waves) for (const k of wave) assert.ok(KINDS[k], k);
  for (const d of DROPS) assert.ok(ITEMS[d], d);
  for (const [id, h] of Object.entries(HEROES)) assert.equal(new Set(h.moves.map((m) => m.seq)).size, h.moves.length, id);
});

test('każda moc każdej postaci wychodzi ze swojej sekwencji i się kończy', () => {
  for (const [id, h] of Object.entries(HEROES)) for (const m of h.moves) {
    const { w, p } = duel(id);
    p.mp = 100;
    tap(w, ...[...m.seq].map((k) => KEY[k]));
    assert.equal(p.move, m, `${id}: ${m.name}`);
    assert.ok(p.mp < 100);
    run(w, 120);
    assert.ok(['idle', 'walk'].includes(p.state), `${id}: ${m.name} utknęło w ${p.state}`);
  }
});

test('zbyt wolna sekwencja daje zwykły cios', () => {
  const { w, p } = duel();
  tap(w, 'D');
  run(w, 40);
  tap(w, 'R');
  run(w, 40);
  step(w, DT, [{ press: ['A'] }]);
  assert.equal(p.state, 'punch1');
});

test('moc bez energii nie wychodzi', () => {
  const { w, p } = duel();
  p.mp = 0;
  tap(w, 'D', 'R', 'A');
  assert.notEqual(p.state, 'cast');
});

test('trzy ciosy ogłuszają, wejście chwyta, kierunek + atak rzuca', () => {
  const { w, p, foe } = duel();
  for (let i = 0; i < 90 && foe.state !== 'dizzy'; i++) step(w, DT, [{ press: i % 20 ? [] : ['A'] }]);
  assert.equal(foe.state, 'dizzy');
  for (let i = 0; i < 60 && p.state !== 'catch'; i++) step(w, DT, [{ x: Math.sign(foe.x - p.x) }]);
  assert.equal(p.state, 'catch');
  step(w, DT, [{ x: 1, press: ['A'] }]);
  assert.equal(foe.state, 'fall');
  assert.ok(foe.vx > 5);
});

test('dwa stuknięcia = bieg, z biegu wślizg, przewrót i skok', () => {
  for (const [key, state] of [['A', 'runattack'], ['D', 'roll'], ['J', 'dash']]) {
    const { w, p } = duel();
    tap(w, 'R', 'R');
    assert.equal(p.state, 'run');
    step(w, DT, [{ press: [key] }]);
    assert.equal(p.state, state);
  }
});

test('blok działa od przodu i da się go przełamać', () => {
  const { w, p } = duel();
  const taken = (f) => f.max - f.hp;
  const hit = { dmg: 10, fall: 16, guard: 25, dir: -1 };
  run(w, 2, { defend: true });
  damage(w, p, hit);
  const blocked = taken(p);
  damage(w, p, hit);
  damage(w, p, hit);
  assert.equal(p.state, 'broken');
  const b = duel();
  run(b.w, 2, { defend: true });
  damage(b.w, b.p, { ...hit, dir: 1 });
  assert.ok(taken(b.p) > blocked * 3);
});

test('salto ratuje przed upadkiem', () => {
  const { w, p } = duel();
  damage(w, p, { dmg: 5, fall: 70, guard: 0, dir: -1 });
  run(w, 12);
  assert.equal(p.state, 'fall');
  step(w, DT, [{ press: ['J'] }]);
  assert.equal(p.state, 'jump');
});

test('lód zamraża, ogień powala', () => {
  const { w, foe } = duel();
  damage(w, foe, { dmg: 1, fall: 10, guard: 0, dir: 1, element: 'ice' });
  assert.equal(foe.state, 'frozen');
  damage(w, foe, { dmg: 1, fall: 70, guard: 0, dir: 1, element: 'fire' });
  assert.equal(foe.state, 'fall');
});

test('picie leczy, a pusta butelka znika', () => {
  const { w, p, foe } = duel();
  foe.x = 12;
  p.hp = p.cap = 30;
  addItem(w, 'milk', p.x, p.z, 0);
  for (let i = 0; i < 400; i++) step(w, DT, [{ press: i % 40 ? [] : ['A'] }]);
  assert.ok(p.hp > 80);
  assert.equal(w.items.length, 0);
  assert.equal(p.item, null);
});

test('rzucona skrzynia trafia, bumerang wraca do ręki', () => {
  const { w, p, foe } = duel();
  foe.x = p.x + 4;
  addItem(w, 'crate', p.x, p.z, 0);
  tap(w, 'A');
  run(w, 20);
  tap(w, 'A');
  run(w, 40);
  assert.ok(foe.hp < foe.max);
  const b = duel();
  b.foe.z = 4;
  addItem(b.w, 'boomerang', b.p.x, b.p.z, 0);
  tap(b.w, 'A');
  run(b.w, 20);
  tap(b.w, 'R', 'R', 'A');
  assert.equal(b.p.item, null);
  run(b.w, 150);
  assert.equal(b.p.item?.kind, 'boomerang');
});

test('poległy partner wraca na następnym poziomie', () => {
  const w = createWorld(['ren', 'mei'], 0, seeded(5));
  w.wave = STAGES[0].waves.length;
  damage(w, w.players[1], { dmg: 999, fall: 70, guard: 0, dir: 1 });
  run(w, 200);
  assert.equal(w.stage, 1);
  assert.ok(w.fighters.includes(w.players[1]) && w.players[1].hp > 0);
});

// Bot gra tymi samymi klawiszami co człowiek: bije z bliska, z daleka wstukuje sekwencje.
function makeBot(rng) {
  let queue = [];
  let wait = 0;
  return (w, p) => {
    const foes = w.fighters.filter((f) => f.team === 'foe' && f.hp > 0 && !['down', 'fall'].includes(f.state));
    const f = foes.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (wait-- > 0) return {};
    if (queue.length) {
      wait = 3;
      return { press: [queue.shift()] };
    }
    if (p.item && ITEMS[p.item.kind].drink && (!f || Math.abs(f.x - p.x) > 3)) {
      wait = 5;
      return { press: ['A'] };
    }
    if (!f) return {};
    const dx = f.x - p.x;
    const dz = f.z - p.z;
    const dist = Math.abs(dx);
    if (dist < 2.2 && f.state === 'wind' && rng() < 0.25) return { defend: true, press: ['D'] };
    if (p.state === 'defend' && f.t < 0.5 && dist < 2.2) return { defend: true };
    const lined = Math.abs(dz) < 0.5;
    if (lined && ['idle', 'walk'].includes(p.state) && rng() < 0.06) {
      const ok = KINDS[p.kind].moves.filter((m) => p.mp >= m.mp && (m.type === 'shot' ? dist < 7 : m.type === 'heal' ? p.hp < p.max * 0.5 : ['rush', 'upper', 'nova'].includes(m.type) && dist < 2.4));
      if (ok.length) {
        const m = ok[Math.floor(rng() * ok.length)];
        queue = [...m.seq].map((k) => (k === 'F' ? (dx < 0 ? 'L' : 'R') : k));
        return {};
      }
    }
    if (dist < 1.3 && lined && Math.sign(dx) === p.face) return { press: rng() < 0.15 ? ['A'] : [] };
    return { x: dist < 1 && lined && Math.sign(dx) === p.face ? 0 : Math.sign(dx), z: lined ? 0 : Math.sign(dz) };
  };
}

test('każdy poziom da się przejść każdą postacią, a stan pozostaje poprawny', () => {
  const RUNS = 8;
  for (const hero of Object.keys(HEROES)) {
    const row = STAGES.map((_, stage) => {
      let wins = 0;
      for (let seed = 1; seed <= RUNS; seed++) {
        const rng = seeded(seed * 991 + stage);
        const w = createWorld([hero], stage, rng);
        const bot = makeBot(rng);
        for (let i = 0; i < 60 * 300 && w.status === 'play' && w.stage === stage; i++) {
          step(w, DT, [bot(w, w.players[0])]);
          for (const f of w.fighters) {
            assert.ok(Number.isFinite(f.x + f.y + f.z + f.hp + f.mp + f.cap));
            assert.ok(Math.abs(f.x) <= ARENA.x && Math.abs(f.z) <= ARENA.z && f.y >= 0 && f.hp >= 0 && f.hp <= f.cap && f.cap <= f.max);
          }
        }
        assert.ok(w.status !== 'play' || w.stage !== stage, `${hero}/${stage + 1}/${seed}: gra utknęła na fali ${w.wave}`);
        if (w.status !== 'lost') wins++;
      }
      return wins;
    });
    console.log(`bot ${hero}: wygrane na poziomach ${row.join(' ')} (z ${RUNS})`);
    assert.ok(row.every((n) => n > 0), `${hero}: poziom nie do przejścia dla bota (${row})`);
  }
});

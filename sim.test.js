import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, spawn, step, damage, ARENA, KINDS, SPECIAL_COST, WAVES } from './sim.js';

const DT = 1 / 60;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function duel() {
  const w = createWorld('ren', seeded(7));
  const foe = spawn(w, 'thug', 'foe', w.player.x + 1, 0);
  foe.cd = 99;
  return { w, foe };
}
const run = (w, n, input = {}) => { for (let i = 0; i < n; i++) step(w, DT, input); };

test('cios trafia raz na zamach', () => {
  const { w, foe } = duel();
  step(w, DT, { attack: true });
  run(w, 30);
  assert.ok(Math.abs(KINDS.thug.hp - foe.hp - 6 * KINDS.ren.power) < 1e-9);
});

test('trzeci cios kombinacji powala', () => {
  const { w, foe } = duel();
  let downed = false;
  for (let i = 0; i < 70; i++) {
    step(w, DT, { attack: i % 6 === 0 });
    downed ||= foe.state === 'down';
  }
  assert.ok(downed);
});

test('blok działa tylko od przodu', () => {
  const { w } = duel();
  const p = w.player;
  p.state = 'block';
  p.face = 1;
  damage(w, p, 10, -1, false);
  assert.equal(p.hp, KINDS.ren.hp - 2);
  damage(w, p, 10, 1, false);
  assert.equal(p.hp, KINDS.ren.hp - 12);
});

test('moc kosztuje energię i wymaga jej', () => {
  const { w } = duel();
  w.player.mp = SPECIAL_COST;
  step(w, DT, { special: true });
  assert.equal(w.player.state, 'cast');
  assert.ok(w.player.mp < 1);
  run(w, 40);
  w.player.mp = 0;
  step(w, DT, { special: true });
  assert.notEqual(w.player.state, 'cast');
});

test('skok kończy się na ziemi', () => {
  const { w } = duel();
  step(w, DT, { jump: true });
  assert.ok(w.player.y > 0);
  run(w, 60);
  assert.equal(w.player.y, 0);
});

test('bezczynny gracz przegrywa', () => {
  const w = createWorld('ren', seeded(3));
  run(w, 60 * 180);
  assert.equal(w.status, 'lost');
});

// Prosty bot: ustawia się w linii z najbliższym wrogiem, bije i używa mocy.
function bot(w, i) {
  const p = w.player;
  const foes = w.fighters.filter((f) => f.team === 'foe' && f.state !== 'down');
  const f = foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (!f) return {};
  const dx = f.x - p.x;
  const dz = f.z - p.z;
  const lined = Math.abs(dz) < 0.5;
  const near = Math.abs(dx) < 1.3 && lined;
  const turned = Math.sign(dx) === p.face;
  return {
    x: near && turned ? 0 : Math.sign(dx),
    z: lined ? 0 : Math.sign(dz),
    attack: near && turned && i % 8 === 0,
    special: lined && turned && Math.abs(dx) > 2 && i % 20 === 0,
  };
}

test('całą grę da się przejść każdą postacią, a stan pozostaje poprawny', () => {
  for (const hero of ['ren', 'yuki']) {
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = createWorld(hero, seeded(seed * 991));
      for (let i = 0; i < 60 * 300 && w.status === 'play'; i++) {
        step(w, DT, bot(w, i));
        for (const f of w.fighters) {
          assert.ok(Number.isFinite(f.x + f.y + f.z + f.hp + f.mp));
          assert.ok(Math.abs(f.x) <= ARENA.x && Math.abs(f.z) <= ARENA.z && f.y >= 0 && f.hp >= 0);
        }
      }
      assert.notEqual(w.status, 'play', `${hero}/${seed}: gra utknęła na fali ${w.wave}`);
      if (w.status === 'won') {
        wins++;
        assert.equal(w.wave, WAVES.length);
      }
    }
    console.log(`${hero}: bot wygrał ${wins}/20`);
    assert.ok(wins > 0, `${hero}: bot nigdy nie wygrał`);
  }
});

// Sekwencje: D = obrona, F = przód (lewo/prawo), U = góra, V = dół, A = atak, J = skok.
const shot = (seq, name, mp, o) => ({ seq, name, mp, type: 'shot', at: 0.18, dur: 0.45, dmg: 14, fall: 70, guard: 30, speed: 11, ...o });
const rush = (seq, name, mp, o, hit) => ({ seq, name, mp, type: 'rush', at: 0.1, dur: 0.6, speed: 11, hit: { dmg: 8, fall: 30, guard: 25, range: 1.5, rehit: 0.15, ...hit }, ...o });
const upper = (seq, name, mp, hit) => ({ seq, name, mp, type: 'upper', at: 0.05, dur: 0.75, speed: 3, vy: 8, hit: { dmg: 20, fall: 70, guard: 50, range: 1.6, ...hit } });
const nova = (seq, name, mp, o) => ({ seq, name, mp, type: 'nova', at: 0.35, dur: 0.8, dmg: 26, fall: 70, guard: 70, radius: 3.6, ...o });
const heal = (seq, name, mp, o) => ({ seq, name, mp, type: 'heal', at: 0.3, dur: 0.7, amount: 40, ...o });
const other = (seq, name, mp, type, o) => ({ seq, name, mp, type, at: 0.15, dur: 0.35, ...o });

export const HEROES = {
  ren: { name: 'Ren', role: 'ogień', hp: 125, speed: 4.6, power: 1.05, moves: [
    shot('DFA', 'Kula ognia', 14, { element: 'fire', repeat: true }),
    rush('DFJ', 'Płonący bieg', 24, { element: 'fire' }, { dmg: 13, fall: 70 }),
    shot('DVJ', 'Smoczy oddech', 26, { element: 'fire', count: 5, spread: 0.7, speed: 7, life: 0.5, dmg: 12, pierce: true }),
    nova('DUJ', 'Eksplozja', 50, { element: 'fire', hp: 8, dmg: 36 })] },
  yuki: { name: 'Yuki', role: 'lód', hp: 120, speed: 4.9, power: 1, moves: [
    shot('DFA', 'Lodowy pocisk', 18, { element: 'ice', dmg: 12, fall: 30 }),
    shot('DFJ', 'Kolce lodu', 28, { element: 'ice', look: 'spike', speed: 8, pierce: true, r: 1, dmg: 15 }),
    other('DVJ', 'Lodowe ostrze', 25, 'blade', { item: 'iceblade' }),
    nova('DUJ', 'Zamieć', 50, { element: 'ice', radius: 4.6, dmg: 20 })] },
  kaito: { name: 'Kaito', role: 'miecz', hp: 130, speed: 4.6, power: 1.1, moves: [
    shot('DFA', 'Fala ostrza', 14, { element: 'wind', repeat: true, dmg: 12, fall: 40 }),
    rush('DVA', 'Seria cięć', 18, { speed: 4, dur: 0.75 }, { dmg: 7, fall: 14, rehit: 0.12, range: 1.9 }),
    upper('DUA', 'Wschodzące cięcie', 20, { range: 1.9, dmg: 22 }),
    rush('DFJ', 'Szarża ostrza', 28, { speed: 14 }, { dmg: 22, fall: 70, rehit: 9, range: 1.9 })] },
  mei: { name: 'Mei', role: 'uzdrawianie', hp: 115, speed: 4.6, power: 1, moves: [
    shot('DFA', 'Kula światła', 13, { element: 'light', dmg: 13 }),
    shot('DUA', 'Ścigający dysk', 32, { element: 'light', homing: true, life: 4, speed: 8, dmg: 26 }),
    heal('DVJ', 'Uzdrowienie siebie', 55, { amount: 50 }),
    heal('DUJ', 'Uzdrowienie sojusznika', 50, { amount: 65, ally: true }),
    nova('DFJ', 'Świetlna bariera', 24, { element: 'light', radius: 2.4, dmg: 12 })] },
  hana: { name: 'Hana', role: 'łuk', hp: 110, speed: 5, power: 1, bow: true, moves: [
    shot('DFA', 'Uderzenie dłoni', 20, { element: 'wind', life: 0.25, r: 1.1, dmg: 24, guard: 70 }),
    shot('DJA', 'Pięć strzał', 26, { look: 'arrow', count: 5, spread: 0.45, speed: 16, dmg: 10, fall: 25 }),
    shot('DFJ', 'Przebijająca strzała', 34, { look: 'arrow', element: 'light', speed: 20, pierce: true, dmg: 28 })] },
  shin: { name: 'Shin', role: 'ninja', hp: 115, speed: 5.5, power: 1.05, moves: [
    shot('DFA', 'Shurikeny', 13, { look: 'star', count: 2, spread: 0.2, speed: 15, dmg: 7, fall: 20, guard: 12, repeat: true }),
    upper('DUA', 'Kopnięcie cienia', 12),
    other('DVJ', 'Krok przez cień', 14, 'blink'),
    other('DUJ', 'Niewidzialność', 45, 'hide', { time: 5 })] },
  goro: { name: 'Goro', role: 'piorun', hp: 155, speed: 4, power: 1.15, armor: true, moves: [
    shot('DFA', 'Gromowa dłoń', 26, { element: 'bolt', life: 0.35, r: 1.1, dmg: 26, guard: 70 }),
    rush('DFJ', 'Gromowy kop', 15, { element: 'bolt' }, { dmg: 18, fall: 70, rehit: 9 }),
    nova('DUJ', 'Wir burzy', 24, { element: 'bolt', radius: 2.8, dmg: 20 })] },
  tora: { name: 'Tora', role: 'tygrys', hp: 125, speed: 5, power: 1.1, moves: [
    shot('DFA', 'Tygrysia fala', 20, { element: 'wind', dmg: 17 }),
    upper('DUA', 'Salto z kopem', 8, { dmg: 15 }),
    rush('DVA', 'Kop z obrotu', 10, { speed: 6, dur: 0.45 }, { dmg: 14, fall: 60, rehit: 9 }),
    other('DUJ', 'Teleport', 12, 'blink'),
    rush('DFJ', 'Skok tygrysa', 36, { speed: 15, dur: 0.7 }, { dmg: 30, fall: 70, guard: 70, rehit: 9 })] },
};

// range = [min, max] odległość, z której SI używa ruchu.
export const ENEMIES = {
  bandit: { name: 'Bandyta', hp: 38, speed: 2.8, power: 0.65, combo: 2 },
  hunter: { name: 'Łucznik', hp: 28, speed: 2.7, power: 0.6, combo: 1, ranged: true, moves: [shot('', 'Strzała', 0, { look: 'arrow', speed: 13, dmg: 11, fall: 25, guard: 12, range: [2.5, 9] })] },
  brute: { name: 'Osiłek', hp: 68, speed: 2.6, power: 0.9, combo: 2, scale: 1.2, moves: [rush('', 'Szarża', 25, { speed: 9 }, { dmg: 16, fall: 70, rehit: 9 })].map((m) => ({ ...m, range: [2, 5] })) },
  jack: { name: 'Uliczny wojownik', hp: 48, speed: 3.4, power: 0.75, combo: 3, moves: [shot('', 'Fala', 30, { element: 'wind', dmg: 14, range: [3, 7] })] },
  monk: { name: 'Mnich', hp: 58, speed: 3, power: 0.75, combo: 3, guards: 0.5, moves: [shot('', 'Dłoń', 35, { element: 'light', life: 0.3, r: 1, dmg: 20, range: [0.5, 2.5] })] },
  sorcerer: { name: 'Czarownik', hp: 44, speed: 2.7, power: 0.7, combo: 1, ranged: true, moves: [
    shot('', 'Ogień', 25, { element: 'fire', speed: 9, range: [2.5, 8] }), shot('', 'Lód', 40, { element: 'ice', speed: 8, dmg: 10, fall: 30, range: [2.5, 8] })] },
  wolf: { name: 'Wilk', hp: 60, speed: 4.2, power: 0.8, combo: 3, moves: [{ ...rush('', 'Wilcze szpony', 25, {}, { dmg: 9, fall: 25 }), range: [1.5, 4] }] },
  knight: { name: 'Rycerz', hp: 95, speed: 2.3, power: 0.95, combo: 2, armor: true, guards: 0.4, scale: 1.15, weapon: 'sword' },
  oni: { name: 'Oni', hp: 190, speed: 3, power: 1.05, combo: 3, armor: true, boss: true, scale: 1.5, moves: [{ ...rush('', 'Szarża', 35, { speed: 10 }, { dmg: 18, fall: 70, rehit: 9 }), range: [2.5, 7] }] },
  wraith: { name: 'Upiór', hp: 200, speed: 4.4, power: 0.95, combo: 3, boss: true, scale: 1.2, moves: [
    shot('', 'Nietoperze', 45, { homing: true, count: 3, spread: 0.8, life: 3, speed: 6, dmg: 9, fall: 30, element: 'dark', range: [4, 12] }), { ...rush('', 'Szybki cios', 25, { speed: 13 }, { dmg: 15, fall: 70, rehit: 9 }), range: [2, 6] }] },
  shogun: { name: 'Szogun', hp: 240, speed: 3.4, power: 1.05, combo: 3, armor: true, boss: true, scale: 1.35, guards: 0.4, weapon: 'sword', moves: [shot('', 'Fala ostrza', 30, { element: 'wind', dmg: 16, r: 1, range: [3, 9] })] },
  dragon: { name: 'Smoczy Mag', hp: 250, speed: 3.2, power: 1.05, combo: 2, boss: true, scale: 1.3, moves: [
    { ...nova('', 'Wulkan', 60, { element: 'fire', radius: 3.4, at: 0.7, dur: 1.1 }), range: [0, 3] }, shot('', 'Ogień', 25, { element: 'fire', count: 3, spread: 0.5, dmg: 12, range: [3, 10] }), shot('', 'Lód', 35, { element: 'ice', dmg: 12, homing: true, life: 3, range: [3, 10] })] },
  emperor: { name: 'Cesarz Cieni', hp: 330, speed: 3.9, power: 1.1, combo: 3, armor: true, boss: true, scale: 1.45, guards: 0.3, moves: [
    { ...nova('', 'Zagłada', 70, { element: 'dark', radius: 4, at: 0.8, dur: 1.2 }), range: [0, 3.5] }, shot('', 'Czaszki', 28, { element: 'dark', count: 3, spread: 0.5, dmg: 12, range: [3, 11] }), { ...other('', 'Krok cienia', 30, 'blink'), range: [5, 20] }] },
};

export const KINDS = { ...HEROES, ...ENEMIES };

const light = (name, dmg, fall, o) => ({ name, hit: { dmg, fall, guard: 25, range: 1.9, from: 0.1, to: 0.25 }, throwDmg: dmg * 1.4, dur: 12, ...o });
export const ITEMS = {
  milk: { name: 'Mleko', drink: { hp: 11, mp: 3 }, dur: 5, throwDmg: 6 },
  cola: { name: 'Napój mocy', drink: { hp: 0, mp: 22 }, dur: 5, throwDmg: 6 },
  knife: light('Nóż', 11, 25, { throwDmg: 22 }),
  bat: light('Kij', 14, 70),
  sword: light('Miecz', 15, 35, { dur: 18 }),
  boomerang: light('Bumerang', 9, 25, { throwDmg: 18, returns: true }),
  iceblade: light('Lodowe ostrze', 17, 30, { element: 'ice', dur: 8 }),
  crate: { name: 'Skrzynia', heavy: true, throwDmg: 28, dur: 2 },
  boulder: { name: 'Głaz', heavy: true, throwDmg: 38, dur: 5 },
};
export const DROPS = ['milk', 'milk', 'cola', 'knife', 'bat', 'sword', 'boomerang', 'crate', 'crate', 'boulder'];

export const STAGES = [
  { name: 'Neonowa ulica', theme: 'city', waves: [['bandit', 'bandit'], ['bandit', 'bandit', 'hunter'], ['bandit', 'jack', 'hunter'], ['oni', 'bandit']] },
  { name: 'Bambusowy las', theme: 'forest', waves: [['hunter', 'hunter', 'bandit'], ['jack', 'jack', 'bandit'], ['brute', 'hunter', 'bandit'], ['wraith', 'hunter']] },
  { name: 'Śnieżna świątynia', theme: 'snow', waves: [['monk', 'monk'], ['monk', 'jack', 'hunter'], ['brute', 'monk', 'sorcerer'], ['shogun', 'monk']] },
  { name: 'Lawowa jaskinia', theme: 'lava', waves: [['sorcerer', 'brute'], ['wolf', 'wolf', 'hunter'], ['knight', 'sorcerer', 'jack'], ['dragon', 'wolf']] },
  { name: 'Pałac cieni', theme: 'palace', waves: [['knight', 'wolf'], ['wolf', 'monk', 'sorcerer'], ['knight', 'knight', 'hunter'], ['oni', 'jack'], ['emperor', 'sorcerer']] },
];

// What lies beyond a portal decides its pull (docs/dig-portal-gravity-lava.md §2).
// A portal has no gravity of its own: the mass of the terrain it joins pulls
// through it. A loose cluster holds minerals too thinly to be felt: no pull.
import { roll } from './roll.js';
import { blockYield, variantOf } from './minerals.js';
import { finds } from './finds.js';

// [kind, share, strength range]. Trial values.
export const beyondTable = [
  ['rock', 0.55, [2.4, 4.8]],
  ['cave', 0.20, [1.2, 2.4]],
  ['lava', 0.05, [3.0, 4.8]],
  ['loose', 0.15, [0, 0]],
  ['empty', 0.05, [0.4, 0.8]],
];
export const beyondKinds = ['rock', 'cave', 'lava', 'loose', 'empty', 'warehouse'];
export const beyondNames = {rock: '암반', cave: '동굴', lava: '용암', loose: '느슨한 군집', empty: '빈 공간', warehouse: '창고'};

// `kindRoll` picks the terrain, `strengthRoll` the pull within its range;
// `splitRoll` divides the open share between empty space and a warehouse.
export function rollBeyond(kindRoll, strengthRoll, splitRoll = 0) {
  let sum = 0;
  for (const [kind, share, [low, high]] of beyondTable) {
    sum += share;
    if (kindRoll < sum || kind === 'empty') {
      const beyond = kind === 'empty' && splitRoll >= 0.5 ? 'warehouse' : kind;
      return {beyond, strength: Math.round((low + (high - low) * strengthRoll) * 1000) / 1000};
    }
  }
}
// Saves from before v40 kept only a strength.
export function inferBeyond(strength) {
  if (!(strength >= 0.8)) return 'empty';
  return strength < 2.4 ? 'cave' : 'rock';
}
// The chunk a portal lands in: lava keeps its distance (the arrival chunk is
// rock, its neighbour the lava, docs §3).
export const arrivalKind = beyond => beyond === 'lava' ? 'rock' : beyond;

// A loose cluster's floating lumps: 32-64, mostly one mineral but mixed.
// Pure, so the save can rebuild a lump the world made before its first checkpoint.
export function looseLumps(seed, chunk, epoch = 0, layer = 'dump') {
  const key = 'loose:' + chunk.join(',') + ':' + epoch + ':';
  const r = k => roll(seed, key + k);
  const mineral = i => {
    const y = blockYield(seed, chunk, epoch, 4096 + i, k => roll(seed, key + k), layer);
    return [y.base, y.companion].find(id => id && id !== 'rock') ?? 'iron';
  };
  const main = mineral(0);
  const count = 32 + Math.floor(r('count') * 33);
  return Array.from({length: count}, (_, i) => {
    const id = r(i + 'mix') < 0.6 ? main : mineral(i + 1);
    return {
      id: key + i,
      point: chunk.map((n, a) => n * 32 + 0.5 + (r(i + 'p' + a) - 0.5) * 26),
      speed: [0, 0, 0], cooldown: 0,
      mineral: id, variant: variantOf(id, r(i + 'v')),
    };
  });
}

// A lava chunk's basalt shell (docs §3): its rock is basalt, and the heat
// minerals grown beside the melt pay half again (one more, half the time).
export const heatMinerals = ['chromite', 'platinum', 'diamond'];
export function shellYield(found, sample) {
  const out = {...found};
  if (out.base === 'rock') out.baseVariant = 'basalt';
  const hot = [out.base, out.companion].find(id => heatMinerals.includes(id));
  out.bonus = hot && sample < 0.5 ? hot : null;
  return out;
}

// What lies on a planet's surface where the machine arrives (docs/dig-exoplanets.md §5):
// 8-16 pieces, two in five a part of an alien lifeform, the rest lumps of the
// planet's own minerals. Pure, so the save can rebuild one taken before its first checkpoint.
const aliens = finds.filter(f => f.category === 'alien' && f.weight > 0);
export function surfaceFinds(seed, layer) {
  const key = 'surface:0,0,0:0:';
  const r = k => roll(seed, key + k);
  const count = 8 + Math.floor(r('count') * 9);
  return Array.from({length: count}, (_, i) => {
    const point = [0.5 + (r(i + 'x') - 0.5) * 26, 1.5 + r(i + 'y') * 3, 0.5 + (r(i + 'z') - 0.5) * 26];
    const base = {id: key + i, point, speed: [0, 0, 0], cooldown: 0};
    if (r(i + 'alien') < 0.4) {
      let pick = r(i + 'kind') * aliens.reduce((n, f) => n + f.weight, 0), f = aliens.at(-1);
      for (const a of aliens) { if (pick < a.weight) { f = a; break; } pick -= a.weight; }
      return {...base, piece: {id: key + i, kind: f.id, variant: f.variants[0].variant}};
    }
    const y = blockYield(seed, [0, 0, 0], 0, 8192 + i, k => roll(seed, key + k), layer);
    const id = [y.base, y.companion].find(m => m && m !== 'rock') ?? 'rock';
    return {...base, mineral: id, variant: variantOf(id, r(i + 'v'))};
  });
}

// An ore block set where the exchanger's water met lava (docs/dig-exchanger.md §6):
// a mineral of the layer's table other than rock; heat minerals pay one more
// half the time, as at a lava chunk's shell. Pure, so the save can pay it.
export function oreYield(seed, layer, chunk, index) {
  const key = 'ore:' + chunk.join(',') + ':' + index + ':';
  const r = k => roll(seed, key + k);
  const y = blockYield(seed, chunk, 0, 16384 + index, r, layer);
  const base = [y.base, y.companion].find(id => id && id !== 'rock') ?? 'iron';
  return {base, baseVariant: variantOf(base, r('v')), companion: null, bonus: heatMinerals.includes(base) && r('heat') < 0.5 ? base : null};
}

// The accident day's item rain (docs/dig-time-travel.md §3): from 5 s after
// arrival the exit throws out an everyday item or Earth object every 2 s, at
// most 40 a world. Pure, so the save can rebuild one taken before its first checkpoint.
export const rainStart = 5, rainEvery = 2, rainMax = 40;
// Heavy pieces (500 g and up) strike the hull like debris.
export const heavyGrams = 500;
const goods = finds.filter(f => ['household', 'artifact'].includes(f.category) && f.weight > 0 && !f.sensitive && f.id !== 'desk_clock');
export function rainPiece(seed, n) {
  const r = k => roll(seed, 'rain:' + n + ':' + k);
  let pick = r('kind') * goods.reduce((sum, f) => sum + f.weight, 0), f = goods.at(-1);
  for (const g of goods) { if (pick < g.weight) { f = g; break; } pick -= g.weight; }
  let v = r('variant') * f.variants.reduce((sum, x) => sum + x.share, 0), variant = f.variants.at(-1).variant;
  for (const x of f.variants) { if (v < x.share) { variant = x.variant; break; } v -= x.share; }
  return {id: 'rain:' + n, kind: f.id, variant};
}
export const rainHeavy = piece => (finds.find(f => f.id === piece.kind)?.grams ?? 0) >= heavyGrams;

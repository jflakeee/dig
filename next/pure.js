import { layerEnv } from './layers.js';
// Single-substance chunks (docs/dig-pure-chunks.md): a rock chunk whose every
// block is one mineral of one sub-species. Rolled apart from the terrain kind
// (same key family, ':pure'), so terrain shapes of saved worlds never change.
// More of them appear as the machine passes more portals. Trial values.
import { roll } from './roll.js';
import { isVoid, voidDepth, pureBoost, singularity } from './void.js';
import { terrainKind } from './chunk-terrain.js';
import { table, variantOf, blockYield } from './minerals.js';
import { finds } from './finds.js';
import { capsuleOnly } from './specimens.js';
import { pureFactor, tableLayer } from './era.js';
export const pureVeinChance = trips => Math.min(0.06, 0.02 + 0.005 * Math.max(0, trips ?? 0));
// Each mineral's usual share of mined blocks (base or companion).
export const usualShares = (() => {
  const rate = {};
  for (const [w, base, entries] of table) {
    const p = w / 10000;
    if (base) rate[base] = (rate[base] ?? 0) + p;
    for (const [id, ew] of entries) rate[id] = (rate[id] ?? 0) + p * ew / 10000;
  }
  return rate;
})();
// A pure vein picks its mineral by the square root of the usual share:
// common ones still lead, rare ones turn up several times more often.
export const pureWeights = (() => {
  const roots = Object.entries(usualShares).map(([id, r]) => [id, Math.sqrt(r)]);
  const total = roots.reduce((n, [, r]) => n + r, 0);
  return roots.map(([id, r]) => [id, r / total]);
})();
const cache = new Map();
// The vein of a chunk ([x, y, z] coordinate, generation) or null. The start
// chunk never is one.
// A planet may hold more pure veins (docs/dig-exoplanets.md §4).
export function pureVein(seed, chunk, epoch, trips, layer = 'dump', era = 'now', lawPure = 1) {
  if (!Number.isSafeInteger(seed) || chunk.every(v => v === 0)) return null;
  const id = chunk.join(',') + ':' + (epoch ?? 0);
  // The sorted future holds three times as many (docs/dig-time-travel.md §2).
  // The black hole: more toward the singularity, all of it there (docs/dig-black-hole.md §4).
  const depth = isVoid(layer) ? voidDepth(seed, chunk) : 0;
  // A new world's law may double them (docs/dig-creation.md §4).
  const factor = layerEnv(layer).pure * pureFactor(era) * pureBoost(depth) * lawPure;
  const key = seed + '/' + id + '/' + Math.min(8, trips ?? 0) + '/' + factor;
  if (cache.has(key)) return cache.get(key);
  let vein = null;
  if (depth >= singularity || (terrainKind(roll(seed, id + ':kind'), era) === 'rock' && roll(seed, id + ':pure') < pureVeinChance(trips) * factor)) {
    let sample = roll(seed, id + ':pure-mineral'), mineral = pureWeights.at(-1)[0];
    for (const [m, w] of pureWeights) { if (sample < w) { mineral = m; break; } sample -= w; }
    vein = {mineral, variant: variantOf(mineral, roll(seed, id + ':pure-variant')), axis: Math.floor(roll(seed, id + ':pure-axis') * 3)};
  }
  if (cache.size > 2048) cache.clear();
  cache.set(key, vein);
  return vein;
}
// What a block yields, a pure vein overriding the usual roll: its one mineral
// and sub-species, no companion.
export function yieldAt(seed, chunk, epoch, index, trips, layer = 'dump', era = 'now', law = null) {
  const vein = pureVein(seed, chunk, epoch, trips, layer, era, law?.pure ?? 1);
  if (vein) return {base: vein.mineral, baseVariant: vein.variant, companion: null, companionVariant: null, pure: true};
  // The favored mineral of a new world's law takes over some blocks (docs/dig-creation.md §4).
  const key = chunk.join(',') + ':' + (epoch ?? 0) + ':cell' + index + ':favored';
  if (law?.favored && roll(seed, key) < law.favorChance)
    return {base: law.favored, baseVariant: variantOf(law.favored, roll(seed, key + '-variant')), companion: null, companionVariant: null};
  return blockYield(seed, chunk, epoch, index, undefined, tableLayer(layer, era));
}

// Single-substance stores in warehouse chunks (docs/dig-pure-chunks.md §1):
// 30% of warehouse chunks float one kind only, two thirds of them an everyday
// item or Earth object (24–40), one third a capsule-only element (6–12).
export const pureStoreChance = 0.3;
// Everyday items and Earth objects that can fill a store: found ones, not the
// stopped clock (its time is per piece) and nothing sensitive.
export const storeKinds = finds.filter(f => ['household', 'artifact'].includes(f.category) && f.weight > 0 &&
  !f.sensitive && f.id !== 'desk_clock').map(f => f.id);
export function pureStore(seed, chunk, epoch, era = 'now') {
  if (!Number.isSafeInteger(seed) || chunk.every(v => v === 0)) return null;
  const id = chunk.join(',') + ':' + (epoch ?? 0);
  if (terrainKind(roll(seed, id + ':kind'), era) !== 'warehouse' || roll(seed, id + ':pure') >= pureStoreChance) return null;
  const pick = (list, key) => list[Math.min(list.length - 1, Math.floor(roll(seed, id + key) * list.length))];
  if (roll(seed, id + ':pure-type') < 2 / 3)
    return {type: 'stock', kind: pick(storeKinds, ':pure-kind'), count: 24 + Math.floor(roll(seed, id + ':pure-count') * 17)};
  return {type: 'capsules', element: pick(capsuleOnly, ':pure-element'), count: 6 + Math.floor(roll(seed, id + ':pure-count') * 7)};
}
// The piece a store's item becomes when collected; its id is the item's work key.
export function storedPiece(store, key) {
  if (store.type === 'capsules') return {id: key, kind: 'capsule', element: store.element};
  const f = finds.find(x => x.id === store.kind);
  return {id: key, kind: store.kind, variant: f.variants[0].variant};
}

// Shelves (docs/dig-pure-chunks.md §7): along the vein's axis every fourth
// layer is a seam, drawn darker and smooth, and only within `seamReach` cells
// of the machine. Nothing else about the block changes.
export const seamReach = 6;
export const isSeam = (vein, cell) => !!vein && ((cell[vein.axis] + 15) & 3) === 0;
// A store's goods settle on a grid around the chunk's centre: item `id` of
// `count`, 2.5 m apart.
export function gridPoint(chunk, id, count) {
  const side = Math.ceil(Math.cbrt(count)), spacing = 2.5, half = (side - 1) / 2;
  const at = [id % side, Math.floor(id / side) % side, Math.floor(id / side / side)];
  return chunk.map((c, i) => c * 32 + 1 + (at[i] - half) * spacing);
}
// The warehouse clue track (§8): what the number of single-substance kinds
// seen unlocks. The added ending line follows any ending from ten kinds on.
export const clueSteps = {murmur: 3, exchange: 6, last: 10};
export const endingLine = '창고는 오늘도 조금 더 정돈되었다.';
// Eight tidy shelves in the sorting store count the same (docs/dig-world-expansion.md §4).
export const withWarehouseLine = (lines, pureLog, tidy = 0) => (pureLog?.length ?? 0) >= clueSteps.last || tidy >= 8 ? [...lines, endingLine] : lines;

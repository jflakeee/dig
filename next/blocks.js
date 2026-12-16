// Larger blocks (docs/dig-genre-mechanics.md §5): ore comes in three sizes,
// scaled to the machine. Each 12-cell region takes one size at random, fixed
// by the world seed; inside it, aligned k×k×k groups that are wholly solid
// are one large block. Cutting any cell of one cuts the whole group (every
// cell still pays its own yield) and takes k times as long.
import { roll } from './roll.js';
export const regionSide = 12;
const shares = [0.5, 0.3, 0.2];
// The three sizes (cells a side) for the machine's scale (body radius over
// base): consecutive steps of a ladder of sizes that tile a 12-cell region,
// so a group never straddles two regions. A bigger body meets bigger blocks.
export const sizeLadder = [1, 2, 3, 4, 6];
export const sizeOptions = scale => scale < 1.5 ? [1, 2, 3] : scale < 2.25 ? [2, 3, 4] : [3, 4, 6];
// The largest cut one save takes: an 8×8×8 block (a grain-8 chunk's base block).
export const maxCut = 512;
// Grain (2026-12-15): a chunk made while the body is large is a scaled-up
// chunk. Its base block is `grain` cells a side and its chunk is `grain`
// chunks a side (world.js), so a large body meets the same world as a small
// one, only larger. The grain doubles each time the body doubles against
// its first size (2026-12-16): ×2 → 2, ×4 → 4, ×8 → 8. Capped at 8 (a
// 512-cell block, one save's limit).
export const grainLadder = [1, 2, 4, 8];
// Between 1.5 and 2 new chunks are already of grain 2: at 2 the world is
// halved (next/rescale.js) and they become ordinary chunks exactly. Where
// the world cannot be halved (a planet, the void, the tutorial) the body
// grows on and the grain follows it.
export const grainFor = scale => scale >= 2 - 1e-9 ? grainLadder.filter(g => g <= scale + 1e-9).at(-1) : scale >= 1.5 ? 2 : 1;
// Grains a saved scaled chunk may hold: the ladder, and the steps of
// 2026-12-15 (3, 5, 6) that early saves still carry.
export const savedGrains = [2, 3, 4, 5, 6, 8];
// Cells a chunk has on a side, in blocks: a grain chunk has as many grain blocks.
export const chunkBlocks = 32;
// A grain chunk's sizes, in base blocks: 1·2·3 as at the start, as far as the
// block stays within 8 cells a side.
export const grainSizes = g => [1, 2, 3].filter(m => m * g <= 8);
const pick = (sample, options) => {
  let edge = 0;
  for (let i = 0; i < options.length; i++) {
    edge += shares[i];
    if (sample < edge) return options[i];
  }
  return options.at(-1);
};
// The block frame of a cell: its size `k` and lowest corner `anchor`, and the
// base block under it (`base` cells a side from `baseAnchor`; 1 and the cell
// itself outside a grain chunk).
// `options` is the size list, or a function of the region's lowest corner
// (and the cell) giving it: each chunk keeps the sizes of the body that first
// exposed it (docs/dig-genre-mechanics.md §5), so growing never resizes what
// is in view. The function may instead give a grain frame {grain, origin}:
// the cell's chunk is a grain chunk whose blocks are aligned to `origin`, its
// lowest cell; sizes are then rolled per 12-block region of that chunk.
export function blockFrame(seed, cell, options) {
  const region = cell.map(v => Math.floor(v / regionSide));
  if (typeof options === 'function') options = options(region.map(v => v * regionSide), cell);
  if (Array.isArray(options)) {
    const k = pick(roll(seed ?? 0, 'block-size:' + region.join(',')), options);
    return {k, anchor: cell.map(v => Math.floor(v / k) * k), base: 1, baseAnchor: cell.slice()};
  }
  const {grain: g, origin} = options;
  const at = cell.map((v, i) => Math.floor((v - origin[i]) / g));
  const zone = at.map(v => Math.floor(v / regionSide));
  let m = pick(roll(seed ?? 0, 'block-size:' + g + ':' + origin.join(',') + ':' + zone.join(',')), grainSizes(g));
  let low = at.map(v => Math.floor(v / m) * m);
  // A group that would run past the chunk's far side stays base blocks.
  if (low.some(v => v < 0 || v + m > chunkBlocks)) { m = 1; low = at; }
  const place = l => l.map((v, i) => origin[i] + v * g);
  return {k: m * g, anchor: place(low), base: g, baseAnchor: place(at)};
}
export function blockSize(seed, cell, options) {
  return blockFrame(seed, cell, options).k;
}
// The k×k×k cells from `anchor`, anchor first.
export function cube(anchor, k) {
  const out = [];
  for (let x = 0; x < k; x++)
    for (let y = 0; y < k; y++)
      for (let z = 0; z < k; z++) out.push([anchor[0] + x, anchor[1] + y, anchor[2] + z]);
  return out;
}
// The aligned group of size k that holds `cell`, anchor (lowest corner) first.
export function groupOf(cell, k) {
  return cube(cell.map(v => Math.floor(v / k) * k), k);
}
// The whole block drawn at `cell`: its large block when wholly solid, else
// its base block when wholly solid and more than one cell, else null.
export function wholeBlock(solid, seed, cell, options) {
  const f = blockFrame(seed, cell, options);
  for (const [k, anchor] of [[f.k, f.anchor], [f.base, f.baseAnchor]]) {
    if (k <= 1) continue;
    const cells = cube(anchor, k);
    if (cells.every(c => solid(...c))) return {k, cells, anchor};
  }
  return null;
}
// The block a cut of `cell` takes: the whole block, or what is left solid of
// a grain chunk's base block (a cell cut alone, by lava or debris, never
// leaves a base block in pieces to cut one at a time); null for one cell.
export function bigBlock(solid, seed, cell, options) {
  const whole = wholeBlock(solid, seed, cell, options);
  if (whole) return whole;
  const f = blockFrame(seed, cell, options);
  if (f.base <= 1) return null;
  const cells = cube(f.baseAnchor, f.base).filter(c => solid(...c));
  return cells.length ? {k: f.base, cells, anchor: f.baseAnchor} : null;
}
// Cells a cut takes: each chosen cell, or its whole large block; at most `cap`.
export function expandCut(solid, seed, cells, options, cap = maxCut) {
  const seen = new Set(), out = [];
  for (const cell of cells) {
    const group = bigBlock(solid, seed, cell, options)?.cells ?? [cell];
    if (out.length + group.length > cap) continue;
    for (const c of group) {
      const key = c.join();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}

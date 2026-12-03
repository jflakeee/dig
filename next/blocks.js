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
// The largest cut one save takes: a 6×6×6 block.
export const maxCut = 256;
// `options` is the size list, or a function of the region's lowest corner
// giving it: each chunk keeps the sizes of the body that first exposed it
// (docs/dig-genre-mechanics.md §5), so growing never resizes what is in view.
export function blockSize(seed, cell, options) {
  const region = cell.map(v => Math.floor(v / regionSide));
  if (typeof options === 'function') options = options(region.map(v => v * regionSide));
  const sample = roll(seed ?? 0, 'block-size:' + region.join(','));
  let edge = 0;
  for (let i = 0; i < options.length; i++) {
    edge += shares[i];
    if (sample < edge) return options[i];
  }
  return options.at(-1);
}
// The aligned group of size k that holds `cell`, anchor (lowest corner) first.
export function groupOf(cell, k) {
  const anchor = cell.map(v => Math.floor(v / k) * k), out = [];
  for (let x = 0; x < k; x++)
    for (let y = 0; y < k; y++)
      for (let z = 0; z < k; z++) out.push([anchor[0] + x, anchor[1] + y, anchor[2] + z]);
  return out;
}
// The large block holding `cell`: its cells when the group is wholly solid
// and larger than one cell, else null.
export function bigBlock(solid, seed, cell, options) {
  const k = blockSize(seed, cell, options);
  if (k <= 1) return null;
  const cells = groupOf(cell, k);
  return cells.every(c => solid(...c)) ? {k, cells} : null;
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

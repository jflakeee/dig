// Territory (docs/dig-genre-mechanics.md §3): once a cut leaves a lump of
// solid cells joined to nothing larger, the lump breaks apart at once and
// every cell of it becomes items. A lump is found by following solid cells
// through their six faces; a walk that passes `limit` cells is still part of
// the rock mass and is left alone.
const sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const lumpLimit = 160;
export function lumpAt(solid, start, limit = lumpLimit) {
  if (!solid(...start)) return null;
  const seen = new Set([start.join()]), out = [start], queue = [start];
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [dx, dy, dz] of sides) {
      const c = [x + dx, y + dy, z + dz], key = c.join();
      if (seen.has(key) || !solid(...c)) continue;
      if (out.length >= limit) return null;
      seen.add(key);
      out.push(c);
      queue.push(c);
    }
  }
  return out;
}
// Lumps left loose by cutting `cells`: each solid face neighbour of a cut
// cell is followed; loose lumps are returned once each, at most `cap` cells.
export function looseLumps(solid, cells, cap = 256) {
  const taken = new Set(), out = [];
  for (const [x, y, z] of cells)
    for (const [dx, dy, dz] of sides) {
      const n = [x + dx, y + dy, z + dz];
      if (taken.has(n.join())) continue;
      const lump = lumpAt(solid, n);
      if (!lump || out.length + lump.length > cap) continue;
      for (const c of lump) { taken.add(c.join()); out.push(c); }
    }
  return out;
}

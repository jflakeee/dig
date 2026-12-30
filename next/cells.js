// Pure geometry shared by the game and the three.js renderer: kept apart from
// view3d.js so the game logic (and the 2D build) runs without loading three.js.

// Solid cells within `reach` of `around` that touch open air, as a flat
// [x, y, z, ...] list in x-y-z order. Each cell's solidity is asked once:
// an occupancy grid covers the sphere plus one cell, so the six neighbour
// checks read the grid instead of the world (about a fifth of the calls).
let occupancy = null;
// With `touching`, a cell that meets open air only along an edge or at a
// corner counts too: the renderer draws those so the cut corners of the
// stones around a concave edge show stone behind them, not the void.
export function exposedCells(world, around, reach, touching = false) {
  const [cx, cy, cz] = around.map(Math.floor), r = reach + 1, n = 2 * r + 1;
  if (!occupancy || occupancy.length !== n * n * n) occupancy = new Uint8Array(n * n * n);
  const at = (x, y, z) => ((x + r) * n + (y + r)) * n + (z + r);
  const near = (r + 0.5) * (r + 0.5);
  // 1 = solid, 0 = open, 2 = past the padded sphere: never asked, never read
  // as a face neighbour, and taken as solid by the edge and corner check.
  for (let x = -r; x <= r; x++)
    for (let y = -r; y <= r; y++)
      for (let z = -r; z <= r; z++)
        occupancy[at(x, y, z)] = x * x + y * y + z * z > near ? 2 : world.solid(cx + x, cy + y, cz + z) ? 1 : 0;
  const out = [], limit = reach * reach, step = n * n;
  const diagonals = touching ? diagonalOffsets(n) : null;
  for (let x = -reach; x <= reach; x++)
    for (let y = -reach; y <= reach; y++)
      for (let z = -reach; z <= reach; z++) {
        if (x * x + y * y + z * z > limit) continue;
        const i = at(x, y, z);
        if (!occupancy[i]) continue;
        if (occupancy[i + step] && occupancy[i - step] && occupancy[i + n] && occupancy[i - n] && occupancy[i + 1] && occupancy[i - 1] &&
          (!diagonals || diagonals.every(d => occupancy[i + d] !== 0))) continue;
        out.push(cx + x, cy + y, cz + z);
      }
  return out;
}

// Index steps to the 20 neighbours that share only an edge or a corner.
function diagonalOffsets(n) {
  const out = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++)
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1) out.push((x * n + y) * n + z);
  return out;
}

// How strongly an entrance portal pulls at a distance: 1 at its mouth,
// fading to 0 eight metres out, and only within the portal's own chunk.
export function portalPull(pos, portals, chunkOf, inside = false, scale = 1) {
  if (inside) return 1;
  let pull = 0;
  for (const p of portals) {
    const at = pos.map(v => chunkOf(Math.floor(v)));
    if (p.exit || !p.chunk.every((n, i) => at[i] >= n && at[i] < n + (p.span ?? 1))) continue;
    const distance = Math.hypot(...p.point.map((v, i) => v - pos[i]));
    pull = Math.max(pull, 1 - distance / (8 * Math.max(1, scale)));
  }
  return Math.max(0, Math.min(1, pull));
}

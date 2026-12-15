import { warehouseShare } from './era.js';
// A lava chunk is 3% (docs/dig-portal-gravity-lava.md §3), taken from rock.
// The sorted future takes warehouses out of open space (docs/dig-time-travel.md §2).
export function terrainKind(roll, era = 'now') {
  if (roll < 0.77) return 'rock';
  if (roll < 0.80) return 'lava';
  if (roll < 0.90) return 'cave';
  if (roll < 1 - warehouseShare(era)) return 'empty';
  return 'warehouse';
}
export const cargoNames = ['측량 렌즈', '금속 용기', '미확인 결정'];
const side = 32;
// A cell's place across its chunk on one axis, 0 to 31. In a grain chunk
// (world.js: `grain` blocks a side from the lowest chunk `macro`) it counts
// grain blocks across the whole scaled chunk, so the terrain is the same
// shape, `grain` times larger.
export function across(c, v, i) {
  return c?.grain > 1 ? Math.floor((v - (c.macro[i] * side - 15)) / c.grain) : (v + 15) & 31;
}

// A lava chunk is molten inside a one-cell basalt shell on its faces: the
// shell can be mined, the molten core cannot.
export function lavaCore(c, x, y, z) {
  if (c?.kind !== 'lava' || (c.surface && y >= 1)) return false;
  return [x, y, z].every((v, i) => { const l = across(c, v, i); return l > 0 && l < side - 1; });
}
export function naturalSolid(c, x, y, z) {
  // A planet's surface chunk is open above the ground (docs/dig-exoplanets.md §5).
  if (c.surface && y >= 1) return false;
  if (!c.kind || c.kind === 'rock' || c.kind === 'lava') return true;
  // The opening laser needs three mineable cells even in an open starter room.
  if (c.starterRocks && x === 0 && y === 0 && z >= 2 && z <= 4) return true;
  if (c.kind !== 'cave') return false;
  const a = across(c, x, 0) - 15, b = across(c, y, 1) - 15, d = across(c, z, 2) - 15;
  const r = 3 + c.seed % 4;
  return Math.min(a*a+b*b, b*b+d*d, a*a+d*d) > r*r;
}

// `span` chunks a side from chunk `at`: a grain chunk's goods float through
// the whole scaled chunk.
export function makeChunk(x, y, z, kind, seed, store = null, span = 1, at = [x, y, z]) {
  const chunk = {x,y,z,kind,seed,air:new Set(),remaining:Array(6).fill(1024),faces:[]};
  if (kind === 'rock' || kind === 'lava') return chunk;
  if (kind === 'cave') {
    for (let a = -15; a <= 16; a++)
      for (let b = -15; b <= 16; b++)
        if (!naturalSolid(chunk, a, b, -15))
          for (let i = 0; i < 6; i++) chunk.remaining[i]--;
    return chunk;
  }
  chunk.remaining.fill(0);
  if (kind === 'warehouse') {
    let state = seed;
    const coord = n => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return n * side - 12 + (26 + (span - 1) * side) * (state / 4294967296);
    };
    // A single-substance store floats its one kind instead of the usual nine goods.
    chunk.items = Array.from({length: store?.count ?? 9}, (_,id) => ({
      id, point: at.map(coord), type: null, ...(store ? {stored: true} : {}),
    }));
    if (store) chunk.store = store;
  }
  return chunk;
}

export function identify(item, chunk) {
  if (item.type == null) item.type = ((chunk.seed >>> (item.id * 3)) + item.id) % cargoNames.length;
  return item.type;
}

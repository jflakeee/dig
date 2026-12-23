import { isVoid, voidDepth, singularity, horizon } from './void.js';
import { lawsOf } from './universe.js';
import { yieldAt, pureVein, pureStore, gridPoint } from './pure.js';
import { roll } from './roll.js';
import { arrivalHazard, senseHazard } from './hazards.js';
import { simulate, hitHull, contactDamage } from './debris.js';
import { terrainKind, makeChunk, naturalSolid, identify, lavaCore } from './chunk-terrain.js';
import { tableLayer } from './era.js';
import { rollBeyond, arrivalKind, looseLumps, shellYield, surfaceFinds, oreYield, rainPiece, rainHeavy, rainStart, rainEvery, rainMax } from './beyond.js';
import { layerEnv } from './layers.js';
import { mineralIds, variants } from './minerals.js';
import { grainFor, savedGrains } from './blocks.js';
import { yieldKey } from './rescale.js';
// One cell is half a metre. Coordinates name a voxel by its lower corner.
export const radius = 0.92;
export const exitMouth = [0.5, 0.5, -0.98];
export const forward = (yaw, pitch) => [
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  Math.cos(yaw) * Math.cos(pitch),
];
export const offset = (p, d, t) => p.map((v, i) => v + d[i] * t);
// A portal's frame (docs/dig-world-expansion.md §3-1): `n` is the way through
// (the side it is entered from has dot(x - point, n) < 0), `u` and `v` span
// its square opening. A portal saved without `normal` lies on an axis.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export function portalFrame(portal) {
  if (portal.normal) {
    const n = unit(portal.normal);
    const u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return {n, u, v: cross(n, u)};
  }
  const n = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0];
  n[portal.axis] = portal.sign ?? 1;
  u[(portal.axis + 1) % 3] = 1;
  v[(portal.axis + 2) % 3] = 1;
  return {n, u, v};
}
// How far `x` lies past the portal's plane along its way through.
export const portalSide = (portal, x) => dot(x.map((c, i) => c - portal.point[i]), portalFrame(portal).n);
// Whether a body of the given size moving from `a` to `b` passes through the
// square opening of half-width `radius`, front side first.
export function crossesOpening(portal, a, b, size, radius = portal.radius) {
  const {n, u, v} = portalFrame(portal), p = portal.point;
  const before = dot(a.map((c, i) => c - p[i]), n), after = dot(b.map((c, i) => c - p[i]), n);
  if (before >= 0 || after < 0) return false;
  const t = -before / (after - before);
  const h = a.map((c, i) => c + (b[i] - c) * t - p[i]);
  return Math.abs(dot(h, u)) + size <= radius && Math.abs(dot(h, v)) + size <= radius;
}
// Exits let nothing in.
export function throughOpening(portal, a, b, size) {
  return !portal.exit && crossesOpening(portal, a, b, size);
}
// Use the same one-sided square opening for visible surfaces and laser targeting.
export function portalRayDistance(portal, pos, ray, limit) {
  const {n, u, v} = portalFrame(portal), p = portal.point, radius = portal.radius;
  const facing = dot(ray, n);
  if (facing <= 0.001) return Infinity;
  const t = dot(p.map((c, i) => c - pos[i]), n) / facing;
  if (t <= 0 || t > limit + 0.00001) return Infinity;
  const h = pos.map((c, i) => c + ray[i] * t - p[i]);
  return Math.abs(dot(h, u)) > radius || Math.abs(dot(h, v)) > radius ? Infinity : t;
}
// Chunks are 16 m wide. Their voxel coordinates share one world frame.
const side = 32;
const chunkOf = (cell) => Math.floor((cell + 15) / side);
export const microgravityChance = 0.25;
// Whether a portal pulls in the chunk at chunk coordinates `at`: its own
// chunk, or any chunk of the scaled chunk it opened in (`span` a side).
export const portalHolds = (portal, at) => portal.chunk.every((n, i) => at[i] >= n && at[i] < n + (portal.span ?? 1));
// Portals no longer wait for a cleared face: a new chunk rolls once whether a
// portal will open on one of its faces, and when. For the last minute before
// it opens the forming portal reads on the sensor as microgravity and pulls
// weakly. Trial values.
export const portalChance = 0.35;
export const portalDelay = [60, 360];     // seconds after the chunk first appears
export const formingSeconds = 60;
const pourInterval = 0.25; // seconds between minerals pouring out after arrival
// The chunk coordinate and bit index that own a voxel.
export function cellOwner(x, y, z) {
  return {chunk: [chunkOf(x), chunkOf(y), chunkOf(z)],
    index: (((x + 15) & 31) * side + ((y + 15) & 31)) * side + ((z + 15) & 31)};
}
// Whether a saved chunk (`air` as an index array or base64 bit mask) has the cell excavated.
export function savedAir(state, index) {
  if (Array.isArray(state.air)) return state.air.includes(index);
  return (atob(state.air).charCodeAt(index >> 3) & (1 << (index & 7))) !== 0;
}
export { roll };
// A block's kind fixed the first time it was seen on the 2D map (2026-12-14):
// rolled at random then, kept in its chunk's `seen` as [base, baseVariant,
// companion, companionVariant] and saved with the world. Null when not seen
// or not a valid kind.
export function seenYield(state, index) {
  const e = state?.seen?.[index];
  if (!Array.isArray(e) || e.length !== 4) return null;
  const [base, baseVariant, companion, companionVariant] = e;
  const ok = (id, variant) => mineralIds.includes(id) && (variants[id] ?? []).some(v => v[0] === variant);
  if (!ok(base, baseVariant) || (companion !== null && !ok(companion, companionVariant)) || (companion === null && companionVariant !== null)) return null;
  return {base, baseVariant, companion, companionVariant};
}
// Of the cells the hull overlaps, those that stop a move along `step`: only
// cells in the direction of motion. The hull can always back away from rock,
// so a body that grew in place (upgrade or growth) is not wedged by the rock
// behind or beside it.
export function blockingCells(cells, from, step) {
  return cells.filter(c => c.reduce((sum, v, i) => sum + (v + 0.5 - from[i]) * step[i], 0) > 0);
}
// Metres within which a single-substance store's goods are drawn to the machine.
export const storeDraw = 8;
// Most chunks kept beyond the loaded window when far chunks are kept
// (setKeep), whatever the device: the save's bound too.
export const keptMax = 4096;
// Cells past the screen's edge where chunks are already made (setView), so
// a chunk appears before it scrolls into view.
export const viewEdge = 8;
// Chunks along each axis that a view `extent` (half the cells it spans on
// each world axis, 0 for none) can show at once, wherever the machine is.
export function chunksShown(extent) {
  return extent.reduce((n, e) => n * (e > 0 ? Math.ceil(2 * (e + viewEdge) / side) + 1 : 1), 1);
}
export function createWorld(tutorial, random, arrivalRadius = 1.64, arrivalStrength = 2.8, saved, terrainRandom, seed, layer = 'dump', beyond = null, era = 'now', formScale = 1, universe = null) {
  seed = (saved?.seed ?? seed ?? Math.random() * 4294967296) >>> 0;
  // The Earth layer the portal reached (next/layers.js); a saved world keeps its own.
  layer = saved?.layer ?? layer;
  random ??= key => roll(seed, key);
  terrainRandom ??= random;
  // Times each coordinate has been reset; a new generation rolls new terrain.
  const generations = new Map(saved?.generations ?? []);
  const chunks = new Map();
  // Chunks left outside the loaded window while far chunks are kept
  // (setKeep): held as they were, oldest first, and brought back unchanged
  // when the machine returns. At most as many as the screen can show at its
  // widest times the setting's step, within the device's memory (game.js
  // keptCapFor, setKeep); past that the oldest resets.
  const kept = new Map();
  let keep = false;
  let elapsed = 0;
  const initial = {
    point: tutorial ? [0.5, 0.5, 7] : exitMouth, axis: 2, sign: tutorial ? 1 : -1,
    radius: tutorial ? 1.64 : arrivalRadius, strength: tutorial ? 0.6 : arrivalStrength, exit: !tutorial, chunk: [0, 0, 0],
    beyond: tutorial ? 'rock' : beyond ?? 'rock',
  };
  // The neighbour of the arrival chunk that is lava when the portal reached lava.
  const lavaSide = beyond === 'lava' && !saved && !tutorial ? (() => {
    const face = Math.floor(random('lava-side') * 6), at = [0, 0, 0];
    at[Math.floor(face / 2)] = face % 2 ? 1 : -1;
    return at;
  })() : null;
  // Bumped whenever a cell is opened or a chunk is dropped, so a renderer knows to rebuild.
  let version = 0;
  // The 2D build's plane (setFlat below); null in 3D.
  let flat = null;
  let body = radius;
  let cached,
    center = [0, 0, 0],
    hasMouth = true,
    // The laws of this universe (docs/dig-creation.md §4), set by the game from the save.
    law = lawsOf(universe),
    // The black hole: the deepest chunk reached toward the singularity (docs/dig-black-hole.md §3).
    deepest = 0;
  function chunkAt(x, y, z, create) {
    const cx = chunkOf(x),
      cy = chunkOf(y),
      cz = chunkOf(z);
    if (cached && cached.x === cx && cached.y === cy && cached.z === cz)
      return cached;
    const key = [cx, cy, cz].join(',');
    cached = chunks.get(key);
    if (!cached && create && kept.has(key)) {
      cached = kept.get(key);
      kept.delete(key);
      chunks.set(key, cached);
      if (cached.grain > 1) scaled.set(cached.grain + ':' + cached.macro.join(','), cached);
      version++;
    } else if (!cached && create) {
      const at = [cx, cy, cz], g = grainHere(at);
      cached = scaledOf(at) ?? (g > 1 ? makeGrain(at, g) : makeOne(cx, cy, cz));
      chunks.set(key, cached);
      if (cached.grain > 1) scaled.set(cached.grain + ':' + cached.macro.join(','), cached);
    }
    return cached;
  }
  // The grain a chunk made now takes (next/blocks.js grainFor): from the
  // body's scale, but 1 in the tutorial and wherever the scaled chunk would
  // reach the arrival chunk or its neighbours, which keep their own rules.
  function grainHere(at) {
    const g = tutorial ? 1 : grainFor(body / radius);
    if (g <= 1) return 1;
    return nearArrival(at, g) ? 1 : g;
  }
  // Whether the scaled chunk of grain g holding chunk `at` would reach the
  // arrival chunk or its neighbours.
  function nearArrival(at, g) {
    return at.map(n => Math.floor(n / g) * g).every(n => n <= 1 && n + g - 1 >= -1);
  }
  // Scaled chunks (docs/dig-genre-mechanics.md §5-1): a chunk made while the
  // body is large is one of g×g×g chunks from the aligned lowest one, all one
  // chunk g times larger: one kind and shape, one portal roll, goods spread
  // through it. Its chunks are made as they are reached, each from one
  // already there (`scaled` holds one per scaled chunk still loaded); chunks
  // made before it keep what they are. All of them are kept and dropped
  // together (stream).
  const scaled = new Map();
  function scaledOf(at) {
    for (const g of savedGrains) {
      const kin = scaled.get(g + ':' + at.map(n => Math.floor(n / g) * g).join(','));
      if (kin) return makeGrain(at, g, kin);
    }
    return null;
  }
  function makeGrain(at, g, kin = null) {
    const [cx, cy, cz] = at, key = at.join(','), epoch = generations.get(key) ?? 0;
    const macro = kin?.macro ?? at.map(n => Math.floor(n / g) * g), lead = kin?.lead ?? at;
    const isLead = !kin, id = key + ':' + epoch;
    // The scaled chunk's kind and seed come from the chunk made first; a
    // planet's sky and the singularity still hold in each of its chunks.
    let whole = kin ? kin.base ?? kin.kind : terrainKind(terrainRandom(id + ':kind'), era);
    if (whole === 'lava' && !layerEnv(layer).lava) whole = 'empty';
    const chunkSeed = kin ? kin.seed : whole === 'rock' ? 0 : Math.floor(terrainRandom(id + ':seed') * 0x100000000);
    const planet = layerEnv(layer).body === 'planet';
    let kind = whole;
    if (isVoid(layer) && voidDepth(seed, at) >= singularity) kind = 'rock';
    if (planet && cy >= 1) kind = 'sky';
    const store = kind === 'warehouse' && isLead ? pureStore(seed, at, epoch, era) : null;
    const chunk = makeChunk(cx, cy, cz, kind, chunkSeed, store, g, macro);
    chunk.epoch = epoch;
    chunk.grain = g;
    chunk.macro = macro;
    chunk.lead = lead;
    // What the scaled chunk is, for chunks made from this one later.
    if (whole !== kind) chunk.base = whole;
    // The goods float once, in the first chunk made.
    if (kind === 'warehouse' && !isLead) chunk.items = [];
    if (planet && cy === 0) chunk.surface = true;
    if (kind === 'loose') chunk.ejected = looseLumps(seed, at, epoch, tableLayer(layer, era));
    chunk.scale = Math.round(body / radius * 100) / 100;
    if (isLead && kind !== 'lava' && kind !== 'sky') schedulePortal(chunk, macro, id + ':portal:', g);
    return chunk;
  }
  function makeOne(cx, cy, cz) {
    const key = [cx, cy, cz].join(',');
    let made;
    const epoch = generations.get(key) ?? 0;
    const id = key + ':' + epoch;
    // A fresh arrival lands in the terrain its portal reached (docs/dig-portal-gravity-lava.md §2).
    const arriving = !tutorial && beyond && !saved && !cx && !cy && !cz && !epoch;
    // Lava keeps off the origin; a portal onto lava lands beside it (docs §3).
    const beside = !!lavaSide && !epoch && [cx, cy, cz].every((n, i) => n === lavaSide[i]);
    let kind = arriving ? arrivalKind(beyond) : beside ? 'lava' : terrainKind(terrainRandom(id + ':kind'), era);
    if (kind === 'lava' && !cx && !cy && !cz) kind = 'rock';
    // An ice moon has no melt: open space instead.
    if (kind === 'lava' && !layerEnv(layer).lava) kind = 'empty';
    // The singularity is solid, all one pure substance (docs/dig-black-hole.md §4).
    if (isVoid(layer) && voidDepth(seed, [cx, cy, cz]) >= singularity) kind = 'rock';
    // A planet's ground ends at y = 0: the chunks above are open sky
    // (docs/dig-exoplanets.md §5).
    const planet = layerEnv(layer).body === 'planet';
    if (planet && cy >= 1) kind = 'sky';
    made = makeChunk(cx, cy, cz, kind, kind === 'rock' ? 0 : Math.floor(terrainRandom(id + ':seed') * 0x100000000),
      kind === 'warehouse' ? pureStore(seed, [cx, cy, cz], epoch, era) : null);
    made.epoch = epoch;
    // The ground layer's chunks are open above the surface.
    if (planet && cy === 0) made.surface = true;
    if (kind === 'loose') made.ejected = looseLumps(seed, [cx, cy, cz], epoch, tableLayer(layer, era));
    // A fresh arrival on a planet finds things lying on the surface.
    if (planet && !tutorial && !saved && !cx && !cy && !cz && !epoch)
      made.ejected = [...(made.ejected ?? []), ...surfaceFinds(seed, layer)];
    // The body's scale when this chunk first appeared fixes its block sizes.
    made.scale = Math.round(body / radius * 100) / 100;
    // Where a scaled chunk could stand, blocks stay one cell until the body
    // has doubled (it is a scaled chunk from then on): sizes of scale 1.
    if (!tutorial && !nearArrival([cx, cy, cz], 2)) made.scale = Math.min(made.scale, 1);
    // The guaranteed tutorial entrance stands alone in its chunk.
    if (!(tutorial && !cx && !cy && !cz) && kind !== 'lava' && kind !== 'sky') schedulePortal(made, [cx, cy, cz], id + ':portal:');
    let draw = 0;
    if (!tutorial && hasMouth && cx===0 && cy===0 && cz===0 && !saved)
      made.hazard = arrivalHazard(() => terrainRandom(id + ':hazard:' + draw++));
    return made;
  }
  function localIndex(x, y, z) {
    return (((x + 15) & 31) * side + ((y + 15) & 31)) * side + ((z + 15) & 31);
  }
  // A chunk's one random portal: whether, which way it faces, where and when
  // it opens. It may open anywhere inside the chunk, not only on a face
  // (docs/dig-world-expansion.md §3-1).
  // A scaled chunk rolls once, for all its `span` chunks a side.
  function schedulePortal(chunk, owner, id, span = 1) {
    if (random(id + 'chance') >= portalChance * law.portal) return;
    // No portal opens past the event horizon (docs/dig-black-hole.md §4).
    if (isVoid(layer) && voidDepth(seed, owner) >= horizon) return;
    const face = Math.floor(random(id + 'face') * 6);
    // The kept phase board opens them sooner (docs/dig-time-travel.md §4).
    const ready = elapsed + (portalDelay[0] + random(id + 'delay') * (portalDelay[1] - portalDelay[0])) * formScale;
    scheduleFace(chunk, owner, Math.floor(face / 2), face % 2 ? 1 : -1, 'random', ready, random(id + 'depth'), span);
  }
  // A portal's opening: size, place, strength. `depth` in [0, 1) sets its
  // plane between the chunk's two faces on its axis (0.5 and up past the
  // middle toward `sign`); without it the portal sits on the face.
  // `ready` is when it opens.
  function scheduleFace(chunk, owner, axis, sign, cause, ready, depth = null, span = 1) {
      const id = owner.join(',') + ':' + (chunk.epoch ?? 0) + ':face' + (axis * 2 + Number(sign > 0)) + ':';
      // A scaled chunk's portal may open anywhere in it; its opening keeps
      // the usual sizes (portalRadius already grows them with the body).
      const across = side * span;
      const point = owner.map(n => n * side + 1 + (across - side) / 2);
      point[axis] += depth === null ? sign * across / 2 : Math.round((depth - 0.5) * (across - 4));
      const width = 1 + Math.floor(random(id + 'width') * side);
      for (let i = 0; i < 3; i++)
        if (i !== axis) point[i] += Math.floor(random(id + 'offset' + i) * (across - width + 1)) - (across - width) / 2;
      // The terrain beyond sets the pull; a loose cluster has none.
      const far = rollBeyond(random(id + 'beyond'), random(id + 'strength'), random(id + 'beyond-split'));
      if (far.beyond === 'lava' && !layerEnv(layer).lava) far.beyond = 'empty';
      // A random portal faces any way (docs/dig-world-expansion.md §3-1): its
      // way through is even over the sphere; `axis` and `sign` keep its
      // nearest axis for what still sorts portals by axis.
      let normal;
      if (cause === 'random') {
        const z = 2 * random(id + 'normal-z') - 1, a = 2 * Math.PI * random(id + 'normal-a'), r = Math.sqrt(1 - z * z);
        normal = [r * Math.cos(a), z, r * Math.sin(a)];
        axis = normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
        sign = normal[axis] < 0 ? -1 : 1;
      }
      chunk.faces.push({point, axis, sign, ...(normal ? {normal} : {}), chunk: owner, ...(span > 1 ? {span} : {}), exit: false,
        radius: width / 2, strength: far.strength, beyond: far.beyond,
        ready, cleared: elapsed, cause});
  }
  function enter(chunk) {
    if (chunk.entered) return;
    chunk.entered = true;
  }
  function dig(x, y, z, mined = true) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const chunk = chunkAt(x, y, z, true);
    const index = localIndex(x, y, z);
    // Flowing lava cannot be cut; cooled basalt breaks away unpaid, so it is
    // cleared here and never reported as mined (docs/dig-portal-gravity-lava.md §4).
    const flow = flowOf(chunk);
    if (flow.hot.has(index) || flow.wet.has(index)) return;
    // An ore block set from water and lava breaks away and pays (docs/dig-exchanger.md §6).
    if (flow.ore.has(index)) {
      flow.ore.delete(index);
      keepFlow(chunk);
      version++;
      return mined ? true : undefined;
    }
    if (flow.cold.has(index)) {
      if (mined) { flow.cold.delete(index); keepFlow(chunk); version++; }
      return;
    }
    // Only a fitted exchanger takes the molten core (docs/dig-exchanger.md §4).
    if (!naturalSolid(chunk,x,y,z) || chunk.air.has(index) || (lavaCore(chunk, x, y, z) && !swallowLava)) return;
    chunk.air.add(index);
    version++;
    // Face counts are still kept for saves, but clearing a face no longer opens anything.
    const coords = [x, y, z];
    for (let axis = 0; axis < 3; axis++) {
      const local = (coords[axis] + 15) & 31;
      if (local !== 0 && local !== side - 1) continue;
      chunk.remaining[axis * 2 + Number(local !== 0)]--;
    }
    return true;
  }
  function fragments() {
    return chunks.get('0,0,0')?.debris?.parts ?? [];
  }
  function debrisStep(dt, pos, speed, anchored, onContact) {
    if (tutorial || !hasMouth) return [0,0,0];
    const chunk = chunks.get('0,0,0');
    const state = chunk.debris ??= {tick:0,time:0,parts:[]};
    state.parts = state.parts.filter(part => part.point.every((v,i) => Math.abs(chunkOf(Math.floor(v))-center[i]) <= 1));
    // Minerals swept through the portal behind the machine keep pouring out of
    // the exit for a few seconds after arrival.
    const pour = state.pour;
    if (pour?.left > 0) {
      pour.wait -= dt;
      while (pour.left > 0 && pour.wait <= 0) {
        const n = pour.left--, key = 'pour:' + n + ':';
        pour.wait += pourInterval;
        const spread = i => (roll(seed, key + i) - 0.5) * 0.9;
        const {n: dir, u, v} = portalFrame(initial), a = spread(0), b = spread(1), out = pour.speed * (0.8 + 0.4 * roll(seed, key + 'v'));
        const point = initial.point.map((c, i) => c - dir[i] * 0.1 + u[i] * a + v[i] * b);
        const speed = [0, 1, 2].map(i => -dir[i] * out + (u[i] * a + v[i] * b) * 1.2);
        state.parts.push({point, speed, mass: 1 + 3 * roll(seed, key + 'm')});
      }
    }
    const active = portals();
    return simulate(state,dt,pos,speed,anchored,solid,(x,y,z) => dig(x,y,z,false),p => gravity(p,active),onContact);
  }
  // A flat world (the 2D build, docs/dig-2d-view.md §8): the map is the one
  // plane of cells at `at` along `axis`, the same at every depth along it,
  // so the hull, the drill and the HUD all meet a 2D grid. Cuts land on that
  // plane, so the save stays the shared world's. Portals and loose items are
  // seen on the plane; inside (lava flow, debris gravity) their true points
  // stay in use. Null in the 3D build.
  function onPlane(x, y, z) {
    if (flat.axis === 0) x = flat.cell;
    else if (flat.axis === 1) y = flat.cell;
    else z = flat.cell;
    return [x, y, z];
  }
  // Digs a list of cells and returns those that were solid, as the cells the
  // world holds: on a flat world each is moved onto the plane first, and two
  // that land on the same plane cell are cut once. The save is told these
  // cells, so its record matches the world's (2026-12-14: an off-plane cell
  // dug on the plane failed every save).
  function cut(cells) {
    const out = [], seen = new Set();
    for (const c of cells) {
      const cell = flat ? onPlane(...c) : [...c];
      const key = cell.join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (dig(...cell)) out.push(cell);
    }
    return out;
  }
  const flatViews = new WeakMap();
  function flatView(p) {
    let view = flatViews.get(p);
    if (!view) {
      view = new Proxy(p, {get(t, k) {
        if (k !== 'point' || !flat) return t[k];
        const q = t.point.slice();
        q[flat.axis] = flat.at;
        return q;
      }});
      flatViews.set(p, view);
    }
    return view;
  }
  const gap = (p, q) => Math.hypot(...p.map((v, i) => (flat && i === flat.axis ? 0 : v - q[i])));
  function setFlat(axis, at) {
    const next = axis === null ? null : {axis, at, cell: Math.floor(at)};
    if (JSON.stringify(next) !== JSON.stringify(flat)) { flat = next; version++; }
  }
  // A cell as the map holds it: moved onto a flat world's plane, else itself.
  const plane = c => flat ? onPlane(...c) : [...c];
  function shownPortals() { return flat ? portals().map(flatView) : portals(); }
  function portals() {
    const result = hasMouth ? [initial] : [];
    for (const chunk of chunks.values())
      for (const face of chunk.faces)
        if (elapsed >= face.ready) result.push(face);
    return result;
  }

  // Microgravity (docs/dig-4d-chunk-microgravity-sensor-detail-20261125.md):
  // some chunks hold a weak field of their own, fixed by the world seed, the
  // chunk and its generation, apart from portal gravity. The origin, where the
  // machine starts and arrives, has none. Chance and strengths are trial values.
  const fields = new Map();
  // Gravity is asked for every mote and part each tick, mostly in one chunk:
  // remember the last chunk asked so the common case builds no key.
  let last = null;
  function field(cx, cy, cz) {
    if (!cx && !cy && !cz) return null;
    if (last && last.x === cx && last.y === cy && last.z === cz && last.epoch === (generations.get(last.key) ?? 0)) return last.f;
    const key = [cx, cy, cz].join(','), epoch = generations.get(key) ?? 0, id = key + ':' + epoch + ':microgravity:';
    if (fields.has(id)) {
      last = {x: cx, y: cy, z: cz, key, epoch, f: fields.get(id)};
      return last.f;
    }
    let f = null;
    // Some planets hold far more fields (docs/dig-exoplanets.md §4).
    if (roll(seed, id + 'exists') < (layerEnv(layer).micro ?? microgravityChance)) {
      const z = 2 * roll(seed, id + 'z') - 1, a = 2 * Math.PI * roll(seed, id + 'a'), r = Math.sqrt(1 - z * z);
      f = {dir: [r * Math.cos(a), z, r * Math.sin(a)], strength: 0.15 + 0.45 * roll(seed, id + 'strength'),
        varied: roll(seed, id + 'varied') < 0.4};
    }
    fields.set(id, f);
    last = {x: cx, y: cy, z: cz, key, epoch, f};
    return f;
  }
  // The field at a point: a varied field bends its direction smoothly with position.
  // A portal forming in this chunk during its last minute: direction toward
  // where it will open, and a pull that grows to a fifth of its strength.
  function forming(p) {
    const key = p.map(v => chunkOf(Math.floor(v))).join(',');
    let chunk = chunks.get(key);
    // A scaled chunk's portal is kept on the chunk that rolled it.
    if (chunk?.lead) chunk = chunks.get(chunk.lead.join(',')) ?? chunk;
    // A portal onto a loose cluster has no pull, forming or open.
    const face = chunk?.faces.find(f => f.strength > 0 && elapsed < f.ready && elapsed >= f.ready - formingSeconds);
    if (!face) return null;
    const gap = face.point.map((v, i) => v - p[i]);
    const distance = Math.hypot(...gap) || 1;
    const progress = 1 - (face.ready - elapsed) / formingSeconds;
    return {dir: gap.map(v => v / distance), strength: face.strength * 0.2 * progress, seconds: face.ready - elapsed, forming: true};
  }
  function microgravity(p) {
    const f = field(...p.map(v => chunkOf(Math.floor(v))));
    if (!f) return forming(p);
    let dir = f.dir;
    if (f.varied) {
      dir = dir.map((v, i) => v + 0.5 * Math.sin(p[(i + 1) % 3] / 5));
      const n = Math.hypot(...dir);
      dir = dir.map(v => v / n);
    }
    return {dir, strength: f.strength, varied: f.varied};
  }
  // A planet pulls everything down (docs/dig-exoplanets.md §4).
  const planetPull = layerEnv(layer).gravity ?? 0;
  function gravity(p, active = portals()) {
    const pull = [0, -planetPull, 0];
    const micro = microgravity(p), shaping = micro && !micro.forming ? forming(p) : null;
    for (const f of [micro, shaping]) if (f) for (let i = 0; i < 3; i++) pull[i] += f.dir[i] * f.strength;
    for (const portal of active) {
      if (!portalHolds(portal, p.map(v => chunkOf(Math.floor(v))))) continue;
      const gap = portal.point.map((v, i) => v - p[i]);
      const distance = Math.hypot(...gap);
      const strength = (portal.exit ? -portal.strength : portal.strength) / ((1 + distance * distance / 16) * Math.max(0.1, distance));
      for (let i = 0; i < 3; i++) pull[i] += gap[i] * strength;
    }
    return pull;
  }
  function solid(x,y,z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const c = chunkAt(x,y,z,true), index = localIndex(x,y,z);
    if (naturalSolid(c,x,y,z) && !c.air.has(index)) return true;
    if (!c.lava && !c.basalt && !c.water && !c.ore) return false;
    const flow = flowOf(c);
    return flow.hot.has(index) || flow.cold.has(index) || flow.wet.has(index) || flow.ore.has(index);
  }
  // Lava that has run out of a lava chunk (docs §4): `lava` holds [cell, time
  // it cools], `basalt` the cells it left behind once cooled. Kept as arrays
  // on the chunk for saves, read through a cache.
  const flows = new WeakMap();
  function flowOf(c) {
    let f = flows.get(c);
    if (!f) flows.set(c, f = {hot: new Map(c.lava ?? []), cold: new Set(c.basalt ?? []),
      wet: new Map(c.water ?? []), ore: new Set(c.ore ?? [])});
    return f;
  }
  function keepFlow(c) {
    const f = flowOf(c);
    if (f.hot.size) c.lava = Array.from(f.hot); else delete c.lava;
    if (f.cold.size) c.basalt = Array.from(f.cold); else delete c.basalt;
    // Water the exchanger let out, and the ore it set with lava (docs/dig-exchanger.md §5-6).
    if (f.wet.size) c.water = Array.from(f.wet); else delete c.water;
    if (f.ore.size) c.ore = Array.from(f.ore); else delete c.ore;
  }
  const cellAt = (c, index) => [c.x * side - 15 + (index >> 10), c.y * side - 15 + ((index >> 5) & 31), c.z * side - 15 + (index & 31)];
  const flowStep = 0.25, flowCap = 24, flowMax = 2048, coolSeconds = 60, pourDelay = 20, drySeconds = 60, oreMax = 512;
  let flowTime = 0, flowTick = 0;
  // One step: every molten cell with open space on its downhill side runs one
  // cell that way. Downhill is the nearest axis to the local gravity; with no
  // gravity nothing runs, and weak gravity (under 0.15) runs only sometimes.
  function flowLava() {
    flowTick++;
    let changed = false;
    const sources = [], wets = [];
    for (const c of chunks.values()) {
      if (!c.lava && !c.basalt && !c.water && !c.ore && c.kind !== 'lava') continue;
      const f = flowOf(c);
      for (const [index, at] of f.hot) {
        if (elapsed >= at) {
          f.hot.delete(index);
          if (f.cold.size < flowMax) f.cold.add(index);
          changed = true;
        } else sources.push(cellAt(c, index));
      }
      // Water dries away; where it touches run-out lava, the lava sets into ore
      // and the water goes up as steam.
      for (const [index, at] of f.wet) {
        if (elapsed >= at) { f.wet.delete(index); changed = true; continue; }
        const cell = cellAt(c, index);
        if (quench(cell)) { f.wet.delete(index); changed = true; } else wets.push(cell);
      }
      if (changed) keepFlow(c);
      // Molten core cells beside a cut in the shell.
      if (c.kind === 'lava')
        for (const index of c.air) {
          const cell = cellAt(c, index);
          for (let a = 0; a < 3; a++)
            for (const d of [-1, 1]) {
              const n = cell.slice();
              n[a] += d;
              if (molten(c, ...n)) sources.push(n);
            }
        }
    }
    const active = portals();
    // An exit whose far side is lava pushes it out of its mouth, a cell a second,
    // from `pourDelay` seconds on.
    for (const p of active)
      if (p.exit && p.beyond === 'lava' && elapsed >= pourDelay && flowTick % 4 === 0) {
        const mouth = p.point.map(Math.floor);
        if (!solid(...mouth)) changed = fill(mouth, new Map()) || changed;
        else sources.push(mouth);
      }
    rain(active);
    const added = new Map();
    for (const cell of sources) {
      const g = gravity(cell.map(v => v + 0.5), active);
      const size = Math.hypot(...g);
      if (!(size > 1e-6)) continue;
      if (size < 0.15 && roll(seed, 'flow:' + flowTick + ':' + cell.join()) >= size / 0.15) continue;
      const axis = g.map(Math.abs).indexOf(Math.max(...g.map(Math.abs)));
      const next = cell.slice();
      next[axis] += Math.sign(g[axis]);
      if (!solid(...next)) changed = fill(next, added) || changed;
    }
    // Water runs by the same rule; it never cools, only dries.
    for (const cell of wets) {
      const g = gravity(cell.map(v => v + 0.5), active);
      const size = Math.hypot(...g);
      if (!(size > 1e-6)) continue;
      if (size < 0.15 && roll(seed, 'wet:' + flowTick + ':' + cell.join()) >= size / 0.15) continue;
      const axis = g.map(Math.abs).indexOf(Math.max(...g.map(Math.abs)));
      const next = cell.slice();
      next[axis] += Math.sign(g[axis]);
      if (solid(...next)) continue;
      const c = chunkAt(...cell, true), f = flowOf(c), left = f.wet.get(localIndex(...cell));
      if (fill(next, added, true, left)) {
        f.wet.delete(localIndex(...cell));
        keepFlow(c);
        changed = true;
      }
    }
    if (changed) version++;
  }
  // On the accident day the arrival exit throws out goods (docs/dig-time-travel.md §3);
  // the arrival chunk counts them.
  function rain(active) {
    if (era !== 'accident' || tutorial) return;
    const origin = chunks.get('0,0,0'), p = active.find(q => q === initial);
    const n = origin?.rained ?? 0;
    if (!origin || !p || n >= rainMax || elapsed < rainStart + n * rainEvery) return;
    origin.rained = n + 1;
    const piece = rainPiece(seed, n), r = k => roll(seed, 'rain:' + n + ':' + k);
    const out = portalFrame(p).n;
    const point = p.point.map((v, i) => v + out[i] * 0.6);
    const speed = out.map((v, i) => v * 4 + (r('s' + i) - 0.5) * 1.5);
    origin.ejected ??= [];
    origin.ejected.push({id: piece.id, point, speed, cooldown: 0.3, piece, ...(rainHeavy(piece) ? {heavy: 3} : {})});
    version++;
  }
  // Pieces of the item rain still to come; 0 outside the accident day.
  function rainLeft() {
    return era === 'accident' && !tutorial ? rainMax - (chunks.get('0,0,0')?.rained ?? 0) : 0;
  }
  // A water cell beside run-out lava: the lava cell becomes ore. True when it did.
  function quench(cell) {
    for (let a = 0; a < 3; a++)
      for (const d of [-1, 1]) {
        const n = cell.slice();
        n[a] += d;
        const c = chunkAt(...n, false);
        if (!c?.lava) continue;
        const f = flowOf(c), index = localIndex(...n);
        if (!f.hot.has(index) || f.ore.size >= oreMax) continue;
        f.hot.delete(index);
        f.ore.add(index);
        keepFlow(c);
        steam.push({point: n.map(v => v + 0.5), at: elapsed});
        return true;
      }
    return false;
  }
  const steam = [];
  // Lava runs and stays put once it lands; water moves on, keeping its drying time.
  function fill(cell, added, wet = false, until) {
    const c = chunkAt(...cell, true), f = flowOf(c);
    if ((added.get(c) ?? 0) >= flowCap || (wet ? f.wet : f.hot).size >= flowMax) return false;
    added.set(c, (added.get(c) ?? 0) + 1);
    f.cold.delete(localIndex(...cell));
    if (wet) f.wet.set(localIndex(...cell), until ?? elapsed + drySeconds);
    else f.hot.set(localIndex(...cell), elapsed + coolSeconds);
    keepFlow(c);
    return true;
  }
  // The exchanger lets water or lava out into an open cell (docs/dig-exchanger.md §5).
  function emit(kind, cell) {
    if (solid(...cell)) return false;
    if (!fill(cell, new Map(), kind === 'water')) return false;
    version++;
    return true;
  }
  // Steam puffs from the last few seconds, for the view.
  function steamNear() {
    while (steam.length && (elapsed - steam[0].at > 2 || steam.length > 64)) steam.shift();
    return steam;
  }
  // What the screen shows around the machine (setView): half the cells it
  // spans along each world axis (0 for none).
  let view = [0, 0, 0], keptCap = keptMax, streamed = '', shownAt = '';
  function setView(extent) {
    view = Array.isArray(extent) && extent.length === 3 ? extent.map(e => Number.isFinite(e) ? Math.max(0, e) : 0) : [0, 0, 0];
  }
  // The chunks the screen can show around `pos`, plus viewEdge cells: per
  // axis the lowest and highest chunk index. Without a view, the machine's chunk.
  const shownBox = pos => pos.map((p, i) => {
    const m = view[i] > 0 ? view[i] + viewEdge : 0;
    return [chunkOf(Math.floor(p - m)), chunkOf(Math.floor(p + m))];
  });
  // Makes every chunk the screen can show, so none is made in view.
  function show(pos) {
    const box = shownBox(pos), key = box.join();
    if (key === shownAt) return box;
    shownAt = key;
    for (let x = box[0][0]; x <= box[0][1]; x++)
      for (let y = box[1][0]; y <= box[1][1]; y++)
        for (let z = box[2][0]; z <= box[2][1]; z++) chunkAt(x * side, y * side, z * side, true);
    return box;
  }
  // Moves the loaded window with the machine: the chunks the screen can show
  // (show) and one chunk more each way, at least the 3x3x3 around the
  // machine. Chunks left outside it are reset, so a reset happens past the
  // screen's edge. Returns the reset chunks' keys ('x,y,z').
  function stream(pos) {
    const next = pos.map(chunkOf);
    const reset = [];
    const box = shownBox(pos), key = box.join();
    if (key === streamed && next.every((n, i) => n === center[i])) return reset;
    streamed = key;
    if (!next.every((n, i) => n === center[i])) {
      center = next;
      if (isVoid(layer)) deepest = Math.max(deepest, voidDepth(seed, center));
    }
    enter(chunkAt(...pos.map(Math.floor), true));
    show(pos);
    for (const [key, chunk] of chunks) {
      // A chunk stays while it can be on screen or is a neighbour of one,
      // by its size: a scaled chunk (`grain` a side) is kept and dropped
      // whole, so it stays as far out as it is large.
      const g = chunk.grain ?? 1, low = chunk.macro ?? [chunk.x, chunk.y, chunk.z];
      if (box.every(([lo, hi], i) => hi >= low[i] - g && lo < low[i] + 2 * g)) continue;
      chunks.delete(key);
      if (chunk.grain > 1) scaled.delete(chunk.grain + ':' + chunk.macro.join(','));
      version++;
      if (chunk === cached) cached = undefined;
      if (keep) kept.set(key, chunk);
      else drop(key, chunk, reset);
    }
    while (kept.size > keptCap) {
      const [key, chunk] = kept.entries().next().value;
      kept.delete(key);
      drop(key, chunk, reset);
    }
    return reset;
  }
  // Resets a chunk no longer loaded: its coordinate rolls new terrain next time.
  function drop(key, chunk, reset) {
    reset.push(key);
    version++;
    generations.set(key, (chunk.epoch ?? 0) + 1);
    if (chunk.x === 0 && chunk.y === 0 && chunk.z === 0) hasMouth = false;
  }
  // Whether chunks left behind are kept (true) or reset (false, the
  // default), and how many at most. Turning it off resets every kept chunk,
  // a lower cap the oldest; returns their keys.
  function setKeep(on, cap = keptMax) {
    keep = !!on;
    keptCap = keep ? Math.max(0, Math.min(keptMax, Math.floor(cap) || 0)) : 0;
    const reset = [];
    while (kept.size > keptCap) {
      const [key, chunk] = kept.entries().next().value;
      kept.delete(key);
      drop(key, chunk, reset);
    }
    return reset;
  }
  function pack(chunk) {
    const {air, ...state} = chunk;
    if (air.size < 1024) return {...state, air: Array.from(air)};
    const bytes = new Uint8Array(side ** 3 / 8);
    for (const index of air) bytes[index >> 3] |= 1 << (index & 7);
    return {...state, air: btoa(String.fromCharCode(...bytes))};
  }
  function unpack(state) {
    const air = new Set();
    if (Array.isArray(state.air)) {
      for (const index of state.air) air.add(index);
    } else {
      const bytes = atob(state.air);
      if (bytes.length !== side ** 3 / 8) throw Error('굴착 기록을 읽을 수 없습니다.');
      for (let i = 0; i < bytes.length; i++)
        for (let bit = 0; bit < 8; bit++)
          if (bytes.charCodeAt(i) & (1 << bit)) air.add(i * 8 + bit);
    }
    return {...state, air};
  }
  function snapshot() {
    return {seed, layer, era, ...(stage ? {stage} : {}), generations: Array.from(generations), elapsed, center, hasMouth, cargoTime, ...(isVoid(layer) ? {deepest} : {}),
      chunks: Array.from(chunks.values(), pack), ...(kept.size ? {kept: Array.from(kept.values(), pack)} : {})};
  }
  if (saved) {
    elapsed = saved.elapsed;
    center = saved.center;
    hasMouth = saved.hasMouth;
    deepest = saved.deepest ?? 0;
    for (const state of saved.kept ?? []) kept.set([state.x, state.y, state.z].join(','), unpack(state));
    for (const state of saved.chunks) {
      chunks.set([state.x, state.y, state.z].join(','), unpack(state));
      if (state.grain > 1) scaled.set(state.grain + ':' + state.macro.join(','), chunks.get([state.x, state.y, state.z].join(',')));
    }
  } else {
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) dig(x, y, z);
    const origin = chunkAt(0,0,0,true);
    if (tutorial && origin.kind !== 'rock') origin.starterRocks = true;
    // A stronger portal sweeps more minerals through after the machine, faster.
    if (!tutorial) {
      const force = Math.min(1, arrivalStrength / 4.8);
      origin.debris = {tick: 0, time: 0, parts: [], pour: {left: Math.round(3 + 7 * force), wait: 0.3, speed: 2.2 + 1.6 * force}};
    }
    enter(origin);
  }

  function warehouseItems() {
    const entries = [];
    for (const chunk of chunks.values())
      for (const item of chunk.items ?? []) entries.push({chunk,item});
    return entries;
  }
  // Floating goods within `reach` of the centre are taken. The reach must lie
  // outside the hull, or the hull pushes goods away before they get close.
  function takeNearby(pos, velocity = [0,0,0], reach = 1.3) {
    for (const {chunk,item} of warehouseItems()) {
      // A store's goods are light and drawn in: no impact cooldown, any speed.
      if (gap(item.point, pos) > reach || (item.cooldown > 0 && !item.stored)) continue;
      if (!item.stored && Math.hypot(...velocity.map((v,i) => v-(item.speed?.[i] ?? 0))) > 2.5) continue;
      chunk.items.splice(chunk.items.indexOf(item),1);
      // A store's item is saved as its own piece, not as legacy cargo.
      if (item.stored) return {stored: true, chunk: [chunk.x, chunk.y, chunk.z], epoch: chunk.epoch ?? 0, id: item.id};
      return identify(item,chunk);
    }
    return null;
  }

  // Pieces flung out of a full train. They belong to their chunk, drift and
  // bounce like warehouse goods, and vanish when that chunk collapses.
  function ejected() {
    const entries = [];
    for (const chunk of chunks.values())
      for (const item of chunk.ejected ?? []) entries.push({chunk, item});
    return entries;
  }
  // Adds pieces the save flung out that this world does not hold yet.
  function syncEjected(savedChunks = []) {
    for (const state of savedChunks) {
      const chunk = chunks.get([state.x, state.y, state.z].join(','));
      if (!chunk || (chunk.epoch ?? 0) !== (state.epoch ?? 0)) continue;
      chunk.ejected ??= [];
      for (const item of state.ejected ?? [])
        if (!chunk.ejected.some(e => e.id === item.id)) chunk.ejected.push(structuredClone(item));
    }
  }
  // With a collector range the collector draws in any settled drop within it;
  // without one, only a piece passed slowly at close range is taken.
  function takeEjected(pos, velocity = [0, 0, 0], range = null) {
    for (const {chunk, item} of ejected()) {
      if (gap(item.point, pos) > (range ?? 1.3) || item.cooldown > 0) continue;
      if (range === null && Math.hypot(...velocity.map((v, i) => v - item.speed[i])) > 3) continue;
      chunk.ejected.splice(chunk.ejected.indexOf(item), 1);
      return item;
    }
    return null;
  }
  // The machine's radius grows with the body upgrade; contacts reach with it
  // (declared near the top: new chunks record it).
  const reach = () => 1.3 * body / radius;
  function setBody(r) { body = r; }
  // The stage this world's cells are (upgrades.js stageOf), kept with it.
  let stage = saved?.stage ?? 0;
  function setStage(n) { stage = n; }
  // A portal's working radius grows with the machine (docs/dig-genre-mechanics.md §6).
  const portalRadius = p => p.radius * Math.max(1, body / radius);
  let cargoTime = saved?.cargoTime ?? 0;
  function hullContacts(dt,pos,speed,anchored) {
    let damage = 0, impactPoint = null, largest = 0;
    const swallowed = [];
    const blocked = point => blockers(point).length > 0;
    function contact(body,relativeTo,field,time) {
      const loss = contactDamage(body,pos,relativeTo,field,time,blocked,reach());
      damage += loss;
      if (loss > largest) { largest = loss; impactPoint = body.point.slice(); }
      return loss;
    }
    const push = debrisStep(dt,pos,speed,anchored,contact);
    cargoTime += dt;
    const active = portals();
    while (cargoTime + 1e-9 >= 0.05) {
      cargoTime = Math.max(0,cargoTime-0.05);
      for (const {item,chunk} of warehouseItems()) {
        item.speed ??= [0,0,0];
        const mass = 1 + ((chunk.seed + item.id*17) % 5);
        const field = gravity(item.point,active);
        // A store's goods drift to their grid place and stop there over about
        // 30 s; within `storeDraw` of the machine they are drawn to it instead,
        // so driving through a store collects it.
        const near = item.stored && Math.hypot(...item.point.map((v,i) => v-pos[i])) < storeDraw;
        const place = item.stored ? (near ? pos : gridPoint([chunk.x, chunk.y, chunk.z], item.id, chunk.store?.count ?? 1)) : null;
        for (let i=0; i<3; i++) {
          if (near) item.speed[i] = (item.speed[i] + 0.06*(place[i]-item.point[i]))*0.9;
          else if (place) item.speed[i] = (item.speed[i] + 0.004*(place[i]-item.point[i]))*0.97;
          else item.speed[i] = (item.speed[i] + 0.05*field[i])*0.999;
          const point = item.point.slice();
          point[i] += 0.05*item.speed[i];
          if (solid(...point.map(Math.floor))) item.speed[i] *= -0.25;
          else item.point = point;
        }
        item.cooldown = Math.max(0,(item.cooldown ?? 0)-0.05);
        const body = {point:item.point,speed:item.speed,mass};
        const relativeTo = speed.map((v,i) => v+push[i]);
        if (contact(body,relativeTo,field,0.05) > 0) item.cooldown = 0.5;
        const hit = hitHull(body,pos,relativeTo,anchored,reach());
        item.speed = body.speed;
        for (let i=0; i<3; i++) push[i] += hit[i];
      }
      // Flung pieces are light: they fall, bounce and settle without striking the hull.
      // A piece is small enough for any portal: crossing an entrance's opening takes it away.
      for (const {chunk,item} of ejected()) {
        const field = gravity(item.point,active);
        const start = item.point.slice();
        for (let i=0; i<3; i++) {
          item.speed[i] = (item.speed[i] + 0.05*field[i])*0.96;
          const point = item.point.slice();
          point[i] += 0.05*item.speed[i];
          if (solid(...point.map(Math.floor))) item.speed[i] *= -0.3;
          else item.point = point;
        }
        item.cooldown = Math.max(0,(item.cooldown ?? 0)-0.05);
        // A heavy piece of the item rain strikes the hull once, like debris.
        if (item.heavy && contact({point: item.point, speed: item.speed, mass: item.heavy}, speed, field, 0.05) > 0) delete item.heavy;
        if (active.some(portal => throughOpening(portal, start, item.point, 0))) {
          chunk.ejected.splice(chunk.ejected.indexOf(item), 1);
          swallowed.push(item);
        }
      }
    }
    return {push,damage,impactPoint,swallowed};
  }
  // On a flat world only the plane's cells are walked: every depth across
  // it is the same map cell, and walking them all handed the drill the one
  // cell several times, at depths whose large-block sizes differ, so one
  // stroke outlined and cut overlapping blocks (2026-12-14).
  function blockers(p, radius = body) {
    const found = [];
    const span = i => flat?.axis === i ? [flat.cell, flat.cell] : [Math.floor(p[i] - radius), p[i] + radius];
    const [[x0, x1], [y0, y1], [z0, z1]] = [0, 1, 2].map(span);
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) {
          if (!solid(x, y, z)) continue;
          const dist = [x, y, z].reduce(
            (sum, v, i) => sum + (flat?.axis === i ? 0 : Math.max(v - p[i], 0, p[i] - v - 1) ** 2),
            0,
          );
          if (dist < radius * radius) found.push([x, y, z]);
        }
    return found;
  }

  // DDA traversal is shared by view rays, laser hits and chain attachments.
  function trace(p, dx, dy, dz, limit = 32, intersect) {
    let x = Math.floor(p[0]),
      y = Math.floor(p[1]),
      z = Math.floor(p[2]);
    const ax = Math.abs(1 / dx),
      ay = Math.abs(1 / dy),
      az = Math.abs(1 / dz);
    let tx = dx === 0 ? Infinity : ((dx > 0 ? x + 1 : x) - p[0]) / dx;
    let ty = dy === 0 ? Infinity : ((dy > 0 ? y + 1 : y) - p[1]) / dy;
    let tz = dz === 0 ? Infinity : ((dz > 0 ? z + 1 : z) - p[2]) / dz;
    let t = 0,
      axis = 2;
    while (t < limit) {
      if (solid(x, y, z)) {
        if (!intersect) return { x, y, z, t, axis };
        const hit = intersect(p, dx, dy, dz, x, y, z, t, Math.min(tx, ty, tz, limit), axis);
        if (hit) return hit;
      }
      if (tx <= ty && tx <= tz) {
        t = tx;
        tx += ax;
        x += Math.sign(dx);
        axis = 0;
      } else if (ty <= tz) {
        t = ty;
        ty += ay;
        y += Math.sign(dy);
        axis = 1;
      } else {
        t = tz;
        tz += az;
        z += Math.sign(dz);
        axis = 2;
      }
    }
    return null;
  }
  // Minerals a block will yield, for drawing. Pure: it never changes state.
  const yields = new Map();
  // Portal trips so far: pure veins grow more common with them (next/pure.js).
  let trips = 0;
  // A core cell the exchanger swallowed is a hole until run-out lava fills it.
  function molten(c, x, y, z) {
    // The cell's own chunk: in a scaled lava chunk the core runs on past its 16 m chunks.
    const home = chunkAt(x, y, z, false) ?? c;
    return lavaCore(home, x, y, z) && !home.air.has(localIndex(x, y, z));
  }
  let swallowLava = false;
  function setSwallow(on) { swallowLava = !!on; }
  function setTrips(n) {
    if (n === trips) return;
    trips = n;
    yields.clear();
  }
  // The pure vein of the chunk holding a point, or null.
  // The block scale of the chunk holding a cell (null while it is not loaded).
  function scaleAt(cell) {
    return chunkAt(...cell, false)?.scale ?? null;
  }
  // The grain frame of a scaled chunk holding a cell (next/blocks.js
  // blockFrame): its grain and lowest cell; null for an ordinary chunk or one
  // not loaded.
  function grainAt(cell) {
    const c = chunkAt(...(flat ? onPlane(...cell) : cell), false);
    return c?.grain > 1 ? {grain: c.grain, origin: c.macro.map(n => n * side - 15)} : null;
  }
  // The base block holding a cell: its grain and lowest corner (on a flat
  // world, moved onto the plane), or null for a one-cell block.
  function baseBlock(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const c = chunkAt(x, y, z, false);
    if (!(c?.grain > 1)) return null;
    const g = c.grain, anchor = [x, y, z].map((v, i) => { const o = c.macro[i] * side - 15; return o + Math.floor((v - o) / g) * g; });
    if (flat) anchor[flat.axis] = flat.cell;
    return {grain: g, anchor};
  }
  // The cell that speaks for a cell's base block: its anchor in a scaled
  // chunk, so a base block shows one mineral and is seen at once.
  const speaker = (x, y, z) => baseBlock(x, y, z)?.anchor ?? [x, y, z];
  function pureAt(p) {
    const chunk = chunkAt(...p.map(Math.floor), false);
    return chunk ? pureVein(seed, [chunk.x, chunk.y, chunk.z], chunk.epoch ?? 0, trips, layer, era, law.pure) : null;
  }
  // The single-substance store of the chunk holding a point, or null.
  function storeAt(p) {
    const c = chunkAt(...p.map(Math.floor), false);
    // A scaled chunk's store is kept on the chunk that rolled it.
    return (c?.lead ? chunks.get(c.lead.join(',')) : c)?.store ?? null;
  }
  // A molten cell of a lava chunk.
  function lavaAt(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const c = chunkAt(x, y, z, false);
    return !!c && (molten(c, x, y, z) || (!!c.lava && flowOf(c).hot.has(localIndex(x, y, z))));
  }
  // How hot a molten cell still is: 1 for the core, falling to 0 as run-out
  // lava cools; null where there is none. Cooled basalt reads 'basalt'.
  function lavaHeat(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const c = chunkAt(x, y, z, false);
    if (!c) return null;
    if (molten(c, x, y, z)) return 1;
    if (!c.lava && !c.basalt && !c.water) return null;
    const f = flowOf(c), index = localIndex(x, y, z);
    if (f.wet.has(index)) return 'water';
    if (f.hot.has(index)) return Math.max(0, Math.min(1, (f.hot.get(index) - elapsed) / coolSeconds));
    return f.cold.has(index) ? 'basalt' : null;
  }
  // Whether molten rock lies within `r` of a point: it burns on contact.
  function lavaTouch(p, r) {
    for (let x = Math.floor(p[0] - r); x <= Math.floor(p[0] + r); x++)
      for (let y = Math.floor(p[1] - r); y <= Math.floor(p[1] + r); y++)
        for (let z = Math.floor(p[2] - r); z <= Math.floor(p[2] + r); z++)
          if (lavaAt(x, y, z) && Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2]) <= r + 0.5) return true;
    return false;
  }
  // The distance to the nearest loaded lava chunk, for the heat sensor.
  function lavaDistance(p) {
    let best = Infinity;
    for (const c of chunks.values()) {
      if (c.kind !== 'lava') continue;
      const gap = [c.x, c.y, c.z].map((n, i) => Math.max(0, n * side - 15 - p[i], p[i] - (n * side + 17)));
      best = Math.min(best, Math.hypot(...gap));
    }
    return best;
  }
  function mineralAt(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    [x, y, z] = speaker(x, y, z);
    const chunk = chunkAt(x, y, z, false);
    if (!chunk) return null;
    // Ore blocks are not cached: they come and go.
    if (chunk.ore && flowOf(chunk).ore.has(localIndex(x, y, z))) return {...oreYield(seed, layer, [chunk.x, chunk.y, chunk.z], localIndex(x, y, z)), ore: true};
    const fixed = chunk.seen && seenYield(chunk, localIndex(x, y, z));
    if (fixed) return chunk.kind === 'lava' ? shellYield(fixed, 1) : fixed;
    const key = ((x + 1e5) * 2e5 + (y + 1e5)) * 2e5 + (z + 1e5);
    let entry = yields.get(key);
    if (!entry || entry.epoch !== (chunk.epoch ?? 0)) {
      if (yields.size > 32768) yields.clear();
      const from = yieldKey(chunk, localIndex(x, y, z));
      const value = lavaCore(chunk, x, y, z) ? null : yieldAt(seed, from.at, from.epoch, from.index, trips, layer, era, law);
      entry = {epoch: chunk.epoch ?? 0, value: chunk.kind === 'lava' && value ? shellYield(value, 1) : value};
      yields.set(key, entry);
    }
    return entry.value;
  }
  // Rolls a block's kind at random, from the same table as the seed's, and
  // keeps it. The 2D map called this on sight from 2026-12-14 until it
  // stopped hiding blocks (2026-12-17); kinds kept then still apply. A pure vein
  // stays the vein's mineral; ore and a lava core are left alone.
  function reveal(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    if (!Number.isSafeInteger(seed) || !solid(x, y, z)) return false;
    [x, y, z] = speaker(x, y, z);
    const chunk = chunkAt(x, y, z, false);
    if (!chunk || lavaCore(chunk, x, y, z)) return false;
    const index = localIndex(x, y, z);
    if (chunk.seen?.[index] || chunk.ore && flowOf(chunk).ore.has(index)) return false;
    const {at, epoch, index: from} = yieldKey(chunk, index);
    if (yieldAt(seed, at, epoch, from, trips, layer, era, law)?.pure) return false;
    const dice = Math.floor(Math.random() * 2 ** 52);
    const v = yieldAt(dice, at, epoch, from, trips, layer, era, {...law, pure: 0});
    if (!v) return false;
    chunk.seen ??= {};
    chunk.seen[index] = [v.base, v.baseVariant ?? null, v.companion ?? null, v.companionVariant ?? null];
    return true;
  }
  // The generation of the chunk holding a cell, or null when it is not made.
  function epochAt(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const chunk = chunkAt(x, y, z, false);
    return chunk ? chunk.epoch ?? 0 : null;
  }
  // Whether the 2D map has seen a cell before: a kind rolled there, or cut open.
  function seenAt(x, y, z) {
    if (flat) [x, y, z] = onPlane(x, y, z);
    const chunk = chunkAt(x, y, z, false);
    if (!chunk) return false;
    const index = localIndex(x, y, z);
    if (chunk.air.has(index)) return true;
    const [ax, ay, az] = speaker(x, y, z), home = chunkAt(ax, ay, az, false);
    return !!home?.seen?.[localIndex(ax, ay, az)];
  }
  return {
    mineralAt, reveal, seenAt, epochAt, setTrips, setSwallow, emit, steamNear, rainLeft, pureAt, storeAt, scaleAt, grainAt, baseBlock, setStage, get stage() { return stage; },
    seed,
    get elapsed() { return elapsed; },
    // Chunks inward now and at most so far, in the black hole only.
    get depth() { return isVoid(layer) ? {now: voidDepth(seed, center), deepest} : null; },
    setLaws(u) {
      const next = lawsOf(u);
      if (JSON.stringify(next) !== JSON.stringify(law)) { law = next; yields.clear(); }
    },
    // Life takes root in a warehouse chunk or on a planet's ground (docs/dig-creation.md §3-2).
    plantable(p) {
      const c = chunks.get(p.map(v => chunkOf(Math.floor(v))).join(','));
      return !!c && (c.kind === 'warehouse' || !!c.surface);
    },
    // Past the event horizon once, no portal lets the machine through.
    get seed() { return seed; },
    get sealed() { return isVoid(layer) && deepest >= horizon; },
    get hazard() { return chunks.get('0,0,0')?.hazard; },
    sense(pos,dt,shock) { return senseHazard(this.hazard,pos,dt,trace,shock); },
    advance(dt) {
      elapsed += dt;
      flowTime += dt;
      while (flowTime >= flowStep) { flowTime -= flowStep; flowLava(); }
    },
    setView, show, get keptCap() { return keptCap; },
    setKeep, get keep() { return keep; }, get keptCount() { return kept.size; },
    hullContacts, debrisStep, fragments, snapshot, portals: shownPortals, setFlat, plane, gravity, warehouseItems, takeNearby,
    ejected, syncEjected, takeEjected, setBody, portalRadius, microgravity, forming,
    hasChunk(x, y, z) { return chunks.has([x, y, z].join(',')); },
    get version() { return version; },
    tutorial,
    solid,
    dig, cut, lavaAt, lavaHeat, lavaTouch, lavaDistance, planetPull,
    stream,
    // The key of the chunk holding point `p` (cells), as `stream` reports it.
    chunkKey: p => p.map(v => chunkOf(Math.floor(v))).join(','),
    blockers,
    trace,
    get mouth() {
      return hasMouth ? initial.point : null;
    },
  };
}

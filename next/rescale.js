// Stages (docs/dig-genre-mechanics.md §5-2): when the body has doubled, the
// world around it is halved, so the body the game works with is back to its
// first size and every cost (cells, collisions, drawing, saves) stays where
// it started. The view is halved with it, so the player sees the same
// picture: only what is mined from a cell grows (8 times a stage).
//
// A saved world (world.snapshot) is rewritten here. A point p becomes
// (p − 15) / 2: then a scaled chunk of grain 2, aligned on even chunks,
// becomes exactly one ordinary chunk of the same kind and shape, and a
// grain-g chunk one of grain g/2. Other chunks (made before the body passed
// 1.5, or near the arrival) are kept as rock with their open cells halved:
// a new cell is open where any of its eight old cells was, so no tunnel
// closes. Their minerals are still read from the old cells (`prior`).
import { naturalSolid } from './chunk-terrain.js';

const side = 32;
const chunkOf = v => Math.floor((v + 15) / side);
const local = v => (v + 15) & 31;
export const indexOf = (x, y, z) => (local(x) * side + local(y)) * side + local(z);
const cellAt = (c, index) => [c.x * side - 15 + (index >> 10), c.y * side - 15 + ((index >> 5) & 31), c.z * side - 15 + (index & 31)];
// Points and cells one stage down (halved) and up (doubled).
export const downPoint = p => p.map(v => (v - 15) / 2);
export const downCell = c => c.map(v => Math.floor((v - 15) / 2));
export const upPoint = p => p.map(v => 2 * v + 15);
const offsets = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i >> 2, (i >> 1) & 1, i & 1]);

function readAir(state) {
  const air = new Set();
  if (Array.isArray(state.air)) for (const i of state.air) air.add(i);
  else {
    const bytes = atob(state.air);
    for (let i = 0; i < bytes.length; i++)
      for (let bit = 0; bit < 8; bit++) if (bytes.charCodeAt(i) & (1 << bit)) air.add(i * 8 + bit);
  }
  return air;
}
function writeAir(air) {
  if (air.size < 1024) return Array.from(air);
  const bytes = new Uint8Array(side ** 3 / 8);
  for (const index of air) bytes[index >> 3] |= 1 << (index & 7);
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}
const moveFace = (f, point, chunk, scale) => {
  const span = (f.span ?? 1) * scale;
  const out = {...f, point: point(f.point), chunk, radius: f.radius * scale};
  delete out.span;
  if (span > 1 && Number.isInteger(span)) out.span = span;
  return out;
};
const moveLoose = (e, point, scale) => ({...e, point: point(e.point), speed: e.speed.map(v => v * scale)});
// Run-out lava, basalt, water and ore, moved cell by cell.
function moveFlows(target, sources, map) {
  const hot = new Map(), cold = new Set(), wet = new Map(), ore = new Set();
  for (const c of sources) {
    for (const [i, t] of c.lava ?? []) for (const j of map(c, i)) hot.set(j, Math.max(hot.get(j) ?? -Infinity, t));
    for (const i of c.basalt ?? []) for (const j of map(c, i)) cold.add(j);
    for (const [i, t] of c.water ?? []) for (const j of map(c, i)) wet.set(j, Math.max(wet.get(j) ?? -Infinity, t));
    for (const i of c.ore ?? []) for (const j of map(c, i)) ore.add(j);
  }
  if (hot.size) target.lava = Array.from(hot).slice(0, 2048);
  if (cold.size) target.basalt = Array.from(cold).slice(0, 2048);
  if (wet.size) target.water = Array.from(wet).slice(0, 2048);
  if (ore.size) target.ore = Array.from(ore).slice(0, 512);
}

// One stage down: the world halved.
export function downscale(w) {
  const groups = new Map();
  for (const c of w.chunks) {
    const key = [c.x, c.y, c.z].map(v => Math.floor(v / 2)).join(',');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({...c, airSet: readAir(c)});
  }
  const chunks = [];
  for (const [key, members] of groups) chunks.push(shrink(key.split(',').map(Number), members));
  const {kept: _k, ...rest} = w;
  const out = {...rest, stage: (w.stage ?? 0) + 1, generations: [], center: w.center.map(v => Math.floor(v / 2)), hasMouth: false, chunks};
  return out;
}
function shrink(at, members) {
  const [x, y, z] = at;
  const first = members[0], g = first.grain ?? 1;
  const exact = members.length === 8 && g % 2 === 0 && members.every(m => m.grain === g && m.kind === first.kind &&
    m.base === first.base && m.seed === first.seed && m.macro.every((v, i) => v === first.macro[i]));
  const out = {x, y, z, kind: exact ? first.kind : 'rock', seed: exact ? first.seed : 0, epoch: 0,
    remaining: Array(6).fill(1024), faces: [], scale: Math.max(...members.map(m => m.scale ?? 1))};
  if (exact) {
    if (g > 2) Object.assign(out, {grain: g / 2, macro: first.macro.map(v => v / 2), lead: first.lead.map(v => Math.floor(v / 2))});
    if (first.base) out.base = first.base;
    const store = members.find(m => m.store)?.store;
    if (store) out.store = store;
    if (members.every(m => m.surface)) out.surface = true;
  }
  // Minerals stay those of the old cells (one stage back): the old chunk's
  // generation for each of the eight old chunks, −1 where none was made.
  out.prior = offsets.map(d => members.find(m => [m.x, m.y, m.z].every((v, i) => v === 2 * at[i] + d[i]))?.epoch ?? -1);
  if (members.some(m => m.prior)) delete out.prior;
  const air = new Set();
  const into = cell => indexOf(...downCell(cell));
  if (exact) {
    for (const m of members) for (const i of m.airSet) air.add(into(cellAt(m, i)));
  } else {
    // An old cell that is not solid opens the new cell holding it.
    for (const m of members) {
      const plain = (!m.kind || m.kind === 'rock' || m.kind === 'lava') && !m.surface;
      if (plain) { for (const i of m.airSet) air.add(into(cellAt(m, i))); continue; }
      for (let i = 0; i < side ** 3; i++) {
        const cell = cellAt(m, i);
        if (m.airSet.has(i) || !naturalSolid(m, ...cell)) air.add(into(cell));
      }
    }
  }
  out.air = writeAir(air);
  moveFlows(out, members, (c, i) => [into(cellAt(c, i))]);
  for (const m of members) {
    for (const f of m.faces ?? []) out.faces.push(moveFace(f, downPoint, f.chunk.map(v => Math.floor(v / 2)), 0.5));
    if (m.items?.length) (out.items ??= []).push(...m.items.map(e => moveLoose(e, downPoint, 0.5)));
    if (m.ejected?.length) (out.ejected ??= []).push(...m.ejected.map(e => moveLoose(e, downPoint, 0.5)));
    if (m.entered) out.entered = true;
    for (const [i, v] of Object.entries(m.seen ?? {})) (out.seen ??= {})[into(cellAt(m, Number(i)))] ??= v;
  }
  out.faces = out.faces.slice(0, 6);
  if (out.kind === 'warehouse') {
    const count = out.store?.count ?? 9;
    out.items = (out.items ?? []).filter(e => e.id < count).slice(0, count);
  }
  return out;
}

// One stage up: the world doubled (the body shrank back past its first
// size). Exact: each chunk becomes a scaled chunk of twice its grain.
export function upscale(w) {
  const chunks = [];
  for (const c of w.chunks) {
    const air = readAir(c), g = (c.grain ?? 1) * 2, macro = (c.macro ?? [c.x, c.y, c.z]).map(v => v * 2);
    const lead = (c.lead ?? [c.x, c.y, c.z]).map(v => v * 2);
    const made = offsets.map(d => {
      const m = {x: 2 * c.x + d[0], y: 2 * c.y + d[1], z: 2 * c.z + d[2], kind: c.kind, seed: c.seed, epoch: 0,
        remaining: Array(6).fill(1024), faces: [], scale: c.scale ?? 1, grain: g, macro, lead, airSet: new Set()};
      if (c.base) m.base = c.base;
      if (c.surface) m.surface = true;
      if (c.kind === 'warehouse') m.items = [];
      return m;
    });
    const home = made[0];
    if (c.store) home.store = c.store;
    const spread = cell => offsets.map(d => cell.map((v, i) => 2 * v + 15 + d[i]));
    const place = cell => made.find(m => [m.x, m.y, m.z].every((v, i) => v === chunkOf(cell[i])));
    for (const i of air) for (const cell of spread(cellAt(c, i))) place(cell).airSet.add(indexOf(...cell));
    for (const m of made) {
      moveFlows(m, [c], (src, i) => spread(cellAt(src, i)).filter(cell => place(cell) === m).map(cell => indexOf(...cell)));
      for (const [i, v] of Object.entries(c.seen ?? {})) {
        const cell = spread(cellAt(c, Number(i)))[0];
        if (place(cell) === m) (m.seen ??= {})[indexOf(...cell)] = v;
      }
    }
    home.faces = (c.faces ?? []).map(f => moveFace(f, upPoint, f.chunk.map(v => v * 2), 2));
    if (c.items?.length) home.items = c.items.map(e => moveLoose(e, upPoint, 2));
    if (c.ejected?.length) home.ejected = c.ejected.map(e => moveLoose(e, upPoint, 2));
    if (c.entered) home.entered = true;
    for (const m of made) {
      m.air = writeAir(m.airSet);
      delete m.airSet;
      chunks.push(m);
    }
  }
  const {kept: _k, ...rest} = w;
  return {...rest, stage: Math.max(0, (w.stage ?? 0) - 1), generations: [], center: w.center.map(v => v * 2), hasMouth: false, chunks};
}

// Where a cell's mineral is read from: a chunk carried down a stage reads
// the old cell at its lowest corner, in the old chunk's generation.
export function yieldKey(state, index) {
  const at = [state.x, state.y, state.z];
  const e = state.prior;
  if (!Array.isArray(e)) return {at, epoch: state.epoch ?? 0, index};
  const old = upPoint(cellAt(state, index));
  const chunk = old.map(chunkOf), slot = chunk.reduce((n, v, i) => n * 2 + (v - 2 * at[i]), 0);
  if (!(e[slot] >= 0)) return {at, epoch: state.epoch ?? 0, index};
  return {at: chunk, epoch: e[slot], index: indexOf(...old)};
}

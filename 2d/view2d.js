// The 2D renderer (docs/dig-2d-view.md): one flat side-on map in pixel-art
// cells on Canvas 2D. The shared world underneath is voxels; this build
// keeps to one vertical plane of it, fixed for the world (§2), holds the
// machine in it and puts portals and loose items on it (world.setFlat, §8).
// Called with the same state object as view3d.js; the game logic, the save
// and the HUD are the trial build's own (next/).
import { mineralTint } from '../next/minerals.js';
import { identify } from '../next/chunk-terrain.js';
import { forward, portalFrame } from '../next/world.js';
import { createDust } from '../next/dust.js';
import { alpha0 } from '../next/viewmode.js';
import { mountDirections, toWorld } from '../next/mounts.js';

const stone = [0.36, 0.33, 0.30];
const itemColors = ['#a2bdca', '#b5a68c', '#9c8fbd'];
// Minerals that glint: a few bright texels per face (view3d.js veinGlow).
const glint = {ilmenite: 1, wolframite: 1, gold: 2, silver_ore: 2, platinum: 3, diamond: 3};
// A planet's sky in open cells above its surface (view3d.js skyColors), 0–255.
const skyColors = {iron_world: [74, 44, 24], carbon_world: [22, 18, 58], ice_moon: [86, 103, 122], strange_world: [42, 24, 64], other: [32, 36, 48]};
// The play view's farthest drawn cell (view3d.js maxDrawn, where chunks are made) and chunk size.
const maxDrawn = 40;
const chunkOf = n => Math.floor((n + 15) / 32);

function hash(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The map's axes: `a` is screen right, `b` screen up, `d` across the map
// (into the screen). Each is [axis index, sign]. Screen right is `side`
// when given (fixed while the machine faces left or right), else the
// heading's larger horizontal component.
export function sliceAxes(yaw, side = sideAxisOf(yaw)) {
  const [i, s] = side;
  // right = s·x, up = y → the viewer looks along −(right × up) = −s·z.
  if (i === 0) return {a: [0, s], b: [1, 1], d: [2, -s]};
  // right = s·z, up = y → right × up = s·(z × y) = −s·x; looks along +s·x.
  return {a: [2, s], b: [1, 1], d: [0, s]};
}
// The horizontal world axis nearest a heading, as [axis index, sign].
export function sideAxisOf(yaw) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  return Math.abs(sx) >= Math.abs(sz) ? [0, Math.sign(sx) || 1] : [2, Math.sign(sz) || 1];
}
// The yaw that heads along a side axis.
const yawAlong = ([i, s]) => (i === 0 ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI);
// The heading as one angle on screen (0 right, π/2 up), and back. On a side
// map the heading turns like a hand on a dial: straight up and straight down
// are points it passes through, not walls it flips at (2026-12-14).
function screenAngle(side, yaw, pitch, facing) {
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const along = side[1] * f[side[0]];
  if (Math.abs(along) < 1e-9 && Math.abs(f[1]) < 1e-9) return facing > 0 ? 0 : Math.PI;
  return Math.atan2(f[1], along);
}
function fromAngle(side, theta, facing) {
  const c = Math.cos(theta), sn = Math.sin(theta);
  if (Math.abs(c) > 1e-9) facing = Math.sign(c);
  const tilt = Math.atan2(sn, Math.abs(c));
  const base = yawAlong(side) + (facing > 0 ? 0 : Math.PI);
  return [Math.atan2(Math.sin(base), Math.cos(base)), tilt, facing];
}
// Turns `theta` toward `want` by at most `step`, the short way round; a
// target straight behind is reached over the top (under, if already
// heading down).
function turnToward(theta, want, step) {
  let d = Math.atan2(Math.sin(want - theta), Math.cos(want - theta));
  if (Math.abs(d) > Math.PI - 1e-6) d = (Math.cos(theta) >= 0) === (Math.sin(theta) >= -1e-9) ? Math.PI : -Math.PI;
  return theta + Math.max(-step, Math.min(step, d));
}
// Steering (docs/dig-2d-view.md §5): the heading stays in the map. Input is a
// screen direction, as look.js turn() takes it (dx < 0 left, dy > 0 up); the
// heading turns toward it by the input's size, through straight up or down
// when it goes round. Returns [yaw, pitch, facing].
export function steerSide(side, yaw, pitch, dx, dy, facing = 1) {
  let theta = screenAngle(side, yaw, pitch, facing);
  const n = Math.hypot(dx, dy);
  if (n > 0) theta = turnToward(theta, Math.atan2(dy, dx), n);
  return fromAngle(side, theta, facing);
}
// Steering toward a stick direction (the drag stick, §5): `vx`, `vy` on
// screen, up positive. The heading turns toward the stick's angle by at most
// `step`, continuously through straight up and down. Returns [yaw, pitch, facing].
export function steerToward(side, yaw, pitch, vx, vy, step, facing = 1) {
  let theta = screenAngle(side, yaw, pitch, facing);
  if (vx || vy) theta = turnToward(theta, Math.atan2(vy, vx), step);
  return fromAngle(side, theta, facing);
}
// The drag stick: its ring's radius and dead zone, in CSS pixels, and how
// fast a full lean turns the machine (radians a second).
export const stick = {radius: 56, dead: 10, rate: 3.6};
// Cells across the short side of the screen for a lens half-angle: the
// default lens shows 16, zooming in narrows to about 7, out up to 72.
export const spanOf = alpha => Math.min(72, Math.max(6, 16 * (alpha ?? alpha0) / alpha0));
// Sight (2026-12-14): what a solid cell is stays unknown, whatever chunk it
// is in, until the lamps reach it in a clear line from the hull; only then is
// its kind rolled at random and kept (world.reveal, 2026-12-14). `from` is the hull's point,
// `radius` the lamps' reach in cells, `slice` the map's plane cell; `known`
// collects cell keys. Returns how many cells were newly seen.
export const sightRadius = viewReach => 3 + (viewReach ?? 15) * 0.35;
export const cellKey = (x, y, z) => ((x + 1e5) * 2e5 + (y + 1e5)) * 2e5 + (z + 1e5);
export function look(solid, from, axes, radius, known, seen = null) {
  const [ai, as] = axes.a, [bi, bs] = axes.b, [di] = axes.d;
  const slice = Math.floor(from[di]);
  const ha = as * from[ai], hb = bs * from[bi];
  const A = Math.floor(ha), B = Math.floor(hb), R = Math.ceil(radius);
  const p = [0, 0, 0];
  // Screen cell (a, b) → world cell, in p.
  const at = (a, b) => {
    p[ai] = as > 0 ? a : -a - 1;
    p[bi] = bs > 0 ? b : -b - 1;
    p[di] = slice;
    return p;
  };
  let added = 0;
  for (let b = B - R; b <= B + R; b++)
    for (let a = A - R; a <= A + R; a++) {
      const ca = a + 0.5 - ha, cb = b + 0.5 - hb;
      const dist = Math.hypot(ca, cb);
      if (dist > radius) continue;
      at(a, b);
      const key = cellKey(p[0], p[1], p[2]);
      if (known.has(key, p)) continue;
      // Every cell the line passes through before this one must be open.
      let clear = true;
      const steps = Math.ceil(dist / 0.3);
      for (let k = 1; k < steps && clear; k++) {
        const qa = Math.floor(ha + ca * k / steps), qb = Math.floor(hb + cb * k / steps);
        if ((qa === a && qb === b) || (qa === A && qb === B)) continue;
        at(qa, qb);
        if (solid(p[0], p[1], p[2])) clear = false;
      }
      if (clear) { at(a, b); known.add(key, p); added++; seen?.(p[0], p[1], p[2]); }
    }
  return added;
}

// A world point in slice coordinates (cells right and up of `origin`, and
// how far behind the slice plane).
export function toSlice(p, origin, axes) {
  return [
    axes.a[1] * (p[axes.a[0]] - origin[axes.a[0]]),
    axes.b[1] * (p[axes.b[0]] - origin[axes.b[0]]),
    axes.d[1] * (p[axes.d[0]] - origin[axes.d[0]]),
  ];
}

export function createView2d(canvas) {
  const ctx = canvas.getContext('2d', {alpha: false});
  // The baked cells (unlit) and their glow, rebuilt only when the slice,
  // the cells in view or the world change.
  const tex = document.createElement('canvas'), texCtx = tex.getContext('2d');
  const glow = document.createElement('canvas'), glowCtx = glow.getContext('2d');
  // Cells never seen, as their own hatched tiles drawn over the lamps' light,
  // so they read apart from open space at any distance (2026-12-14).
  const fog = document.createElement('canvas'), fogCtx = fog.getContext('2d');
  const lightMap = document.createElement('canvas'), lightCtx = lightMap.getContext('2d');
  let baked = '', bakedAt = null, hasGlow = false;
  // The side slice's screen-right axis, fixed while the machine turns round;
  // chosen again from the heading when the plane or the world changes.
  let side = null, facing = 1, sideWorld = null;
  // Cells seen on this world's map so far (look() above), and how many.
  // Each seen cell's chunk generation: a chunk made again (reset) is unseen
  // again (2026-12-14).
  let knownAt = new Map(), knownWorld = null, knownCount = 0, lookedAt = '';
  const known = {
    has: (key, p) => knownWorld && knownAt.get(key) === knownWorld.epochAt?.(p[0], p[1], p[2]),
    add: (key, p) => knownAt.set(key, knownWorld.epochAt?.(p[0], p[1], p[2])),
  };
  // The side plane's world coordinate across the slice (a cell centre): the
  // hull is held there, so the map stays one fixed 2D plane.
  let plane0 = null;
  const pickSide = (yaw, pos) => {
    side = sideAxisOf(yaw);
    const di = sliceAxes(yaw, side).d[0];
    plane0 = pos ? Math.floor(pos[di]) + 0.5 : null;
  };
  const updateDust = createDust();
  let dpr = 1;
  // The last frame's slice, for project().
  let last = null;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    baked = '';
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  // Seen on this visit (look()), or before: a kind rolled for it or a cut made
  // there, both kept in the saved world (world.seenAt).
  const isKnown = (world, x, y, z) => known.has(cellKey(x, y, z), [x, y, z]) || !!world.seenAt?.(x, y, z);
  // A portal shows once any cell of its mouth on the map has been seen.
  function portalSeen(world, portal, across) {
    const c = portal.point, r = Math.max(0.5, portal.radius);
    const ax = [0, 1, 2].filter(i => i !== across);
    for (let k = 0; k <= 8; k++) {
      const q = c.slice();
      if (k) { const t = k * Math.PI / 4; q[ax[0]] += Math.cos(t) * r * 0.8; q[ax[1]] += Math.sin(t) * r * 0.8; }
      if (isKnown(world, Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2]))) return true;
    }
    return false;
  }
  // One cell's colour, or null when open. `glows` gets [r, g, b] emissive.
  // `h` is the cell that sets its shade: a scaled chunk's base block shades
  // all its cells alike, from its anchor, so it reads as one block.
  function cellColor(world, x, y, z, minerals, out, h = [x, y, z]) {
    if (!world.solid(x, y, z)) {
      // Molten core is not solid to the hull but still lava.
      if (world.lavaAt?.(x, y, z)) { out.glow = [1, 0.36, 0.1]; out.rgb = [0.85, 0.3, 0.08]; out.lava = true; out.mineral = null; return true; }
      return false;
    }
    const g = 0.82 + 0.36 * hash(h[0], h[1], h[2]);
    out.glow = null;
    out.mineral = null;
    out.lava = false;
    const heat = world.lavaHeat?.(x, y, z);
    if (heat != null) {
      if (heat === 'basalt') out.rgb = [0.42 * g, 0.4 * g, 0.4 * g];
      else if (heat === 'water') out.rgb = [0.2 * g, 0.45 * g, 0.85 * g];
      else {
        out.rgb = [(0.7 + 1.2 * heat) * g * 0.5, (0.15 + 0.4 * heat) * g, 0.06 + 0.06 * heat];
        out.glow = [Math.min(1, 0.4 + heat), 0.25 + 0.3 * heat, 0.05];
        out.lava = true;
      }
      return true;
    }
    const found = minerals ? world.mineralAt(x, y, z) : null;
    const tint = found ? mineralTint(found.base) : [1, 1, 1];
    const k = found?.ore ? 0.55 + 0.25 * hash(h[0] + 7, h[1], h[2]) : 1;
    out.rgb = [stone[0] * g * k * 1.12 * tint[0], stone[1] * g * k * 1.01 * tint[1], stone[2] * g * k * 0.86 * tint[2]];
    if (found) {
      out.mineral = found.companion ? mineralTint(found.companion) : null;
      const level = Math.max(glint[found.base] ?? 0, glint[found.companion] ?? 0);
      if (level) out.glow = tint.map(c => Math.min(1, c * 0.35 * level));
    }
    return true;
  }

  // Bakes the cells around `origin` into the texture: T texels per cell.
  // The last bake's pixels and a signature per cell: when only cells changed
  // (a block cut, lava cooling) just those and their neighbours are redrawn.
  let img = null, em = null, fg = null, sigs = null, shape = '';
  // Bakes the cells around `origin` into the texture: T texels per cell.
  // `geometry` names the slice and size; the same one as last time redraws
  // only the cells whose look changed. `sky` is a planet's sky colour, for
  // open cells above its surface (y ≥ 0).
  function bake(world, origin, axes, cols, rows, T, minerals, sky, geometry) {
    const W = cols * T, H = rows * T;
    const whole = geometry !== shape || !img;
    if (whole) {
      if (tex.width !== W || tex.height !== H) { tex.width = glow.width = fog.width = W; tex.height = glow.height = fog.height = H; }
      img = texCtx.createImageData(W, H);
      em = glowCtx.createImageData(W, H);
      fg = fogCtx.createImageData(W, H);
      sigs = new Float64Array(cols * rows).fill(NaN);
      shape = geometry;
    }
    const px = img.data, ge = em.data, fp = fg.data;
    const [ai, as] = axes.a, [bi, bs] = axes.b, [di, ds] = axes.d;
    const slice = Math.floor(origin[di]);
    // Column c, row r (top row first) → world cell.
    const a0 = Math.floor(as * origin[ai]) - (cols >> 1), b0 = Math.floor(bs * origin[bi]) + (rows >> 1);
    const p = [0, 0, 0];
    const cell = (c, r) => {
      p[ai] = as > 0 ? a0 + c : -(a0 + c) - 1;
      p[bi] = bs > 0 ? b0 - r : -(b0 - r) - 1;
      p[di] = slice;
      return p;
    };
    // Front solidity, for the bevels.
    const front = new Uint8Array(cols * rows);
    const info = new Array(cols * rows);
    const dirty = new Uint8Array(cols * rows);
    const out = {};
    hasGlow = false;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        // depth 0: rock; −1: open; −2: not made yet. Past the play view's
        // reach only chunks already made are read, so a wide view never
        // makes new ones (their portals and timers).
        let depth = -1, color = null, g = null, m = null, at = null, lava = false, block = null;
        cell(c, r);
        if (Math.hypot(p[0] + 0.5 - origin[0], p[1] + 0.5 - origin[1], p[2] + 0.5 - origin[2]) > maxDrawn &&
            !world.hasChunk(chunkOf(p[0]), chunkOf(p[1]), chunkOf(p[2]))) depth = -2;
        // Never seen by the machine (look()): nothing of it is shown, not even
        // whether it is open, however wide the view (2026-12-14).
        else if (!isKnown(world, p[0], p[1], p[2])) depth = -3;
        else {
          // A scaled chunk's base block (world.baseBlock): its anchor, and
          // where this cell sits in it on screen, so its grain runs on across
          // the block's cells.
          const base = world.baseBlock?.(p[0], p[1], p[2]);
          if (cellColor(world, p[0], p[1], p[2], minerals, out, base?.anchor)) {
            depth = 0; color = out.rgb; g = out.glow; m = out.mineral; at = p.slice(); lava = out.lava;
            if (base) {
              const da = p[ai] - base.anchor[ai], db = p[bi] - base.anchor[bi], n = base.grain - 1;
              block = {key: base.anchor.join(), seed: base.anchor, col: as > 0 ? da : n - da, row: bs > 0 ? n - db : db};
            }
          }
        }
        // Open: the sky above a planet's surface.
        const open = depth === -1 && sky && p[1] >= 0;
        const i = c + r * cols;
        if (depth === 0 || depth <= -2) front[i] = 1;
        if (lava) hasGlow = true;
        info[i] = {depth, color, glow: g, mineral: m, at, lava, open, block};
        const sig = open ? -9 : depth < 0 ? depth : depth + 8 * Math.round((color[0] * 7 + color[1] * 13 + color[2] * 17) * 4096) +
          (m ? 0.25 : 0) + (g ? 0.5 : 0) + (lava ? 0.125 : 0);
        if (!(sig === sigs[i])) {
          sigs[i] = sig;
          dirty[i] = 1;
        }
      }
    // A changed cell also changes its neighbours' bevels.
    const redraw = whole ? null : new Uint8Array(cols * rows);
    let minC = cols, minR = rows, maxC = -1, maxR = -1;
    if (redraw)
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          if (!dirty[c + r * cols]) continue;
          for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const cc = c + dc, rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
            redraw[cc + rr * cols] = 1;
            minC = Math.min(minC, cc); maxC = Math.max(maxC, cc); minR = Math.min(minR, rr); maxR = Math.max(maxR, rr);
          }
        }
    if (redraw && maxC < 0) return {a0, b0, slice};
    const solidAt = (c, r) => c < 0 || r < 0 || c >= cols || r >= rows ? 1 : front[c + r * cols];
    const e = Math.max(1, T >> 3);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (redraw && !redraw[c + r * cols]) continue;
        const {depth, color, glow: g, mineral, at, lava, open, block} = info[c + r * cols];
        const from = block?.seed ?? at;
        const seed = from ? from[0] * 31 + from[1] * 17 + from[2] * 7 : c * 13 + r * 29;
        // Texel offsets inside a base block, and a faint seam where it meets
        // another solid block (not between its own cells).
        const bi0 = block ? block.col * T : 0, bj0 = block ? block.row * T : 0;
        const other = (cc, rr) => {
          if (!block || cc < 0 || rr < 0 || cc >= cols || rr >= rows) return false;
          const o = info[cc + rr * cols];
          return o?.depth === 0 && o.block?.key !== block.key;
        };
        const seamUp = other(c, r - 1), seamDown = other(c, r + 1), seamLeft = other(c - 1, r), seamRight = other(c + 1, r);
        const openUp = depth === 0 && !solidAt(c, r - 1), openDown = depth === 0 && !solidAt(c, r + 1);
        const openLeft = depth === 0 && !solidAt(c - 1, r), openRight = depth === 0 && !solidAt(c + 1, r);
        for (let j = 0; j < T; j++)
          for (let i = 0; i < T; i++) {
            const k = 4 * ((r * T + j) * W + c * T + i);
            ge[k] = ge[k + 1] = ge[k + 2] = 0; ge[k + 3] = 0;
            fp[k + 3] = 0;
            if (depth < 0) {
              const n = hash(c * T + i + a0 * T, r * T + j - b0 * T, slice);
              if (open) {
                const v = 0.85 + 0.15 * n;
                px[k] = sky[0] * v; px[k + 1] = sky[1] * v; px[k + 2] = sky[2] * v; px[k + 3] = 255;
                continue;
              }
              if (depth <= -2) {
                // Unseen (or not made yet, which is unseen too): slate tiles with a diagonal hatch, fixed to the map
                // and bordered per cell, the same whether rock or open.
                const gx = c * T + i + a0 * T, gy = r * T + j - b0 * T;
                const line = ((gx + gy) % 4 + 4) % 4 === 0, edge = i === 0 || j === 0;
                const v = (line ? 40 : 26) + 5 * n - (edge ? 8 : 0);
                px[k] = px[k + 1] = px[k + 2] = 0; px[k + 3] = 255;
                fp[k] = v * 0.9; fp[k + 1] = v; fp[k + 2] = v * 1.25; fp[k + 3] = 255;
                continue;
              }
              const v = 10 + 6 * n;
              px[k] = v * 1.15; px[k + 1] = v; px[k + 2] = v * 0.85; px[k + 3] = 255;
              continue;
            }
            // Grain: two scales of noise and a faint stratum.
            const n1 = hash((i + bi0) >> 1, (j + bj0) >> 1, seed), n2 = hash(i + bi0, j + bj0, seed + 1);
            const strata = Math.sin((at[1] * T + j) * 0.9 + n1 * 0.8) * 0.05;
            let lum = 0.78 + 0.22 * n1 + 0.14 * n2 + strata;
            // Bevel: lit top-left edges, shadowed bottom-right edges facing open cells.
            if (openUp && j < e) lum *= 1.35;
            if (openLeft && i < e) lum *= 1.2;
            if (openDown && j >= T - e) lum *= 0.55;
            if (openRight && i >= T - e) lum *= 0.7;
            if ((seamUp && j === 0) || (seamLeft && i === 0)) lum *= 0.8;
            if ((seamDown && j === T - 1) || (seamRight && i === T - 1)) lum *= 0.88;
            let [cr, cg, cb] = color;
            // A companion mineral shows as grains.
            if (mineral && n2 > 0.8) [cr, cg, cb] = [stone[0] * 1.2 * mineral[0], stone[1] * 1.1 * mineral[1], stone[2] * mineral[2]];
            px[k] = Math.min(255, cr * lum * 330);
            px[k + 1] = Math.min(255, cg * lum * 330);
            px[k + 2] = Math.min(255, cb * lum * 330);
            px[k + 3] = 255;
            if (lava) {
              // Lava glows whatever the lamps: a separate layer added after the light.
              const f = (0.5 + 0.5 * n1) * 255;
              ge[k] = g[0] * f; ge[k + 1] = g[1] * f; ge[k + 2] = g[2] * f; ge[k + 3] = 255;
            } else if (g && n2 > 0.86) {
              // A vein glints in a few bright texels, still under the lamps.
              px[k] = Math.min(255, 120 + g[0] * 400);
              px[k + 1] = Math.min(255, 110 + g[1] * 400);
              px[k + 2] = Math.min(255, 90 + g[2] * 400);
            }
          }
      }
    if (redraw) {
      const x = minC * T, y = minR * T, dw = (maxC - minC + 1) * T, dh = (maxR - minR + 1) * T;
      texCtx.putImageData(img, 0, 0, x, y, dw, dh);
      glowCtx.putImageData(em, 0, 0, x, y, dw, dh);
      fogCtx.putImageData(fg, 0, 0, x, y, dw, dh);
    } else {
      texCtx.putImageData(img, 0, 0);
      glowCtx.putImageData(em, 0, 0);
      fogCtx.putImageData(fg, 0, 0);
    }
    return {a0, b0, slice};
  }

  function render(s, now) {
    const {world, pos, yaw, pitch, light = [1, 1, 1], minerals, body} = s;
    const w = canvas.width, h = canvas.height;
    if (!side || sideWorld !== world) { pickSide(yaw, pos); sideWorld = world; }
    if (plane0 === null) plane0 = Math.floor(pos[sliceAxes(yaw, side).d[0]]) + 0.5;
    const axes = sliceAxes(yaw, side);
    // The map widens with the body (its size this stage, 1 to 2): the body
    // keeps its size on screen and the world shrinks around it, so halving
    // the world at a new stage (next/rescale.js) leaves the picture as it was.
    const span = (s.lens?.monitors ? 96 : spanOf(s.lens?.alpha)) * Math.min(2, Math.max(1, s.body?.scale ?? 1));
    const cellPx = Math.min(w, h) / span;
    last = {pos: pos.slice(), axes, cellPx, w, h};
    const T = span > 40 ? 4 : 8;
    const cols = Math.ceil(w / cellPx) + 3, rows = Math.ceil(h / cellPx) + 3;
    const [ai, as] = axes.a, [bi, bs] = axes.b, [di, ds] = axes.d;
    // A planet's sky shows in the open cells above its surface.
    const sky = s.sky ? skyColors[s.sky] ?? skyColors.other : null;
    const geometry = [axes.a, axes.d, cols, rows, T, !!minerals, world.seed, sky,
      Math.floor(as * pos[ai]), Math.floor(bs * pos[bi]), Math.floor(pos[di])].join('|');
    // What the lamps reach now joins what has been seen.
    if (knownWorld !== world) { knownAt = new Map(); knownWorld = world; knownCount = 0; }
    const sight = sightRadius(s.viewReach);
    const lookKey = [world.version, axes.a, axes.d, sight, Math.floor(as * pos[ai] * 2), Math.floor(bs * pos[bi] * 2)].join('|');
    if (lookKey !== lookedAt) {
      lookedAt = lookKey;
      knownCount += look((x, y, z) => world.solid(x, y, z), pos, axes, sight, known, (x, y, z) => world.reveal?.(x, y, z));
    }
    const key = geometry + '|' + world.version + '|' + knownCount;
    if (key !== baked || bakedAt?.world !== world) {
      bakedAt = {world, ...bake(world, pos, axes, cols, rows, T, minerals, sky, bakedAt?.world === world ? geometry : null)};
      baked = key;
    }
    // Screen shake from hits.
    const shake = s.reduced ? 0 : (s.trauma ?? 0) ** 2 * 7 * dpr;
    const sx = shake * (Math.random() * 2 - 1), sy = shake * (Math.random() * 2 - 1);
    // Machine centre on screen; slice → screen.
    const cx = w / 2 + sx, cy = h / 2 + sy;
    const screen = p => {
      const [a, b, d] = toSlice(p, pos, axes);
      return [cx + a * cellPx, cy - b * cellPx, d];
    };
    // The texture's top-left corner: column 0 starts at slice a = a0.
    const left = cx + (bakedAt.a0 - as * pos[ai]) * cellPx;
    const top = cy - (bakedAt.b0 + 1 - bs * pos[bi]) * cellPx;
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0a09';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(tex, left, top, cols * cellPx, rows * cellPx);

    // Light: the lamps around the hull and the beam ahead, multiplied over the cells.
    const f3 = forward(yaw, pitch);
    const fa = as * f3[ai], fb = bs * f3[bi];
    const flen = Math.hypot(fa, fb);
    const beamAngle = Math.atan2(-fb, fa);
    const reach = s.viewReach ?? 15;
    const R = (3 + reach * 0.35) * cellPx;
    const lw = Math.ceil(w / 4), lh = Math.ceil(h / 4);
    if (lightMap.width !== lw || lightMap.height !== lh) { lightMap.width = lw; lightMap.height = lh; }
    const lx = cx / 4, ly = cy / 4, lr = R / 4;
    // Zoomed out the view becomes a map: the far cells brighten with the span.
    const ambient = Math.min(0.6, 0.1 + 0.06 * (s.glow ?? 0) + 0.4 * Math.max(0, span - 16) / 80);
    const am = Math.round(ambient * 255);
    lightCtx.globalCompositeOperation = 'source-over';
    // In a pure vein the dark takes on the mineral's colour (view3d.js fog tint).
    const pt = s.pure ? mineralTint(s.pure) : null;
    lightCtx.fillStyle = pt ? `rgb(${pt.map(v => Math.round(am * (0.75 + 0.25 * Math.min(1.6, v)))).join(',')})` : `rgb(${am},${am},${am})`;
    lightCtx.fillRect(0, 0, lw, lh);
    lightCtx.globalCompositeOperation = 'lighter';
    const lamp = Math.max(light[0], light[1] * 0.8);
    if (lamp > 0) {
      const g = lightCtx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, `rgba(255,236,205,${0.95 * lamp})`);
      g.addColorStop(0.55, `rgba(255,226,190,${0.5 * lamp})`);
      g.addColorStop(1, 'rgba(255,220,180,0)');
      lightCtx.fillStyle = g;
      lightCtx.fillRect(0, 0, lw, lh);
    }
    if (light[2] > 0 && flen > 0.05) {
      // The core beam: a wedge along the heading as it shows in this plane.
      const len = lr * 2 * (0.6 + 0.4 * flen);
      const half = 0.42;
      const g = lightCtx.createRadialGradient(lx, ly, 0, lx, ly, len);
      g.addColorStop(0, `rgba(255,240,215,${0.8 * light[2] * flen})`);
      g.addColorStop(1, 'rgba(255,230,200,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.moveTo(lx, ly);
      lightCtx.arc(lx, ly, len, beamAngle - half, beamAngle + half);
      lightCtx.closePath();
      lightCtx.fill();
    }
    // The cut being made lights its face.
    if (s.contact) {
      const [x, y] = screen(s.contact.point);
      const r = (0.6 + s.contact.heat * 1.2) * cellPx / 4;
      const g = lightCtx.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r);
      g.addColorStop(0, 'rgba(255,190,120,0.9)');
      g.addColorStop(1, 'rgba(255,160,90,0)');
      lightCtx.fillStyle = g;
      lightCtx.fillRect(x / 4 - r, y / 4 - r, 2 * r, 2 * r);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lightMap, 0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    // Lava and glinting veins shine whatever the lamps.
    if (hasGlow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s.reduced ? 0.8 : 0.7 + 0.2 * Math.sin(now * 3.1);
      ctx.drawImage(glow, left, top, cols * cellPx, rows * cellPx);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fog, left, top, cols * cellPx, rows * cellPx);
    // Brightness at a screen point, to dim far things like the cells are.
    const lit = (x, y) => Math.min(1, ambient + Math.max(light[0], light[1]) * Math.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (R * R))) * 1.1);

    drawWorldThings(s, now, screen, cellPx, lit, axes.d[0]);
    drawHole(s, cx, cy, axes);
    drawWagons(s, screen, cellPx, cx, cy);
    drawExhaust(s, now, cx, cy, cellPx, flen, beamAngle);
    drawMachine(s, now, cx, cy, cellPx, flen, beamAngle);
    drawMounts(s, cx, cy, cellPx, axes, f3);
    drawEffects(s, now, screen, cellPx, cx, cy);
    drawFieldAndCracks(s, now, screen, cellPx, cx, cy, axes);
    if (s.dust !== false && !s.reduced) {
      const motes = updateDust(world, pos, s.dt ?? 0.016);
      ctx.fillStyle = '#decfae';
      for (const m of motes) {
        if (!m.p || m.life <= 0) continue;
        const [x, y] = screen(m.p);
        const a = Math.min(1, m.life) * 0.5 * lit(x, y);
        if (a < 0.03) continue;
        ctx.globalAlpha = a;
        ctx.fillRect(x, y, 1.5 * dpr, 1.5 * dpr);
      }
      ctx.globalAlpha = 1;
    }
    drawPortalArrow(s, cx, cy, screen, w, h);
    drawStick();
  }

  function drawWorldThings(s, now, screen, cellPx, lit, across) {
    const {world} = s;
    // Things in cells the machine has never seen are not drawn (2026-12-14).
    const seenPoint = p => isKnown(world, Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]));
    const dot = (p, size, color, alpha = 1) => {
      if (!seenPoint(p)) return null;
      const [x, y] = screen(p);
      const a = alpha * lit(x, y);
      if (a < 0.04) return null;
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      return [x, y];
    };
    // Portals: a turning ring at their mouth, coloured by era like view.js.
    for (const portal of world.portals()) {
      // A mouth facing across the map cannot be flown through on it.
      if (portal.axis === across) continue;
      if (!portalSeen(world, portal, across)) continue;
      const [x, y] = screen(portal.point);
      const a = 1;
      if (a < 0.05) continue;
      const r = portal.radius * cellPx;
      // One colour for every portal: a changing hue read as different kinds.
      const hue = 170;
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.1);
      g.addColorStop(0, `hsla(${hue},60%,12%,0.95)`);
      g.addColorStop(0.75, `hsla(${hue},70%,35%,0.8)`);
      g.addColorStop(1, `hsla(${hue},80%,70%,0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `hsla(${hue},85%,72%,0.9)`;
      ctx.lineWidth = Math.max(1, cellPx * 0.08);
      ctx.setLineDash([cellPx * 0.4, cellPx * 0.25]);
      ctx.lineDashOffset = s.reduced ? 0 : -now * cellPx * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    const hazard = world.hazard;
    if (hazard?.kind && !hazard.spent && seenPoint(hazard.point)) {
      const [x, y] = screen(hazard.point);
      ctx.globalAlpha = 1;
      ctx.fillStyle = hazard.kind === 'lava' ? '#da5927' : '#dfaa59';
      ctx.beginPath();
      ctx.ellipse(x, y, cellPx * 0.5, cellPx * (hazard.kind === 'lava' ? 0.22 : 0.42), 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const part of world.fragments()) dot(part.point, cellPx * (0.18 + part.mass * 0.08), '#89775c');
    for (const {chunk, item} of world.warehouseItems()) {
      const type = identify(item, chunk);
      const color = item.stored ? (chunk.store?.type === 'capsules' ? '#7fe0ff' : '#d8d2c4') : itemColors[type];
      const at = dot(item.point, cellPx * 0.36, color);
      if (at && type === 0 && !item.stored) {
        ctx.fillStyle = '#0b0a09';
        ctx.fillRect(at[0] - cellPx * 0.08, at[1] - cellPx * 0.08, cellPx * 0.16, cellPx * 0.16);
      }
    }
    for (const {item} of world.ejected()) {
      const t = item.mineral ? mineralTint(item.mineral) : [1.2, 1.1, 1.4];
      const color = 'rgb(' + t.map(c => Math.min(255, Math.round(150 * c))).join(',') + ')';
      dot(item.point, cellPx * 0.24, color);
    }
    // Seeds of life: a sprout that grows.
    for (const life of s.lives ?? []) {
      if (life.harvested) continue;
      const [x, y] = screen(life.pos);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#7fcf7a';
      ctx.lineWidth = Math.max(1, cellPx * 0.06);
      const hgt = cellPx * (0.15 + 0.6 * (life.growth ?? 0));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - hgt);
      ctx.moveTo(x, y - hgt * 0.6);
      ctx.lineTo(x + hgt * 0.3, y - hgt * 0.85);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The blocks being cut: outlined, the outline filling as the cut nears its end.
    const box = (corner, size, color, progress, cross = false) => {
      const p = corner.map(v => v + size / 2);
      const [x, y] = screen(p);
      const a = 1;
      if (a < 0.1) return;
      const half = size * cellPx / 2;
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, cellPx * 0.07);
      ctx.strokeRect(x - half, y - half, half * 2, half * 2);
      ctx.setLineDash([]);
      // An aimed shot also shows a cross, so it differs by shape and not only colour.
      if (cross) {
        ctx.beginPath();
        ctx.moveTo(x - half, y - half); ctx.lineTo(x + half, y + half);
        ctx.moveTo(x + half, y - half); ctx.lineTo(x - half, y + half);
        ctx.stroke();
      }
      if (progress > 0) {
        ctx.globalAlpha = a * 0.28 * progress;
        ctx.fillStyle = color;
        ctx.fillRect(x - half, y - half, half * 2, half * 2);
      }
    };
    for (const t of s.mining?.targets ?? []) box(t.corner, t.size, '#ffc46b', s.mining.progress);
    for (const aim of s.aims ?? []) box(aim.corner, aim.size, '#ff5a4a', aim.progress, true);
    if (s.resonance) {
      const [x, y] = screen(s.resonance.map(v => v + 0.5));
      ctx.globalAlpha = (0.5 + 0.5 * Math.sin(now * 4));
      ctx.strokeStyle = '#9ff0c8';
      ctx.lineWidth = Math.max(1, cellPx * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, cellPx * (0.6 + 0.15 * Math.sin(now * 4)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // The cargo train: each wagon a round sealed car on the machine's path,
  // coupled to the one ahead, at 90% of the hull
  // and filled with ore from the rim inward as it fills.
  function drawWagons(s, screen, cellPx, cx, cy) {
    const cars = s.wagons ?? [];
    if (!cars.length) return;
    const at = cars.map(c => screen(c.point));
    ctx.strokeStyle = 'rgba(150,150,140,0.85)';
    ctx.lineWidth = Math.max(1.5, cellPx * 0.12);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (const [x, y] of at) ctx.lineTo(x, y);
    ctx.stroke();
    for (let i = cars.length - 1; i >= 0; i--) {
      const [x, y] = at[i], r = cars[i].radius * cellPx;
      const shell = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      shell.addColorStop(0, '#b9c0b6');
      shell.addColorStop(0.6, '#6f7a74');
      shell.addColorStop(1, '#2f3532');
      ctx.fillStyle = shell;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // The hold window: dark, with the ore packing in from the rim as a ring
      // whose area is the load, so the empty centre shrinks to nothing when full.
      const inner = r * 0.68, fill = Math.max(0, Math.min(1, cars[i].fill ?? 0));
      ctx.fillStyle = '#141615';
      ctx.beginPath();
      ctx.arc(x, y, inner, 0, Math.PI * 2);
      ctx.fill();
      if (fill > 0) {
        const hollow = inner * Math.sqrt(1 - fill);
        ctx.fillStyle = '#b08a52';
        ctx.beginPath();
        ctx.arc(x, y, inner, 0, Math.PI * 2);
        if (hollow > 1.5) ctx.arc(x, y, hollow, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
      }
      ctx.strokeStyle = cars[i].heat > 0 ? `rgba(255,${Math.round(150 - 110 * cars[i].heat)},60,0.95)` : 'rgba(20,24,22,0.85)';
      ctx.lineWidth = Math.max(1, cellPx * (cars[i].heat > 0 ? 0.14 : 0.05));
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // The machine: a round hull with its glass, the drill pointing the way it
  // faces as that shows in the slice, and its lamps.
  function drawMachine(s, now, cx, cy, cellPx, flen, angle) {
    const radius = (s.body?.radius ?? 0.92) * cellPx;
    // The drill (or drills) first, under the hull.
    if (s.mounted && flen > 0.08) {
      const count = Math.min(5, Math.max(1, s.body?.drills ?? 1));
      const size = s.body?.size ?? 1;
      const spin = s.reduced ? 0 : now * (s.working ? 14 : 2);
      for (let i = 0; i < count; i++) {
        const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.32;
        const k = i === (count - 1) >> 1 ? 1 : 0.7;
        const len = (radius * 0.55 + cellPx * 0.5 * size) * k * (0.35 + 0.65 * flen);
        const base = radius * 0.7 * k;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle + off);
        const g = ctx.createLinearGradient(0, -base, 0, base);
        g.addColorStop(0, '#5f625c');
        g.addColorStop(0.5, '#b7bbb2');
        g.addColorStop(1, '#4d4f4a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(radius * 0.75, -base);
        ctx.lineTo(radius * 0.75 + len, 0);
        ctx.lineTo(radius * 0.75, base);
        ctx.closePath();
        ctx.fill();
        // Thread lines sliding toward the tip while it turns.
        ctx.strokeStyle = 'rgba(30,30,28,0.55)';
        ctx.lineWidth = Math.max(1, cellPx * 0.04);
        const step = len / 4;
        for (let n = 0; n < 5; n++) {
          const t = ((n + (spin % 1)) * step) % len;
          const half = base * (1 - t / len);
          ctx.beginPath();
          ctx.moveTo(radius * 0.75 + t, -half);
          ctx.lineTo(radius * 0.75 + t + step * 0.4, half);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // Hull.
    const hull = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.1, cx, cy, radius);
    hull.addColorStop(0, '#d3ddd8');
    hull.addColorStop(0.55, '#8d9c97');
    hull.addColorStop(1, '#3f4845');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,22,0.8)';
    ctx.lineWidth = Math.max(1, cellPx * 0.05);
    ctx.stroke();
    // The cockpit glass, turned toward the heading.
    const gx = cx + Math.cos(angle) * radius * 0.28 * Math.min(1, flen + 0.2);
    const gy = cy + Math.sin(angle) * radius * 0.28 * Math.min(1, flen + 0.2);
    const glass = ctx.createRadialGradient(gx - radius * 0.12, gy - radius * 0.15, 0, gx, gy, radius * 0.45);
    glass.addColorStop(0, 'rgba(210,240,250,0.95)');
    glass.addColorStop(0.6, 'rgba(70,120,140,0.9)');
    glass.addColorStop(1, 'rgba(20,40,50,0.9)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(gx, gy, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    // Lamps: small warm points round the rim, more as they are fitted.
    const lamps = 2 + Math.min(6, s.sideLamps ?? 0);
    const on = Math.max(s.light?.[0] ?? 1, s.light?.[1] ?? 1);
    if (on > 0.05) {
      ctx.fillStyle = `rgba(255,230,196,${on})`;
      for (let i = 0; i < lamps; i++) {
        const a = angle + Math.PI / 2 + (i + 0.5) / lamps * Math.PI;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * radius * 0.86, cy + Math.sin(a) * radius * 0.86, Math.max(1, cellPx * 0.06), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The black hole hangs inward (docs/dig-black-hole.md §8): a dark disc
  // past the screen edge on its side, larger and darker with depth; seen
  // straight across the slice it darkens the whole edge instead.
  function drawHole(s, cx, cy, axes) {
    if (!s.hole) return;
    const w = canvas.width, h = canvas.height, depth = s.hole.depth ?? 0;
    const dir = [0, 0, 0];
    dir[s.hole.axis] = s.hole.sign;
    const [a, b] = toSlice(dir, [0, 0, 0], axes);
    const reach = Math.hypot(w, h) * 0.5;
    const size = Math.min(w, h) * (0.25 + 0.06 * Math.min(8, depth));
    const g = Math.hypot(a, b) > 0.5
      ? ctx.createRadialGradient(cx + a * reach, cy - b * reach, 0, cx + a * reach, cy - b * reach, size * 2)
      : ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.35, cx, cy, reach);
    const k = Math.min(0.85, 0.45 + 0.05 * depth);
    if (Math.hypot(a, b) > 0.5) {
      g.addColorStop(0, `rgba(0,0,0,${k})`);
      g.addColorStop(0.45, `rgba(0,0,0,${k})`);
      g.addColorStop(0.5, `rgba(190,120,255,${0.5 * k})`);
      g.addColorStop(1, 'rgba(40,10,60,0)');
    } else {
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(10,0,20,${k})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Thrust: a short flame behind the hull, longer with speed.
  function drawExhaust(s, now, cx, cy, cellPx, flen, angle) {
    const speed = Math.min(1, s.speed ?? 0);
    if (speed < 0.05 || flen < 0.3) return;
    const radius = (s.body?.radius ?? 0.92) * cellPx;
    const flicker = s.reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 37);
    const len = radius * (0.3 + 0.7 * speed) * flicker;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI);
    const g = ctx.createLinearGradient(radius * 0.8, 0, radius * 0.8 + len, 0);
    g.addColorStop(0, 'rgba(160,210,255,0.85)');
    g.addColorStop(1, 'rgba(90,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(radius * 0.8, -radius * 0.22);
    ctx.lineTo(radius * 0.8 + len, 0);
    ctx.lineTo(radius * 0.8, radius * 0.22);
    ctx.fill();
    ctx.restore();
  }

  // Fitted devices and pieces on their mounts (next/mounts.js), as small
  // marks on the rim where each mount shows in the slice. Drills and lamps
  // are drawn by drawMachine.
  const mountColors = {mining_laser: '#ffe08a', time_bomb: '#ff7050', flare: '#ffd38a'};
  function drawMounts(s, cx, cy, cellPx, axes, f) {
    const pieces = [...(s.weapons ?? []).map(w => ({...w, device: true})),
      ...(s.pieces ?? []).filter(p => p.kind !== 'mount_drill' && p.kind !== 'mount_lamp')];
    if (!pieces.length || !s.body) return;
    const radius = (s.body.radius ?? 0.92) * cellPx;
    // The hull turns as one piece with its heading on screen: the mounts are
    // laid out for a level hull facing right, then turned by the heading's
    // screen angle, so nothing mirrors as it goes over the top.
    const [fa, fb] = toSlice(f, [0, 0, 0], axes);
    const theta = Math.atan2(fb, fa), c = Math.cos(theta), sn = Math.sin(theta);
    const yaw = side ? yawAlong(side) : Math.atan2(f[0], f[2]);
    const level = [Math.sin(yaw), 0, Math.cos(yaw)];
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = [0, 1, 0];
    const dirs = mountDirections(s.body.mounts ?? 6);
    for (const p of pieces) {
      const local = dirs[Math.min(p.slot, dirs.length - 1)];
      if (!local) continue;
      const [a0, b0] = toSlice(toWorld(local, right, up, level), [0, 0, 0], axes);
      const a = a0 * c - b0 * sn, b = a0 * sn + b0 * c;
      const x = cx + a * radius * 0.92, y = cy - b * radius * 0.92, size = Math.max(3 * dpr, cellPx * 0.16);
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.broken ? '#6b6b66' : p.device ? mountColors[p.kind] ?? '#9ff0c8' : '#c9c6b0';
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.strokeStyle = 'rgba(20,24,22,0.9)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // The microgravity field's pull as an arrow ahead of the hull, and a
  // block breaking as a burst of cracks for half a second.
  function drawFieldAndCracks(s, now, screen, cellPx, cx, cy, axes) {
    const mf = s.micro;
    if (mf?.dir) {
      const [a, b] = toSlice(mf.dir, [0, 0, 0], axes);
      const n = Math.hypot(a, b);
      if (n > 0.2) {
        const ang = Math.atan2(-b, a), len = cellPx * (0.8 + 0.6 * Math.min(1, mf.strength ?? 0));
        const slide = s.reduced ? 0 : Math.sin(now * 3) * cellPx * 0.08;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.globalAlpha = mf.forming ? 0.5 : 0.38;
        ctx.fillStyle = '#9fd4ff';
        const x0 = cellPx * 1.4 + slide;
        ctx.beginPath();
        ctx.moveTo(x0, -cellPx * 0.08); ctx.lineTo(x0 + len * 0.7, -cellPx * 0.08); ctx.lineTo(x0 + len * 0.7, -cellPx * 0.22);
        ctx.lineTo(x0 + len, 0);
        ctx.lineTo(x0 + len * 0.7, cellPx * 0.22); ctx.lineTo(x0 + len * 0.7, cellPx * 0.08); ctx.lineTo(x0, cellPx * 0.08);
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
    const fr = s.fracture;
    if (fr?.point && s.age - fr.at < 0.5) {
      const life = (s.age - fr.at) * 2;
      const [x, y] = screen(fr.point);
      ctx.strokeStyle = `rgba(235,220,190,${1 - life})`;
      ctx.lineWidth = Math.max(1, cellPx * 0.05);
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + hash(i, 1, 9), r = cellPx * (0.2 + 0.6 * life);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.stroke();
    }
  }

  function drawEffects(s, now, screen, cellPx, cx, cy) {
    const line = (a, b, color, width, dash) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (s.contact) {
      const [x, y] = screen(s.contact.point);
      const r = cellPx * (0.1 + 0.3 * s.contact.heat);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,240,200,0.95)');
      g.addColorStop(0.5, 'rgba(255,150,60,0.6)');
      g.addColorStop(1, 'rgba(255,100,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      // Sparks.
      if (!s.reduced && s.working) {
        ctx.fillStyle = '#ffd38a';
        for (let i = 0; i < 6; i++) {
          const a = hash(i, Math.floor(now * 20), 3) * Math.PI * 2, d = hash(i, Math.floor(now * 20), 5) * cellPx * 0.6;
          ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 * dpr, 2 * dpr);
        }
      }
    }
    for (const c of s.chains ?? []) {
      const a = screen(c.from), b = screen(c.to);
      const end = [a[0] + (b[0] - a[0]) * c.reach, a[1] + (b[1] - a[1]) * c.reach];
      line(a, end, c.reach >= 1 ? '#c9c6b0' : '#7d7d72', Math.max(1, cellPx * 0.05), [cellPx * 0.12, cellPx * 0.06]);
    }
    for (const d of s.drones ?? []) {
      const [x, y] = screen(d.point), r = cellPx * 0.18;
      ctx.fillStyle = '#9aa7ab';
      ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
      ctx.fill();
      ctx.fillStyle = d.blink ? '#9ff0c8' : '#3d6b58';
      ctx.fillRect(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.5);
    }
    for (const st of s.strikes ?? []) {
      const a = screen(st.from), b = screen(st.to);
      if (st.kind === 'mining_laser') line(a, b, '#ffe08a', Math.max(2, cellPx * 0.1));
      else {
        ctx.fillStyle = 'rgba(255,170,90,0.55)';
        ctx.beginPath();
        ctx.arc(b[0], b[1], cellPx * (st.kind === 'time_bomb' ? 1.6 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const f of s.flights ?? []) {
      const t = Math.max(0, Math.min(1, f.t));
      const p = s.pos.map((v, i) => v + (f.to[i] - v) * t);
      const [x, y] = screen(p);
      ctx.fillStyle = '#ffa860';
      ctx.fillRect(x - cellPx * 0.08, y - cellPx * 0.08, cellPx * 0.16, cellPx * 0.16);
    }
    for (const b of s.bombs ?? []) {
      const [x, y] = screen(b.point);
      ctx.fillStyle = Math.floor(now * (b.left < 1 ? 10 : 3)) % 2 ? '#ff7050' : '#5a2a22';
      ctx.beginPath();
      ctx.arc(x, y, cellPx * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of s.flares ?? []) {
      const t = Math.min(1, f.age / 0.6);
      const p = f.from.map((v, i) => v + (f.to[i] - v) * t);
      const [x, y] = screen(p);
      const r = cellPx * (0.3 + 1.2 * Math.max(0, 1 - Math.abs(f.age - 1) / 3));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,240,200,0.9)');
      g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // A strong portal pull vignettes the edges.
    if (s.portalPull > 0.05) {
      const w = canvas.width, h = canvas.height;
      const g = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.max(w, h) * 0.7);
      g.addColorStop(0, 'rgba(60,20,90,0)');
      g.addColorStop(1, `rgba(60,20,90,${Math.min(0.6, s.portalPull * 0.5)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // The portal sensor (game.js #sensor) aims through a 3D camera; here it is
  // replaced by an arrow at the screen edge toward the nearest portal, shown
  // whenever the game shows its sensor.
  function drawPortalArrow(s, cx, cy, screen, w, h) {
    const sensor = document.getElementById('sensor');
    if (!sensor || sensor.hidden) return;
    let best = null;
    for (const p of s.world.portals()) {
      if (p.axis === last?.axes.d[0]) continue;
      const d = Math.hypot(...p.point.map((v, i) => v - s.pos[i]));
      if (!best || d < best.d) best = {p, d};
    }
    if (!best) return;
    const [x, y] = screen(best.p.point);
    const m = 40 * dpr, r = best.p.radius * (last?.cellPx ?? 0);
    // Any of its ring on screen: no arrow (it would sit on the portal).
    if (x + r > m && x - r < w - m && y + r > m && y - r < h - m) return;
    const a = Math.atan2(y - cy, x - cx);
    const k = Math.min((w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (h / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    const ex = cx + Math.cos(a) * k, ey = cy + Math.sin(a) * k;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(159,240,200,0.9)';
    ctx.beginPath();
    ctx.moveTo(12 * dpr, 0); ctx.lineTo(-8 * dpr, -9 * dpr); ctx.lineTo(-8 * dpr, 9 * dpr);
    ctx.fill();
    ctx.restore();
  }

  // The view switch's label: cells across the short side, not a lens angle.
  render.lensLabel = alpha => Math.round(spanOf(alpha)) + '칸';
  // The drag stick (§5): a press on the map sets its centre; leaning away
  // steers the machine toward the lean, harder the further it goes. A
  // second finger (pinch zoom) lets it go.
  let grip = null;
  const fingers = new Set();
  canvas.addEventListener('pointerdown', e => {
    fingers.add(e.pointerId);
    grip = fingers.size === 1 ? {id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY} : null;
  });
  canvas.addEventListener('pointermove', e => {
    if (grip?.id === e.pointerId) { grip.x = e.clientX; grip.y = e.clientY; }
  });
  const letGo = e => { fingers.delete(e.pointerId); if (grip?.id === e.pointerId) grip = null; };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);
  window.addEventListener('blur', () => { fingers.clear(); grip = null; });
  // The lean as [x, y up, 0–1 strength], or null inside the dead zone.
  function stickLean() {
    const vx = grip.x - grip.x0, vy = grip.y0 - grip.y, n = Math.hypot(vx, vy);
    if (n < stick.dead) return null;
    return [vx / n, vy / n, Math.min(1, (n - stick.dead) / (stick.radius - stick.dead))];
  }
  function drawStick() {
    if (!grip) return;
    const box = canvas.getBoundingClientRect();
    const k = canvas.width / (box.width || 1);
    const x0 = (grip.x0 - box.left) * k, y0 = (grip.y0 - box.top) * k, r = stick.radius * k;
    const vx = grip.x - grip.x0, vy = grip.y - grip.y0, n = Math.hypot(vx, vy);
    const reach = Math.min(n, stick.radius) / (n || 1);
    const kx = x0 + vx * reach * k, ky = y0 + vy * reach * k;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(10,14,16,0.35)';
    ctx.strokeStyle = 'rgba(159,240,200,0.55)';
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // The dead zone, and the knob under the finger.
    ctx.beginPath();
    ctx.arc(x0, y0, stick.dead * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(159,240,200,0.8)';
    ctx.beginPath();
    ctx.arc(kx, ky, 18 * k, 0, Math.PI * 2);
    ctx.fill();
    // An arrow on the rim where the machine is being turned to.
    if (n >= stick.dead) {
      const a = Math.atan2(vy, vx);
      ctx.translate(x0 + Math.cos(a) * (r + 30 * k), y0 + Math.sin(a) * (r + 30 * k));
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(10 * k, 0); ctx.lineTo(-6 * k, -8 * k); ctx.lineTo(-6 * k, 8 * k);
      ctx.fill();
    }
    ctx.restore();
  }
  // The velocity across the map only brings the hull back to it.
  render.constrain = (pos, velocity) => {
    if (!side || plane0 === null) return velocity;
    const di = sliceAxes(0, side).d[0];
    const out = velocity.slice();
    out[di] = Math.max(-2, Math.min(2, (plane0 - pos[di]) * 4));
    return out;
  };
  // A drag reaches here reversed, as the 3D view takes it (game.js: dragging
  // right turns the view left); in 2D the machine heads the way the finger
  // goes, so the sideways part is turned back.
  render.steer = (yaw, pitch, dx, dy, source) => {
    if (!side) pickSide(yaw, null);
    // With the stick held the drag's own turning is left out: the stick
    // steers once a frame, with the arrow keys' call.
    if (grip) {
      if (source === 'drag') return [yaw, pitch];
      const t = performance.now(), dt = Math.min(0.1, (t - (grip.at ?? t)) / 1000);
      grip.at = t;
      const lean = stickLean();
      if (lean) {
        let next;
        [next, pitch, facing] = steerToward(side, yaw, pitch, lean[0], lean[1], stick.rate * lean[2] * dt, facing);
        yaw = next;
      }
    }
    if (source === 'drag') dx = -dx;
    let next;
    [next, pitch, facing] = steerSide(side, yaw, pitch, dx, dy, facing);
    return [next, pitch];
  };
  // The map's plane, for the world (game.js world.setFlat): portals and
  // loose items count as on it.
  render.flat = () => (side && plane0 !== null ? {axis: sliceAxes(0, side).d[0], at: plane0} : null);
  // A world point as the HUD wants it (game.js showResonance): x and y in
  // −1…1 across the canvas, z ≤ 1 (a slice has nothing behind the camera).
  render.project = p => {
    if (!last) return [0, 0, 0];
    const [a, b] = toSlice(p, last.pos, last.axes);
    return [2 * a * last.cellPx / last.w, 2 * b * last.cellPx / last.h, 0];
  };
  return render;
}

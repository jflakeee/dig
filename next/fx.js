// Short pixel effects for game events: a block mined, a hit on the hull, a
// portal entered and left, a piece dropped, a piece picked up, a mineral
// blast. game.js queues them; the 3D overlay (view3d.js) and the 2D map (view2d.js) both draw them
// with drawFx through their own projection. Effects only look; nothing here
// touches the game state. Reduced motion keeps a still flash or label only.

// Seconds each kind lasts.
export const fxLife = {mine: 0.45, hit: 0.4, portalIn: 0.5, portalOut: 0.7, drop: 0.35, pickup: 0.5, blast: 0.8};
// At most this many effects at once; the oldest give way.
export const fxMax = 48;

export function createFx(max = fxMax) {
  let list = [];
  return {
    add(kind, at, extra = {}) {
      if (!fxLife[kind]) return;
      list.push({kind, at, ...extra});
      if (list.length > max) list.splice(0, list.length - max);
    },
    // The effects still running at `now`; finished ones are dropped.
    live(now) {
      list = list.filter(e => now >= e.at && now - e.at < fxLife[e.kind]);
      return list;
    },
    clear() { list = []; },
  };
}

// 0 at the start of an effect, 1 at its end.
export const lifeOf = (e, now) => Math.max(0, Math.min(1, (now - e.at) / fxLife[e.kind]));

function hash(a, b, c) {
  let h = Math.imul(a + 1, 0x85ebca6b) ^ Math.imul(b + 7, 0xc2b2ae35) ^ Math.imul(c + 13, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
// A fixed direction on the sphere for chip i of effect `seed`.
function direction(seed, i) {
  const u = hash(seed, i, 1) * 2 - 1, a = hash(seed, i, 2) * Math.PI * 2, r = Math.sqrt(1 - u * u);
  return [r * Math.cos(a), u, r * Math.sin(a)];
}

// Chips thrown from a mined block: world points at `now`, each with a share
// of the effect's colours (spark = a bright one). The pull bends them.
export function chips(e, now, n = 7) {
  const t = (now - e.at), seed = e.seed ?? 0, g = e.pull ?? [0, 0, 0];
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = direction(seed, i), v = 1.2 + 1.4 * hash(seed, i, 3);
    out.push({point: e.point.map((p, k) => p + d[k] * v * t + 0.5 * g[k] * t * t), spark: i >= n - 2});
  }
  return out;
}

// A picked-up piece flies to the hull along a short arc in the first 60%.
export const flight = 0.6;
export function flyPoint(e, now, hull) {
  const t = Math.min(1, lifeOf(e, now) / flight), ease = t * t * (3 - 2 * t);
  return e.point.map((p, k) => p + (hull[k] - p) * ease + (k === 1 ? Math.sin(Math.PI * t) * 0.5 : 0));
}

// The four quarters of a mined cell on the 2D map: offsets in cells from its
// centre at `now`, thrown apart and falling down the screen.
export function shards(e, now) {
  const t = now - e.at, seed = e.seed ?? 0, out = [];
  for (let i = 0; i < 4; i++) {
    const qx = i % 2 ? 0.25 : -0.25, qy = i < 2 ? 0.25 : -0.25;
    const v = 1.4 + 1.2 * hash(seed, i, 7);
    out.push([qx + qx * v * 4 * t, qy + qy * v * 4 * t - 6 * t * t]);
  }
  return out;
}

const rgb = (c, a) => 'rgba(' + c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',') + ',' + a.toFixed(3) + ')';
const square = (ctx, x, y, s) => ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s));

// Draws every live effect. `project` turns a world point into screen pixels
// (or null; a third value is how far it lies off the 2D map's plane); `px` is
// the size of one effect pixel; view = {w, h, cx, cy, hull, reduced,
// portal: [r,g,b], cell}. `cell` (pixels per block, the 2D map only) sizes
// the effects by the blocks they come from: a mined cell breaks into its
// quarters, and the portal and blast rings are measured in blocks round the
// machine instead of across the screen.
export function drawFx(ctx, list, now, project, px, view) {
  if (!list.length) return;
  const {w, h, cx, cy, hull, reduced, cell} = view;
  const portal = view.portal ?? [190, 150, 255];
  // On the map, a block mined or a piece more than this far off the plane is out of sight.
  const onMap = at => at && !(cell && Math.abs(at[2] ?? 0) > 1.5);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (const e of list) {
    const life = lifeOf(e, now), fade = 1 - life, tint = e.tint ?? [200, 180, 150];
    if (e.kind === 'mine') {
      const at = project(e.point);
      if (!onMap(at)) continue;
      if (cell) {
        // The cell's four quarters fly apart and fall under a white flash.
        if (!reduced) {
          ctx.fillStyle = rgb(tint, Math.min(1, fade * 1.5));
          for (const [a, b] of shards(e, now)) square(ctx, at[0] + a * cell, at[1] - b * cell, cell * 0.42 * (0.4 + 0.6 * fade));
        }
        if (life < 0.3) {
          ctx.fillStyle = rgb([255, 246, 225], 0.8 * (1 - life / 0.3));
          square(ctx, at[0], at[1], cell);
        }
        if (reduced) continue;
        for (const c of chips(e, now)) {
          const p = project(c.point);
          if (!p) continue;
          ctx.fillStyle = c.spark ? rgb([255, 225, 150], fade) : rgb(tint, Math.min(1, fade * 1.4));
          square(ctx, p[0], p[1], Math.max(px, cell * (c.spark ? 0.08 : 0.13)));
        }
        continue;
      }
      // A white flash where the block was, the first quarter of the effect.
      if (life < 0.25) {
        ctx.fillStyle = rgb([255, 246, 225], 0.85 * (1 - life / 0.25));
        square(ctx, at[0], at[1], px * 5);
      }
      if (reduced) continue;
      for (const c of chips(e, now)) {
        const p = project(c.point);
        if (!p) continue;
        ctx.fillStyle = c.spark ? rgb([255, 225, 150], fade) : rgb(tint, Math.min(1, fade * 1.4));
        square(ctx, p[0], p[1], px * (c.spark ? 1 : 2));
      }
    } else if (e.kind === 'hit' || e.kind === 'blast') {
      const blast = e.kind === 'blast';
      const power = blast ? 1 : Math.max(0.2, Math.min(1, e.power ?? 0.5));
      // The edges flash red in proportion to the loss.
      const edge = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.hypot(w, h) * 0.55);
      edge.addColorStop(0, 'rgba(255,40,30,0)');
      edge.addColorStop(1, 'rgba(255,40,30,' + (0.45 * power * fade).toFixed(3) + ')');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      const at = e.point && project(e.point);
      if (!at) continue;
      const unit = cell ?? px * 6;
      if (blast && life < 0.2) {
        // A blast lights its middle for a moment, even with reduced motion.
        ctx.fillStyle = rgb([255, 236, 190], 0.9 * (1 - life / 0.2));
        square(ctx, at[0], at[1], unit * 2);
      }
      if (reduced) continue;
      if (cell || blast) {
        // A ring of pixels spreading from where it struck.
        const r = unit * (blast ? 3.5 : 1.4) * Math.sqrt(life), n = blast ? 28 : 16;
        ctx.fillStyle = rgb(blast ? [255, 170, 80] : [255, 220, 170], 0.8 * fade);
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          square(ctx, at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, Math.max(px, unit * 0.1));
        }
      }
      const sparks = blast ? 14 : 8, size = cell ? Math.max(px, cell * 0.1) * 0.8 : px;
      for (let i = 0; i < sparks; i++) {
        const a = i / sparks * Math.PI * 2 + hash(e.seed ?? 0, i, 4);
        const r = (cell ? cell * 0.3 : px * 2) * (1 + 5 * life * (blast ? 1.6 : 1)) * (0.6 + power);
        ctx.fillStyle = i % 2 ? rgb([255, 242, 192], fade) : rgb([255, 150, 70], fade);
        square(ctx, at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, size * (i % 2 ? 1.5 : 2));
      }
    } else if (e.kind === 'portalIn') {
      if (reduced) continue;
      if (cell) {
        // On the map: pixels spiral into the machine from a few blocks out.
        ctx.fillStyle = rgb(portal, 0.5 + 0.5 * life);
        for (let i = 0; i < 24; i++) {
          const r = cell * 3.2 * (1 - life) * (0.55 + 0.45 * hash(e.seed ?? 0, i, 6));
          const a = i / 24 * Math.PI * 2 + life * 5;
          square(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(px, cell * 0.12));
        }
        continue;
      }
      // Streaks drawn in toward the middle of the view.
      const R = Math.hypot(w, h) * 0.55;
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2 + hash(e.seed ?? 0, i, 5) * 0.3;
        const r0 = R * (1 - life) * (0.7 + 0.3 * hash(e.seed ?? 0, i, 6)), r1 = r0 * 0.55;
        ctx.strokeStyle = rgb(portal, 0.7 * (0.4 + 0.6 * life));
        ctx.lineWidth = Math.max(1, px);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    } else if (e.kind === 'portalOut') {
      // A short flash, then a ring of pixels spreading from the machine.
      if (life < 0.15) {
        ctx.fillStyle = rgb([255, 255, 255], 0.35 * (1 - life / 0.15));
        ctx.fillRect(0, 0, w, h);
      }
      if (reduced) continue;
      const r = (cell ? cell * 5 : Math.min(w, h) * 0.65) * Math.sqrt(life);
      ctx.fillStyle = rgb(portal, 0.9 * fade);
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * Math.PI * 2;
        square(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, cell ? Math.max(px, cell * 0.14) : px * 2);
      }
    } else if (e.kind === 'drop') {
      // A flung piece is followed while it pops in.
      const at = project(e.item?.point ?? e.point);
      if (!onMap(at)) continue;
      // The piece pops in brighter and larger, settling to its own size.
      ctx.fillStyle = rgb(tint.map(v => v + 60 * fade), fade);
      square(ctx, at[0], at[1], cell ? cell * (0.3 + 0.4 * fade) : px * (2 + 3 * fade));
      if (reduced) continue;
      const r = cell ? cell * (0.3 + 0.9 * life) : px * (1 + 6 * life);
      ctx.fillStyle = rgb([222, 207, 174], 0.7 * fade);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        square(ctx, at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, cell ? Math.max(px, cell * 0.1) : px);
      }
    } else if (e.kind === 'pickup') {
      // Sizes in blocks on the map, in effect pixels from inside.
      const unit = cell ? cell / 5 : px;
      const t = life / flight;
      if (!reduced && t < 1) {
        const p = project(flyPoint(e, now, hull));
        if (p) {
          ctx.fillStyle = rgb(tint, 1);
          square(ctx, p[0], p[1], unit * (3 - 1.5 * t));
        }
        continue;
      }
      // Arrived: a twinkle round the hull and the count rising over it.
      const after = reduced ? life : (life - flight) / (1 - flight);
      const at = project(hull) ?? [cx, cy];
      if (!reduced) {
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2 + after * 2, r = unit * (3 + 5 * after);
          ctx.fillStyle = rgb([255, 250, 220], 1 - after);
          square(ctx, at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, unit);
        }
      }
      ctx.font = 'bold ' + Math.round(Math.max(px * 5, unit * 3)) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = rgb(tint.map(v => v + 50), 1 - after);
      ctx.fillText('+' + (e.count ?? 1), at[0], at[1] - unit * (6 + (reduced ? 0 : 6 * after)));
    }
  }
  ctx.restore();
}

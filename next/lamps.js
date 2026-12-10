// Extra lamps the "조명 추가" upgrade adds, one per level, in this order:
// the eight around the view (left, right, up, down, then the diagonals),
// then back. With all nine and the work lamp ahead, no direction is left
// dark, and each one is needed (tests/unified-lamps.test.mjs).
// Directions are in the view's frame: [right, up, forward].
export const lampDirections = [
  ['좌', [-1, 0, 0]], ['우', [1, 0, 0]], ['상', [0, 1, 0]], ['하', [0, -1, 0]],
  ['좌상', [-1, 1, 0]], ['우상', [1, 1, 0]], ['우하', [1, -1, 0]], ['좌하', [-1, -1, 0]],
  ['후', [0, 0, -1]],
].map(([label, v]) => ({label, dir: v.map(n => n / Math.hypot(...v))}));
export const maxLamps = lampDirections.length;
// Cone half-angles in radians: the work lamp ahead and each added lamp.
export const workAngle = 0.75;
export const lampAngle = 0.95;
// Few fitted lamps sweep with the orbit and leave tunnel walls dark between
// them, so each cone widens until four are fitted (docs/dig-sphere-mounts.md §8).
export const sweepAngle = lit => lampAngle + 0.3 * Math.max(0, 4 - Math.max(1, lit)) / 3;
// The lamps lit at an upgrade level, as world directions from the view's axes.
export function lampWorld(count, right, up, forward) {
  return lampDirections.slice(0, Math.max(0, Math.min(maxLamps, count))).map(({dir: [r, u, f]}) =>
    [0, 1, 2].map(i => right[i] * r + up[i] * u + forward[i] * f));
}
// Share of directions (view frame) no lamp reaches, sampled evenly over the sphere.
export function darkShare(count, samples = 4000) {
  const lit = lampDirections.slice(0, Math.max(0, Math.min(maxLamps, count))).map(l => l.dir);
  let dark = 0;
  for (let i = 0; i < samples; i++) {
    const z = 1 - 2 * (i + 0.5) / samples, r = Math.sqrt(1 - z * z), a = i * 2.399963;
    const v = [r * Math.cos(a), r * Math.sin(a), z];
    const inside = (d, angle) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2] >= Math.cos(angle);
    if (!inside([0, 0, 1], workAngle) && !lit.some(d => inside(d, lampAngle))) dark++;
  }
  return dark / samples;
}

// Lamp brightness (upgrade "조명 밝기"): every level makes the lamps brighter
// and reach 5 m further, thins the dust and raises a soft fill light. At the
// top level the light reaches past the far corner of a 32-cell chunk from
// anywhere in it, and the fill lights the whole chunk; there it stops.
export const glowMax = 8;
export const chunkDiagonal = 32 * Math.sqrt(3);
export function glowLight(level) {
  const g = Math.max(0, Math.min(glowMax, level ?? 0)), k = g / glowMax;
  return {
    intensity: 1 + 0.05 * g,     // lamp intensity factor: little, so near rock never washes out
    distance: 5 * g,             // metres added to every lamp's reach
    fill: 0.02 + 0.3 * k * k,    // ambient fill, from the old faint 0.02
    fog: 1 - 0.07 * g,           // dust density factor
  };
}

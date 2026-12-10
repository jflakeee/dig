import { roll } from './roll.js';
// The black hole beneath the heap (docs/dig-black-hole.md). All numbers are trial values.
export const voidLayer = 'black_hole';
export const voidTopic = 'portal_tuning_void';
// Depth in chunks toward the singularity: the event horizon, then the singularity.
export const horizon = 3;
export const singularity = 6;
export const isVoid = id => id === voidLayer;
// One of six directions, fixed by the world seed, leads in.
export function voidAxis(seed) {
  const face = Math.floor(roll(seed, 'void-axis') * 6);
  return {axis: Math.floor(face / 2), sign: face % 2 ? 1 : -1};
}
// Chunks inward from the arrival chunk (the origin); outward or aside is 0.
export function voidDepth(seed, chunk) {
  const {axis, sign} = voidAxis(seed);
  return Math.min(singularity, Math.max(0, sign * chunk[axis]));
}
export const validDeepest = n => Number.isInteger(n) && n >= 0 && n <= singularity;
// Outside time runs this many times faster while in the black hole (§4).
export const dilation = 10;
export const timeScale = layer => isVoid(layer) ? dilation : 1;
// Hull loss per second from tidal stretch: the bigger the body, the worse.
// Linear in the body's scale, which counts growth and hull upgrades: with the
// square, an ordinary ×4 body lost 3%/s at depth 6 and broke before the
// singularity (2026-12-10). Now ×4 at depth 6 is 0.8%/s.
export const tide = (scale, depth) => 0.05 * scale * (1 + depth / 2);
// Pure chunks: the chance times 1 + depth; the singularity is all pure.
export const pureBoost = depth => 1 + depth;
// A rare element capsule per block, one not yet in the element log.
export const capsuleChance = depth => depth / 600;
// Times the singularity was reached; turning back there keeps the cargo (§5).
export const validReached = n => Number.isSafeInteger(n) && n >= 0;
export const bounceCondition = 0.7;

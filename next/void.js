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

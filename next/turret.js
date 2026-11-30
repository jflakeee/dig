// Animation curves for the remote devices on the machine. Render only: none
// of this changes what a device hits or when it is saved.
const clamp01 = t => Math.max(0, Math.min(1, t));
const easeOutCubic = t => 1 - (1 - t) ** 3;
const easeOutBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
// Seconds a missile flies from the pod to its target before it hits.
export const flightSeconds = 0.4;
// Seconds a bomb takes to fall from the hatch to where it rests.
export const dropSeconds = 0.3;
// Mounting, progress 0 → 1: the module rises out of the hull (first 60%),
// unfolds its barrel from upright to forward with a small overshoot (last 60%)
// and blinks until it is ready.
export function mountPose(progress) {
  const p = clamp01(progress);
  return {
    rise: easeOutCubic(clamp01(p / 0.6)),
    unfold: p <= 0.4 ? 0 : easeOutBack(clamp01((p - 0.4) / 0.6)),
    blink: p < 1 ? Math.floor(p * 14) % 2 : 0,
    ready: p >= 1,
  };
}
// The barrel kicks back over 50 ms after a shot and settles again.
export function recoil(since) {
  if (!(since >= 0)) return 0;
  return since < 0.05 ? since / 0.05 : Math.exp(-(since - 0.05) * 14);
}
// The muzzle flash, brightest at the shot and gone after 90 ms.
export const flash = since => since >= 0 && since < 0.09 ? 1 - since / 0.09 : 0;
// A missile's place at flight share t: a raised arc from `from` to `to`
// that lifts along `up` by `lift` at mid flight.
export function missilePoint(from, to, t, up, lift) {
  const k = clamp01(t), arc = 4 * k * (1 - k) * lift;
  return from.map((v, i) => v + (to[i] - v) * k + up[i] * arc);
}
// A dropped bomb falls from the hatch to its resting point, quicker as it goes.
export function bombPoint(hatch, rest, since) {
  const k = clamp01(since / dropSeconds) ** 2;
  return hatch.map((v, i) => v + (rest[i] - v) * k);
}

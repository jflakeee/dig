// Mount points on the sphere body (docs/dig-sphere-mounts.md §2): spread
// evenly over the whole surface, more as the body grows. Directions are in
// the machine's frame [right, up, forward]; index 0 sits nearest straight
// ahead and the rest run front to back. Trial values.
export const maxMounts = 64;
// `bonus`: extra mounts from the body upgrade's milestones (next/upgrades.js).
export const mountCount = (scale, bonus = 0) => Math.min(maxMounts, Math.max(6, Math.floor(6 + 4 * (scale * scale - 1) + 1e-9) + bonus));
const golden = Math.PI * (3 - Math.sqrt(5));
export function mountDirections(n) {
  return Array.from({length: n}, (_, i) => {
    const f = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - f * f)), a = i * golden;
    return [r * Math.cos(a), r * Math.sin(a), f];
  });
}
// A mount direction turned by `angle` about the forward axis: the ring of
// fitted pieces circles the body.
export const orbitAbout = ([x, y, z], angle) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), z];
// Machine frame to world.
export const toWorld = ([x, y, z], right, up, forward) => [0, 1, 2].map(i => right[i] * x + up[i] * y + forward[i] * z);
// Motion on the orbit (docs/dig-sphere-mounts.md §3, stage 4), in the
// machine frame. `share` 0 leaves a direction where it is; 1 moves it into
// the front (drills while cutting) or back (the dropper as it drops)
// hemisphere, keeping its side, so the ring still reads as a ring.
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
function toward(dir, share, sign) {
  if (!(share > 0)) return dir;
  const [x, y, z] = dir;
  const target = unit([x * 0.6, y * 0.6, sign * (Math.abs(z) + 1)]);
  return unit(dir.map((v, i) => v + (target[i] - v) * Math.min(1, share)));
}
export const gatherForward = (dir, share) => toward(dir, share, 1);
export const gatherBack = (dir, share) => toward(dir, share, -1);
// How far the dropper swings back: quickly at the drop, easing back over a second.
export const dropSwing = since => since >= 0 && since < 1.2 ? (since < 0.15 ? since / 0.15 : 1 - (since - 0.15) / 1.05) : 0;

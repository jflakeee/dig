// Mount points on the sphere body (docs/dig-sphere-mounts.md §2): spread
// evenly over the whole surface, more as the body grows. Directions are in
// the machine's frame [right, up, forward]; index 0 sits nearest straight
// ahead and the rest run front to back. Trial values.
export const maxMounts = 64;
export const mountCount = scale => Math.min(maxMounts, Math.max(6, Math.floor(6 + 4 * (scale * scale - 1) + 1e-9)));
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

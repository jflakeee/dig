// Remote destruction devices that fire by themselves (docs/dig-survivor-loop.md §2).
// The machine keeps mining forward; these pick off blocks around it, mineral
// blocks first, nearest first. What they break beyond the collector's reach
// stays where it fell. All numbers are trial values.
export const devices = {
  mining_laser: {slot: 'weapon', range: 6, period: 1.5, energy: 2, pierce: 3},
  micro_missile: {slot: 'weapon', range: 10, period: 4, energy: 4, radius: 1.5},
  time_bomb: {slot: 'dropper', period: 8, energy: 5, fuse: 3, radius: 2.5},
  // A flare breaks nothing: shot ahead and a little up, it hangs where it
  // stops and lights the rock around it for `life` seconds.
  flare: {slot: 'flare', range: 12, period: 10, energy: 3, life: 8, flight: 0.6},
};
export const deviceIds = Object.keys(devices);
// The best target among exposed cells ([x, y, z, ...] flat): within range of
// `pos` but beyond `near` (what the drills reach anyway), a mineral block
// before plain rock, then the nearest.
export function pickTarget(cells, pos, range, near, isMineral) {
  let best = null, bestKey = Infinity;
  for (let i = 0; i < cells.length; i += 3) {
    const c = [cells[i], cells[i + 1], cells[i + 2]];
    const d = Math.hypot(c[0] + 0.5 - pos[0], c[1] + 0.5 - pos[1], c[2] + 0.5 - pos[2]);
    if (d > range || d <= near) continue;
    const key = (isMineral(...c) ? 0 : 1000) + d;
    if (key < bestKey) { bestKey = key; best = c; }
  }
  return best;
}
// The laser burns from the machine through the target: the first `count`
// solid cells along that line, starting at the target.
export function laserCells(solid, pos, target, count, range) {
  const to = target.map(v => v + 0.5), dir = to.map((v, i) => v - pos[i]);
  const length = Math.hypot(...dir) || 1;
  const step = dir.map(v => v / length * 0.25);
  const out = [], seen = new Set();
  for (let t = 0, p = to.slice(); t < range + 3 && out.length < count; t += 0.25, p = p.map((v, i) => v + step[i])) {
    const cell = p.map(Math.floor), key = cell.join();
    if (seen.has(key)) continue;
    seen.add(key);
    if (solid(...cell)) out.push(cell);
  }
  return out;
}
// Every solid cell whose centre lies within `radius` of `center`.
export function blastCells(solid, center, radius) {
  const out = [], r = Math.ceil(radius);
  const [cx, cy, cz] = center.map(Math.floor);
  for (let x = cx - r; x <= cx + r; x++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let z = cz - r; z <= cz + r; z++)
        if (Math.hypot(x + 0.5 - center[0], y + 0.5 - center[1], z + 0.5 - center[2]) <= radius && solid(x, y, z)) out.push([x, y, z]);
  return out;
}

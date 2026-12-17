// Drill layout (docs/dig-survivor-loop.md §5): where the extra drills sit and
// in what shape they cut. Research unlocks the choices; the number of blocks a
// stroke cuts never changes, only which ones. The block that stops the machine
// is always cut first, so it never stalls.
export const layoutDirs = {front: '전방', side: '전방+측면', back: '전방+후방'};
export const layoutShapes = {line: '일렬', ring: '고리', cross: '십자'};
export const freshLayout = () => ({dir: 'front', shape: 'line'});
export const validLayout = l => !!l && !!layoutDirs[l.dir] && !!layoutShapes[l.shape] && Object.keys(l).length === 2;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Where else the drills reach for the chosen direction: beside the body, or behind it.
export function layoutProbes(pos, d, right, body, dir) {
  const at = (v, k) => pos.map((p, i) => p + v[i] * k);
  if (dir === 'side') return [at(right, body * 0.9), at(right.map(v => -v), body * 0.9)];
  if (dir === 'back') return [at(d, -body * 0.9)];
  return [];
}
// How far the reach upgrade lets the drills cut, from the body's centre: as
// far as the forward probe reaches, and as far to the sides, so a block
// beside the hull is cut before it snags the moving machine.
export const reachDistance = (body, probe, extra) => probe + extra + 0.8 * body;
// Blocks within reach that are not behind the body (ahead and beside it).
export const notBehind = (cells, pos, d, body) =>
  cells.filter(c => dot(c.map((v, i) => v + 0.5 - pos[i]), d) >= -0.3 * body);
// How many reach cells are kept between scans: two strokes, at most a full cut.
export const reachKeep = perStroke => Math.min(512, 2 * perStroke);
// The n cells whose centres lie nearest the point, nearest first.
export const nearestCells = (cells, point, n) => cells
  .map(c => [c, c.reduce((sum, v, i) => sum + (v + 0.5 - point[i]) ** 2, 0)])
  .sort((a, b) => a[1] - b[1]).slice(0, n).map(([c]) => c);
// Cells without repeats, first one kept (a Set, not a pairwise search).
export const uniqueCells = cells => {
  const seen = new Set();
  return cells.filter(c => { const k = c.join(); if (seen.has(k)) return false; seen.add(k); return true; });
};
// The cut order: the stopping block, then by shape. Line goes deep along the
// heading; ring takes the blocks beside the body first, widening the tunnel;
// cross favours the four arms up, down, left and right.
export function orderCells(cells, first, pos, d, right, up, shape) {
  const rel = c => c.map((v, i) => v + 0.5 - pos[i]);
  const score = c => {
    const r = rel(c), along = dot(r, d), dist = Math.hypot(...r);
    if (shape === 'ring') return Math.abs(along) + 0.1 * dist;
    if (shape === 'cross') return Math.min(Math.abs(dot(r, right)), Math.abs(dot(r, up))) + 0.1 * dist;
    return dist - 0.5 * along;
  };
  const key = c => c.join();
  const rest = cells.filter(c => key(c) !== key(first)).sort((a, b) => score(a) - score(b));
  return [first, ...rest];
}

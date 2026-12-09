// Resonant veins (reports/인크리멘털 게임 설계 원칙.md, 8순위): now and then a
// block off the machine's path rings for 13 seconds. Breaking it then, by
// drill or remote device, pays a lump of its mineral; missing it costs
// nothing. Cookie Clicker's golden cookie, placed where a machine that never
// stops or reverses can still turn to it. Trial values.
import { roll } from './roll.js';
import { picked, ringBonus, heavyRing } from './echo-tree.js';
export const resonanceSeconds = 13;
// The gap from one window's end to the next: 75-210 s of game time.
export const resonanceGap = (seed, count) => 75 + Math.floor(roll(seed, 'resonance:' + count) * 136);
// Where a window may open: 4-10 m from the machine, 20-60° off its heading.
export const resonanceNear = 4, resonanceFar = 10, resonanceTurn = [20, 60];
export const freshResonance = () => ({count: 0, caught: 0, nextAt: 90, cell: null, until: 0});
// The lump: fifty strokes' worth of the block's mineral.
export const lumpSize = (cut, s = null) => Math.round(50 * Math.max(1, cut) * (picked(s, 'heavy_ring') ? heavyRing : 1));
// The window, longer with the echo tree's long ring.
export const resonanceSecondsOf = s => resonanceSeconds + (picked(s, 'long_ring') ? ringBonus : 0);
// Ordinary rock rings as iron: the lump is always worth turning for.
export const lumpMineral = base => base === 'rock' ? 'iron' : base;
export const resonantNow = (s, t = s?.marketTime ?? 0) => !!s?.resonance?.cell && t <= s.resonance.until;
export const validResonance = r => !!r && typeof r === 'object' && Object.keys(r).length === 5 &&
  ['count', 'caught', 'nextAt', 'until'].every(k => Number.isFinite(r[k]) && r[k] >= 0) &&
  Number.isSafeInteger(r.count) && Number.isSafeInteger(r.caught) && r.caught <= r.count &&
  (r.cell === null || Array.isArray(r.cell) && r.cell.length === 3 && r.cell.every(Number.isSafeInteger));
// A direction off the heading for a new window: `f` the unit forward, `u`
// and `v` two units across it, `a` and `b` two numbers in [0, 1).
export function offPath(f, u, v, a, b) {
  const [lo, hi] = resonanceTurn, tilt = (lo + (hi - lo) * a) * Math.PI / 180, spin = b * 2 * Math.PI;
  return f.map((x, i) => x * Math.cos(tilt) + (u[i] * Math.cos(spin) + v[i] * Math.sin(spin)) * Math.sin(tilt));
}

import { level } from './upgrades.js';
// Cargo train (docs/dig-4d-train-cargo-chunk-transition-detail-20261125.md).
// Every wagon is a sealed spherical machine like the miner itself: cargo
// never spills from it; once full, it simply takes nothing more.
// Mined minerals are the cargo; specimens, finds and elements ride in the
// drone hold and storage and do not count. All numbers are trial values.
export const machineLength = 2;      // metres
export const wagonLength = 3;
export const safeLength = 16;        // one chunk side
// Holds are ten times the first trial values (2026-11-29).
export const baseCapacity = 1200;    // mineral pieces the machine carries
export const wagonCapacity = 1200;   // a wagon holds as much as the machine (2026-11-29)
export const wagonCost = {iron: 3, rock: 10};
export const wagonClearance = 1.2;   // smallest portal radius a wagon passes
export const trainLength = s => machineLength + wagonLength * (s?.wagons?.length ?? 0);
// Upgrades widen the machine's hold and every wagon's.
export const machineRoom = s => baseCapacity + 600 * level(s, 'body');
export const wagonRoom = s => wagonCapacity + 400 * level(s, 'wagon');
export const capacity = s => machineRoom(s) + wagonRoom(s) * (s?.wagons?.length ?? 0);
export const load = s => (s?.rocks ?? 0) + Object.values(s?.minerals ?? {}).reduce((n, k) => n + k, 0);
// Driving speed falls with how full the hold is and how many wagons are towed.
export function speedFactor(s) {
  const fill = Math.min(1, load(s) / capacity(s));
  return Math.max(0.6, 1 - 0.25 * fill - 0.03 * (s?.wagons?.length ?? 0));
}
// How full each car is, front first: the machine's hold, then each wagon in order.
export function carFill(s) {
  let left = load(s);
  return [machineRoom(s), ...(s?.wagons ?? []).map(() => wagonRoom(s))].map(room => {
    const used = Math.min(room, left);
    left -= used;
    return used / room;
  });
}
// Wagons whose rear end lies more than 16 m behind the machine's front.
export function wagonsBeyondSafe(s) {
  return (s?.wagons ?? []).filter((_, i) => machineLength + wagonLength * (i + 1) > safeLength);
}
// Each car's state while the train crosses a chunk boundary, front first:
// 'passed' once its rear end is over, 'lost' when it lies past the 16 m safe
// length (left in the collapsing chunk), otherwise 'pending'. `traveled` is
// metres driven since the machine's front crossed.
export function crossingCars(s, traveled) {
  const wagons = s?.wagons?.length ?? 0;
  return Array.from({length: wagons + 1}, (_, i) => {
    const rear = machineLength + wagonLength * i;
    if (i && rear > safeLength) return 'lost';
    return traveled >= rear ? 'passed' : 'pending';
  });
}
// Wagons in lava (docs/dig-portal-gravity-lava.md §4): each wagon follows the
// machine's path; one that stays in molten rock this long melts with its cargo.
export const wagonMeltSeconds = 3;
export const wagonRadius = 0.9;
// How big a wagon looks: its hold's floor area grows with the room, so the
// cargo-hold upgrade shows as a wider car (capped short of touching the next).
export const wagonLookRadius = s => wagonRadius * Math.min(2.6, Math.sqrt(wagonRoom(s) / wagonCapacity));
// How far behind the machine's centre each wagon's centre lies, front first.
// Each wagon's centre behind the machine's, in metres.
export const wagonOffsets = s => (s?.wagons ?? []).map((_, i) => machineLength / 2 + wagonLength * (i + 0.5));
// Points `distances` back along a path of points (newest first), in the
// path's own units (cells; wagon offsets are metres, twice as many cells);
// null past its end.
export function pointsBack(path, distances) {
  return distances.map(d => {
    for (let i = 1; i < path.length; i++) {
      const step = Math.hypot(...path[i].map((v, j) => v - path[i - 1][j]));
      if (d <= step) return path[i - 1].map((v, j) => v + (path[i][j] - v) * (step ? d / step : 0));
      d -= step;
    }
    return null;
  });
}
// The cargo a wagon holds now: the hold fills front first.
export function wagonLoad(s, index) {
  return Math.max(0, Math.min(wagonRoom(s), load(s) - machineRoom(s) - wagonRoom(s) * index));
}

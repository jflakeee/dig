import { roll } from './roll.js';
import { mineralIds } from './minerals.js';
// New worlds (docs/dig-creation.md §4). All numbers are trial values.
// Each law is picked again for another level, up to its cap; the levels add
// up over every new world.
export const laws = {
  favored: {label: '가장 많이 가진 광물이 흔해짐', cap: 2, effect: n => '블록마다 ' + 5 * n + '% 확률로 그 광물'},
  portals: {label: '포탈 빈도', cap: 2, effect: n => '무작위 포탈 ×' + 1.5 ** n},
  cut: {label: '기본 절삭', cap: 2, effect: n => '절삭량 ×' + 1.5 ** n},
  pure: {label: '순물질', cap: 2, effect: n => '순물질 청크 ×' + 2 ** n},
  slow: {label: '느린 바깥', cap: 1, effect: () => '어디서나 시장 시간 ×2 (블랙홀은 ×10)'},
};
export const lawIds = Object.keys(laws);
export const freshUniverse = () => ({count: 0, laws: {}, favored: null, kept: [], raised: {}, rerolls: 0});
// Spending the universe currency (docs/dig-creation.md §4-4): one universe
// keeps one study through every later new world. Keys are 't:<topic>' and
// 'a:<automation>'. The count's own bonuses are not reduced by spending.
export const keptOk = k => typeof k === 'string' && /^[ta]:\w{1,40}$/.test(k);
// One universe also raises a law's cap by one (at most `raiseMax` times a law)
// or draws the next new world's offer again.
export const raiseMax = 2;
export const lawCap = (u, id) => laws[id].cap + (u?.raised?.[id] ?? 0);
export const universeLeft = u => (u?.count ?? 0) - (u?.kept?.length ?? 0) -
  Object.values(u?.raised ?? {}).reduce((n, k) => n + k, 0) - (u?.rerolls ?? 0);
export const validUniverse = u => !!u && Number.isSafeInteger(u.count) && u.count >= 0 && Object.keys(u).length === 6 &&
  Array.isArray(u.kept) && u.kept.every(keptOk) && new Set(u.kept).size === u.kept.length &&
  !!u.raised && typeof u.raised === 'object' && Object.entries(u.raised).every(([id, n]) => laws[id] && Number.isInteger(n) && n >= 1 && n <= raiseMax) &&
  Number.isSafeInteger(u.rerolls) && u.rerolls >= 0 && universeLeft(u) >= 0 &&
  !!u.laws && typeof u.laws === 'object' && Object.entries(u.laws).every(([id, n]) => laws[id] && Number.isInteger(n) && n >= 1 && n <= lawCap(u, id)) &&
  (u.favored === null || mineralIds.includes(u.favored));
export const lawLevel = (u, id) => u?.laws?.[id] ?? 0;
// Three laws offered for the next new world, fixed by the save's market seed
// and the count; laws at their cap drop out. Two or fewer left: all of them.
export function lawOffer(u, seed) {
  const open = lawIds.filter(id => lawLevel(u, id) < lawCap(u, id));
  if (open.length <= 2) return open;
  const ranked = open.map(id => [id, roll(seed >>> 0, 'laws:' + (u?.count ?? 0) + ':' + (u?.rerolls ? 'r' + u.rerolls + ':' : '') + id)]).sort((a, b) => a[1] - b[1]);
  return ranked.slice(0, 3).map(([id]) => id).sort((a, b) => lawIds.indexOf(a) - lawIds.indexOf(b));
}
export const pickCount = offer => Math.min(2, offer.length);
// What the laws and the count do, for the world and the save.
export const lawsOf = u => ({
  favored: u?.favored && lawLevel(u, 'favored') ? u.favored : null,
  favorChance: 0.05 * lawLevel(u, 'favored'),
  portal: 1.5 ** lawLevel(u, 'portals'),
  pure: 2 ** lawLevel(u, 'pure'),
  time: lawLevel(u, 'slow') ? 2 : 1,
});
// The universe currency: each new world adds cut and sale price.
export const universeCut = u => 1.5 ** lawLevel(u, 'cut') * 1.1 ** (u?.count ?? 0);
export const universeSale = u => 1.05 ** (u?.count ?? 0);
// From the first new world the echo comes easier.
export const echoPower = u => (u?.count ?? 0) >= 1 ? 0.55 : 0.5;

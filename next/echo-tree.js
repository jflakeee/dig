// The echo tree (docs/dig-echo-tree.md): five tiers, each opened by the echo
// in total and never spent; one of two branches a tier, changed only on a
// recast. Trial values.
import { bankCap } from './offline.js';
export const tiers = [
  {at: 1, a: 'quick_start', b: 'seed_money'},
  {at: 3, a: 'long_rest', b: 'big_battery'},
  {at: 5, a: 'long_ring', b: 'heavy_ring'},
  {at: 8, a: 'fast_study', b: 'good_price'},
  {at: 12, a: 'deep_echo', b: 'cheap_upgrade'},
];
export const branches = {
  quick_start: {label: '빠른 출발', effect: '재주조 시작 재료 bore·body +2단계 (상한 12)'},
  seed_money: {label: '종잣돈', effect: '재주조 직후 크레딧 500 × 잔향'},
  long_rest: {label: '긴 휴식', effect: '자리 비움 적립 상한 2시간 → 4시간'},
  big_battery: {label: '큰 전지', effect: '에너지 상한 100 → 130'},
  long_ring: {label: '긴 울림', effect: '공명 지속 13초 → 18초'},
  heavy_ring: {label: '무거운 울림', effect: '공명 덩어리 ×1.5'},
  fast_study: {label: '빠른 연구', effect: '분석·자동화·주제 연구 시간 ×0.5'},
  good_price: {label: '좋은 값', effect: '판매가 +10%'},
  deep_echo: {label: '깊은 메아리', effect: '잔향 1개당 절삭 +5% → +6%'},
  cheap_upgrade: {label: '싼 강화', effect: '강화 비용 −15%'},
};
for (const [i, t] of tiers.entries()) for (const side of ['a', 'b']) Object.assign(branches[t[side]], {tier: i, side});
// Tiers open at `echo` in total.
export const treeOpen = echo => tiers.filter(t => echo >= t.at).length;
export const picked = (s, id) => s?.recast?.tree?.[branches[id].tier] === branches[id].side;
export const validTree = (tree, echo) => Array.isArray(tree) && tree.length <= treeOpen(echo) &&
  tree.every(x => x === 'a' || x === 'b' || x === null);
// Picks as stored: the open tiers only, trailing empties dropped.
export function trimTree(tree, echo) {
  const out = (Array.isArray(tree) ? tree : []).slice(0, treeOpen(echo)).map(x => x === 'a' || x === 'b' ? x : null);
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}
// Effects.
export const longRestCap = 2 * bankCap;
export const bankCapOf = s => picked(s, 'long_rest') ? longRestCap : bankCap;
export const bigBattery = 130;
export const ringBonus = 5, heavyRing = 1.5, studyScale = 0.5, priceBonus = 1.1, deepStep = 0.06, upgradeDiscount = 0.85;
export const seedMoney = 500, kitBonus = 2;
export const studyTime = (s, seconds) => picked(s, 'fast_study') ? seconds * studyScale : seconds;

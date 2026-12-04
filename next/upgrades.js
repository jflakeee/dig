import { maxLamps, glowMax } from './lamps.js';
// Upgrades bought with minerals (docs/dig-upgrades-camera-automation-trade-gamble.md 2).
// The next level costs the base cost times that level; no upgrade has a top
// (docs/dig-genre-mechanics.md §1) except the lamps, which stop once no
// direction is left dark (next/lamps.js). All numbers are trial values.
export const upgrades = {
  body: {label: '기체 확장', max: Infinity, cost: {iron: 4, copper_ore: 2, rock: 10}, effect: '기체 반지름 +20% · 기체 적재 +600 · 한 번에 깎는 블록이 단면적만큼 늘어남'},
  wagon: {label: '화물칸 확장', max: Infinity, cost: {iron: 3, rock: 8}, effect: '화물칸 한 량 적재 +400'},
  drills: {label: '드릴 추가', max: Infinity, cost: {iron: 5, wolframite: 1, rock: 10}, effect: '드릴 +1개'},
  bore: {label: '드릴 확대', max: Infinity, cost: {iron: 3, graphite: 2, rock: 6}, effect: '드릴 크기 +35% · 드릴당 블록 +1'},
  collector: {label: '흡입기 강화', max: Infinity, cost: {copper_ore: 3, nickel_ore: 1, rock: 8}, effect: '드롭 흡입 거리 +1 m'},
  lamps: {label: '조명 추가', max: maxLamps, cost: {quartz: 2, copper_ore: 2, rock: 6}, effect: '보조 조명 +1 (좌·우·상·하 → 좌상·우상·우하·좌하 → 후, 9개면 빈 곳 없음) · 시야 +3칸 (최대 30칸)'},
  glow: {label: '조명 밝기', max: glowMax, cost: {quartz: 3, copper_ore: 2, coal: 4}, effect: '조명 밝기·거리 +5 m · 먼지 옅어짐 (' + glowMax + '단계면 청크 전체가 밝음)'},
  reach: {label: '채굴 사거리', max: Infinity, cost: {iron: 4, graphite: 1, rock: 8}, effect: '드릴이 닿는 거리 +0.5 m · 전진 중에도 앞 블록 채굴'},
};
export const upgradeIds = Object.keys(upgrades);
export const level = (s, id) => s?.upgrades?.[id] ?? 0;
// How far the collector draws in drops, from the machine's centre (docs/dig-survivor-loop.md §1).
export const baseCollectorRange = 2.5;
export const collectorRange = s => baseCollectorRange + level(s, 'collector');
// Cost of the next level, or null at the top. Up to level 10 it is the base
// times the level; past that each level costs 12% more again, so the cost
// keeps ahead of a cut that multiplies with drills, bore and body
// (reports/인크리멘털 게임 설계 원칙.md, 개선안 1). Capped upgrades stay linear.
export const costKnee = 10, costGrowth = 1.12;
export const costScale = (next, capped) => next * (capped ? 1 : costGrowth ** Math.max(0, next - costKnee));
export function upgradeCost(s, id) {
  const next = level(s, id) + 1;
  if (next > upgrades[id].max) return null;
  const scale = costScale(next, Number.isFinite(upgrades[id].max));
  return Object.fromEntries(Object.entries(upgrades[id].cost).map(([k, n]) => [k, Math.ceil(n * scale)]));
}
export const baseRadius = 0.92;
// Katamari: the machine grows with everything it has mined, without end but
// ever slower: ×1.25 at 500 blocks, ×1.5 at 1,500, ×2 at 7,500 (docs/dig-genre-mechanics.md §4).
export const growth = s => 1 + 0.25 * Math.log2(1 + (s?.blocksMined ?? 0) / 500);
export const bodyRadius = s => baseRadius * (1 + 0.2 * level(s, 'body')) * growth(s);
export const drillCount = s => 1 + level(s, 'drills');
export const drillSize = s => 1 + 0.35 * level(s, 'bore');
// Blocks cut in one stroke: every drill takes one, plus one more per bore level,
// times the body's cross-section against the base body. A bigger body has a
// wider tunnel to clear for each step forward (radius squared), so the cut
// grows with it; otherwise an enlarged body crawls as if wedged in the rock.
export const bodyScale = s => bodyRadius(s) / baseRadius;
export const cellsPerStroke = s => Math.max(1, Math.round(drillCount(s) * (1 + level(s, 'bore')) * bodyScale(s) ** 2));
// Cells drawn around the machine: 15, +3 for each lamp (the fitted work lamp
// and each added one), at most 30 for the cost of drawing (docs/dig-genre-mechanics.md §1).
export const viewReach = s => Math.min(30, 15 + 3 * level(s, 'lamps'));
// Extra forward reach of the drills, in metres (docs/dig-survivor-loop.md §3).
export const drillReach = s => 0.5 * level(s, 'reach');
export const validUpgrades = u => u && typeof u === 'object' && Object.keys(u).length === upgradeIds.length &&
  upgradeIds.every(id => Number.isSafeInteger(u[id]) && u[id] >= 0 && u[id] <= upgrades[id].max);

// The next goal shown under the gauges (reports/인크리멘털 게임 설계 원칙.md,
// 개선안 7): the upgrade nearest to affordable, by the average share of its
// materials held (each capped at its need); `scarce` is the one most short. `owned(id)` is the amount held of a material. Null when
// every upgrade is at its top.
export function nextGoal(s, owned) {
  let best = null;
  for (const id of upgradeIds) {
    const cost = upgradeCost(s, id);
    if (!cost) continue;
    const shares = Object.entries(cost).map(([k, n]) => [k, Math.min(1, owned(k) / n)]);
    const [scarce] = shares.reduce((a, b) => b[1] < a[1] ? b : a);
    const progress = shares.reduce((n, [, f]) => n + f, 0) / shares.length;
    if (!best || progress > best.progress) best = {id, level: level(s, id) + 1, progress, scarce, ready: progress >= 1};
  }
  return best;
}

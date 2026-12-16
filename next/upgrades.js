import { universeCut } from './universe.js';
import { picked, deepStep, upgradeDiscount } from './echo-tree.js';
import { mountReward } from './challenges.js';
import { maxLamps, glowMax } from './lamps.js';
// Upgrades bought with minerals (docs/dig-upgrades-camera-automation-trade-gamble.md 2).
// The next level costs the base cost times that level; no upgrade has a top
// (docs/dig-genre-mechanics.md §1) except the lamps, which stop once no
// direction is left dark (next/lamps.js). All numbers are trial values.
export const upgrades = {
  body: {label: '기체 확장', max: Infinity, cost: {iron: 4, copper_ore: 2, rock: 10}, effect: '기체 반지름 +20% · 기체 적재 +600 · 한 번에 깎는 블록이 단면적만큼 늘어남'},
  wagon: {label: '화물칸 확장', max: Infinity, cost: {iron: 3, rock: 8}, effect: '화물칸 한 량 적재 +400'},
  bore: {label: '드릴 확대', max: Infinity, cost: {iron: 3, graphite: 2, rock: 6}, effect: '드릴 길이 조금 늘어남(최대 1.5배) · 드릴당 블록 +1'},
  collector: {label: '흡입기 강화', max: Infinity, cost: {copper_ore: 3, nickel_ore: 1, rock: 8}, effect: '드롭 흡입 거리 +1 m'},
  glow: {label: '조명 밝기', max: glowMax, cost: {quartz: 3, copper_ore: 2, coal: 4}, effect: '조명 밝기·거리 +5 m · 먼지 옅어짐 (' + glowMax + '단계면 청크 전체가 밝음)'},
  reach: {label: '채굴 사거리', max: Infinity, cost: {iron: 4, graphite: 1, rock: 8}, effect: '드릴이 닿는 거리 +0.5 m · 전진 중에도 같은 거리의 앞·좌우 블록 채굴'},
  // The exchanger is a small portal inside the machine (docs/dig-exchanger.md §2).
  exchanger_size: {label: '교환기 입구 확대', max: Infinity, cost: {copper_ore: 3, quartz: 2, rock: 6}, effect: '입구 +0.2 m · 연결 1초에 분해 +1개 · 분해 손실 −0.5%p (최저 6%) · 입구는 기체 지름까지'},
  exchanger_link: {label: '교환기 연결 연장', max: Infinity, cost: {copper_ore: 2, nickel_ore: 1, quartz: 2}, effect: '연결 +3초 · 연결 중 분해는 개당 에너지 대신 1초에 에너지 1'},
};
export const upgradeIds = Object.keys(upgrades);
// Milestones break the exponential cost wall (reports/인크리멘털 게임 설계
// 원칙.md, 1순위): dense early, sparse late. Each one reached doubles the cut
// (bore) or adds four mounts (body). Trial values.
export const milestones = {
  bore: {levels: [10, 25, 50, 100], effect: '한 번에 깎는 블록 ×2'},
  body: {levels: [10, 25, 50, 100], effect: '장착 공간 +4'},
};
export const milestonesReached = (s, id) => (milestones[id]?.levels ?? []).filter(l => level(s, id) >= l).length;
export const nextMilestone = (s, id) => milestones[id]?.levels.find(l => level(s, id) < l) ?? null;
// Mounts the body has: from its size, plus the body milestones.
export const mountBonus = s => 4 * milestonesReached(s, 'body') + mountReward(s);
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
  if (next > upgrades[id].max || upgradeLimit(s, id)) return null;
  const scale = costScale(next, Number.isFinite(upgrades[id].max));
  const off = picked(s, 'cheap_upgrade') ? upgradeDiscount : 1;
  return Object.fromEntries(Object.entries(upgrades[id].cost).map(([k, n]) => [k, Math.ceil(n * scale * off)]));
}
export const baseRadius = 0.92;
// Katamari: the machine grows with everything it has mined, without end but
// ever slower: ×1.25 at 500 blocks, ×1.5 at 1,500, ×2 at 7,500 (docs/dig-genre-mechanics.md §4).
export const growth = s => 1 + 0.25 * Math.log2(1 + (s?.blocksMined ?? 0) / 500);
// The body's true size, against its first: what it looks like to the player
// and what the economy reads (mounts, pressure, the HUD).
export const fullRadius = s => baseRadius * (1 + 0.2 * level(s, 'body')) * growth(s);
export const sizeScale = s => fullRadius(s) / baseRadius;
// Stages (docs/dig-genre-mechanics.md §5-2, 2026-12-16): each time the body
// doubles, the world is halved around it (next/rescale.js), so the body the
// game works with stays between its first size and twice that. A cell of
// stage n holds 8ⁿ first-size cells: so much more is mined from it.
export const stageOf = s => Number.isSafeInteger(s?.stage) && s.stage > 0 ? s.stage : 0;
// The stage the body's size calls for.
export const stageFor = s => Math.max(0, Math.floor(Math.log2(sizeScale(s)) + 1e-9));
export const stageYield = s => 8 ** stageOf(s);
// The body as the world holds it: radius in this stage's cells.
export const bodyRadius = s => fullRadius(s) / 2 ** stageOf(s);
// Working pieces of a kind on the sphere's mounts: fitted, mounted and not
// broken (docs/dig-sphere-mounts.md; the same rule as equipment.js working).
export const fittedCount = (s, kind) => (s?.mounts ?? []).filter(p => p?.kind === kind && p.durability > 0 && !(p.readyAt > (s.marketTime ?? 0))).length;
// The base drill and one for each fitted drill piece.
// Fitted exchangers take a drill's place (docs/dig-exchanger.md §4).
export const drillCount = s => 1 + fittedCount(s, 'mount_drill') + fittedCount(s, 'exchanger');
// Fitted lamps light their directions, up to the nine that leave none dark.
export const lampCount = s => Math.min(maxLamps, fittedCount(s, 'mount_lamp'));
// Thrusters: ×1.08 speed and ×1.1 turning each, at most ×2.
export const thrust = s => Math.min(2, 1.08 ** fittedCount(s, 'thruster'));
export const turnBoost = s => Math.min(2, 1.1 ** fittedCount(s, 'thruster'));
// The drill as drawn, in this stage's cells: in step with the body (so it
// halves with the world at a stage and grows with the hull), and the bore
// lengthens it only up to half again, so it never outgrows the machine.
// Drawing only: the cut reads the bore level itself (rawCut).
export const drillSize = s => bodyScale(s) * (1 + 0.5 * (1 - 0.9 ** level(s, 'bore')));
// Blocks cut in one stroke: every drill takes one, plus one more per bore level,
// times the body's cross-section against the base body. A bigger body has a
// wider tunnel to clear for each step forward (radius squared), so the cut
// grows with it; otherwise an enlarged body crawls as if wedged in the rock.
export const bodyScale = s => bodyRadius(s) / baseRadius;
// The cut before its soft cap: drills × bore × milestones × cross-section.
// A new world's cut law and its count raise it (docs/dig-creation.md §4).
export const rawCut = s => Math.max(1, Math.round(drillCount(s) * (1 + level(s, 'bore')) * 2 ** milestonesReached(s, 'bore') * bodyScale(s) ** 2 * universeCut(s?.universe)));
// A visible soft cap (reports/인크리멘털 게임 설계 원칙.md, 2순위): past the
// start t the cut grows as t·(x/t)^p. Two research topics move it (t 64 →
// 128, p 0.8 → 0.85). A save still takes at most 512 cells (blocks.js maxCut).
const topicDone = (s, id) => !!s?.topics?.done?.includes(id);
export const cutCap = s => ({start: topicDone(s, 'cut_balance') ? 128 : 64, power: topicDone(s, 'cut_damping') ? 0.85 : 0.8});
export const softCap = (x, start, power) => x <= start ? x : Math.round(start * (x / start) ** power);
// Each echo from recasting (next/recast.js) adds 5% after the soft cap, so
// the cap does not eat it.
export const echoStep = 0.05;
export const echoStepOf = s => picked(s, 'deep_echo') ? deepStep : echoStep;
export const echoBoost = s => 1 + echoStepOf(s) * (s?.recast?.echo ?? 0);
export const cellsPerStroke = s => { const {start, power} = cutCap(s); return Math.max(1, Math.round(softCap(rawCut(s), start, power) * echoBoost(s))); };
// Cells drawn around the machine: 15, +3 for each lamp (the fitted work lamp
// and each added one), at most 30 for the cost of drawing (docs/dig-genre-mechanics.md §1).
export const viewReach = s => Math.min(30, 15 + 3 * lampCount(s));
// Extra forward reach of the drills, in metres (docs/dig-survivor-loop.md §3).
export const drillReach = s => 0.5 * level(s, 'reach');
// The exchanger (docs/dig-exchanger.md §2). Its aperture opens to the body,
// so it can never be wider than the machine; it waits for the body to grow.
export const apertureStep = 0.2;
export const aperture = (s, n = level(s, 'exchanger_size')) => apertureStep * (1 + n);
export const upgradeLimit = (s, id) => id === 'exchanger_size' && aperture(s, level(s, id) + 1) > 2 * bodyRadius(s) + 1e-9 ? '기체 지름 한계' : null;
// Pieces the open link carries in a second, and how long one link can last
// (each second costs 1 energy, so no longer than the energy held).
// Exchangers held in storage carry decompositions alongside the built-in one (§3).
export const spareExchangers = s => (s?.finds ?? []).filter(p => p.kind === 'exchanger').length;
export const exchangerBatch = s => (1 + level(s, 'exchanger_size')) * (1 + spareExchangers(s));
export const linkSeconds = s => 3 * level(s, 'exchanger_link');
// The decomposition loss falls with the aperture, never below 6%.
export const lossFloor = 0.06;
export const feeCut = s => 0.005 * level(s, 'exchanger_size');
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

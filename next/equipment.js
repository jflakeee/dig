import { mountCount, mountDirections } from './mounts.js';
import { bodyScale, sizeScale, fittedCount, mountBonus } from './upgrades.js';
// Remote devices fit on the sphere's mounts (docs/dig-sphere-mounts.md §2):
// `s.mounts` holds one piece or null per mount, front first. Any device on
// any mount, as many of a kind as there is room for. Effects are trial
// values. A piece at 0% durability stays fitted but idle.
export const slots = {
  mining_laser: {slot: 'weapon', label: '원격 무기', effect: '6 m 안 블록을 1.5초마다 자동 사격 · 직선 3칸 관통'},
  micro_missile: {slot: 'weapon', label: '원격 무기', effect: '10 m 안 광물을 4초마다 자동 표적 · 반경 1.5칸 파괴'},
  time_bomb: {slot: 'dropper', label: '투하', effect: '8초마다 뒤에 설치 · 3초 뒤 반경 2.5칸 파괴'},
  flare: {slot: 'flare', label: '조명탄', effect: '10초마다 앞쪽 12 m로 쏘아 올려 8초 동안 주변을 밝힘'},
  // Pieces that were upgrades or automatic before (docs/dig-sphere-mounts.md §3).
  mount_drill: {slot: 'drill', label: '드릴', effect: '드릴 +1개 · 한 번에 깎는 블록이 드릴 수만큼 늘어남'},
  mount_lamp: {slot: 'lamp', label: '조명', effect: '보조 조명 +1 · 시야 +3칸 (최대 30칸)'},
  thruster: {slot: 'thruster', label: '추진기', effect: '전진 속도 +8% · 방향 전환 +10% (곱으로 쌓임, 최대 ×2)'},
  // An exchanger on a drill mount swallows blocks whole (docs/dig-exchanger.md §4).
  exchanger: {slot: 'drill', label: '교환 드릴', effect: '드릴 1개 대신 · 블록을 삼켜 창고로 (마모 없음, 에너지 회복 없음) · 용암 코어도 삼켜 용암으로 보관'},
  anchor_chain: {slot: 'chain', label: '고정 체인', effect: '채굴 중 이 칸 방향으로 체인을 쏴 고정 · 충돌 밀림 감소 · 돌지 않고 기체 방향에 고정'},
};
// Whether a kind can be fitted on a mount (its device group, or null).
export const slotOf = kind => slots[kind]?.slot ?? null;
// Seconds of game time a fitted piece takes to mount before it works
// (docs/dig-survivor-loop.md §6). Trial values.
export const mountSeconds = {mining_laser: 5, micro_missile: 6, time_bomb: 4, flare: 3, mount_drill: 4, mount_lamp: 3, thruster: 4, anchor_chain: 3, exchanger: 4};
// The fitted pieces with their mount numbers.
export const fitted = s => (s?.mounts ?? []).flatMap((p, at) => p ? [{at, piece: p}] : []);
// Seconds left before a mount's piece works, 0 when ready or empty.
export function mounting(s, at) {
  const p = s?.mounts?.[at];
  return p?.readyAt > (s.marketTime ?? 0) ? p.readyAt - (s.marketTime ?? 0) : 0;
}
// A mount's piece when it is mounted and still works.
export function working(s, at) {
  const p = s?.mounts?.[at];
  return p && p.durability > 0 && !mounting(s, at) ? p : null;
}
// Where a new piece goes: the empty mount nearest the front; a dropper the
// one nearest the back (it drops behind), a chain the one most to the side
// (it holds against the walls). -1 when all are full.
export function freeMount(mounts, kind) {
  const order = mounts.map((_, i) => i);
  if (slotOf(kind) === 'dropper') order.reverse();
  if (slotOf(kind) === 'chain') {
    const dirs = mountDirections(mounts.length);
    order.sort((a, b) => Math.abs(dirs[a][2]) - Math.abs(dirs[b][2]));
  }
  return order.find(i => !mounts[i]) ?? -1;
}
// Resizes s.mounts to the body's mount count. Each piece moves to the free
// new mount nearest its old direction; pieces with no room go back to
// storage. Mutates s and returns it.
export function fitMounts(s) {
  const n = mountCount(sizeScale(s), mountBonus(s)), old = s.mounts ?? [];
  if (old.length === n) return s;
  const from = mountDirections(old.length), to = mountDirections(n), next = Array(n).fill(null);
  old.forEach((p, i) => {
    if (!p) return;
    let best = -1, near = -Infinity;
    to.forEach((d, j) => {
      const dot = d[0] * from[i][0] + d[1] * from[i][1] + d[2] * from[i][2];
      if (!next[j] && dot > near) { near = dot; best = j; }
    });
    if (best >= 0) next[best] = p;
    else { delete p.readyAt; s.finds.push(p); }
  });
  s.mounts = next;
  return s;
}
// Seconds per cut (docs/dig-genre-mechanics.md §7).
export const drillInterval = () => 1;
export const sensorRange = () => 32;
// Each fitted chain adds this much held mass while it grips (two chains, the
// old automatic pair, make the old 48).
export const chainMass = 24;
export const anchorMass = s => chainMass * fittedCount(s, 'anchor_chain');

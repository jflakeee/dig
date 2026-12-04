// Slots for the remote devices, the only pieces fitted on the machine. One piece
// per slot. Effects are trial values. A piece at 0% durability stays fitted but idle.
export const slots = {
  mining_laser: {slot: 'weapon', label: '원격 무기', effect: '6 m 안 블록을 1.5초마다 자동 사격 · 직선 3칸 관통'},
  micro_missile: {slot: 'weapon', label: '원격 무기', effect: '10 m 안 광물을 4초마다 자동 표적 · 반경 1.5칸 파괴'},
  time_bomb: {slot: 'dropper', label: '투하', effect: '8초마다 뒤에 설치 · 3초 뒤 반경 2.5칸 파괴'},
  flare: {slot: 'flare', label: '조명탄', effect: '10초마다 앞쪽 12 m로 쏘아 올려 8초 동안 주변을 밝힘'},
};
export const slotOf = kind => slots[kind]?.slot ?? null;
// Seconds of game time a fitted piece takes to mount before it works
// (docs/dig-survivor-loop.md §6). Trial values.
export const mountSeconds = {mining_laser: 5, micro_missile: 6, time_bomb: 4, flare: 3};
// Seconds left before a slot's piece works, 0 when ready or empty.
export function mounting(s, slot) {
  const p = s?.equipment?.[slot];
  return p?.readyAt > (s.marketTime ?? 0) ? p.readyAt - (s.marketTime ?? 0) : 0;
}
// The fitted piece of a slot when it is mounted and still works.
export function working(s, slot) {
  const p = s?.equipment?.[slot];
  return p && p.durability > 0 && !mounting(s, slot) ? p : null;
}
// Seconds per cut (docs/dig-genre-mechanics.md §7).
export const drillInterval = () => 1;
export const sensorRange = () => 32;
export const anchorMass = () => 48;

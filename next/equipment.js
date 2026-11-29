// Slots for the found equipment of docs/dig-nonmineral-finds.md. One piece per
// slot; the replaceable drill head is not a slot, it replaces the drill's tip.
// Effects are trial values. A piece at 0% durability stays fitted but idle.
export const slots = {
  aux_drill: {slot: 'aux', label: '보조 드릴', effect: '채굴 간격 0.16 → 0.12초, 사용 중 마모'},
  focus_lamp: {slot: 'lamp', label: '조명', effect: '작업등이 좁고 깊게 비춤'},
  chain_winder: {slot: 'chain', label: '체인', effect: '고정 중 충돌로 밀리는 정도 감소'},
  gravity_array: {slot: 'sensor', label: '센서', effect: '포탈 표식 감지 거리 2배'},
  cargo_coupler: {slot: 'coupler', label: '후방 연결부', effect: '화물칸을 연결할 수 있음'},
  buffer_gripper: {slot: 'gripper', label: '드론 팔', effect: '충격 민감 물체 회수 +2초'},
  seal_cartridge: {slot: 'cartridge', label: '드론 수집부', effect: '기체·수은·열 민감 시료 포집 +2초'},
  mining_laser: {slot: 'weapon', label: '원격 무기', effect: '6 m 안 블록을 1.5초마다 자동 사격 · 직선 3칸 관통'},
  micro_missile: {slot: 'weapon', label: '원격 무기', effect: '10 m 안 광물을 4초마다 자동 표적 · 반경 1.5칸 파괴'},
  time_bomb: {slot: 'dropper', label: '투하', effect: '8초마다 뒤에 설치 · 3초 뒤 반경 2.5칸 파괴'},
};
export const slotOf = kind => slots[kind]?.slot ?? null;
// Seconds of game time a fitted piece takes to mount before it works
// (docs/dig-survivor-loop.md §6). Trial values.
export const mountSeconds = {aux_drill: 6, focus_lamp: 3, chain_winder: 5, gravity_array: 4, cargo_coupler: 8, buffer_gripper: 4, seal_cartridge: 5,
  mining_laser: 5, micro_missile: 6, time_bomb: 4};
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
// Seconds per cut: 1, or 0.75 with an auxiliary drill (docs/dig-genre-mechanics.md §7).
export const drillInterval = s => working(s, 'aux') ? 0.75 : 1;
export const sensorRange = s => working(s, 'sensor') ? 64 : 32;
export const anchorMass = s => working(s, 'chain') ? 72 : 48;
// Extra capture seconds for a sensitive piece (a kind, or a capsule with its form).
export function captureBonus(s, piece) {
  const kind = typeof piece === 'string' ? piece : piece?.kind === 'capsule' ? piece.form + '_capsule' : piece?.kind;
  if (kind === 'pressure_capsule') return working(s, 'gripper') ? 2 : 0;
  if (['hydrogen', 'noble_gas', 'mercury', 'heat_crystal', 'energy_capsule'].includes(kind)) return working(s, 'cartridge') ? 2 : 0;
  return 0;
}

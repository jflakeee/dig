// Time away, banked as fast-forward (reports/인크리멘털 게임 설계 원칙.md,
// 개선안 5). The game runs only while the page is open; half of the time it
// was closed or hidden is banked, up to two hours, and spent at double speed
// when play resumes. Absences under a minute bank nothing; a clock set back
// counts as no time. Trial values.
export const bankShare = 0.5, bankCap = 7200, bankMin = 60, boostRate = 2;
export function bank(stored, awaySeconds, cap = bankCap) {
  const s = Math.max(0, Math.min(cap, Number(stored) || 0));
  const away = Number(awaySeconds);
  if (!(away >= bankMin)) return s;
  return Math.min(cap, s + away * bankShare);
}
export const clock = seconds => {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
};

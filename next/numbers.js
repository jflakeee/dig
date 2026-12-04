// Large numbers in Korean units (reports/인크리멘털 게임 설계 원칙.md, 개선안 6):
// below 10,000 the full number with separators; from 만 on, at most four
// integer digits before the largest unit that fits, one decimal under 10.
// 12,345 → 1.2만 · 123,456 → 12만 · 1,234,567 → 123만 · 12,345,678 → 1,234만
// · 123,456,789 → 1.2억. A setting can show every digit instead.
const units = [[1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
let mode = 'units';
export const notationModes = ['units', 'full'];
export const setNotation = m => { mode = notationModes.includes(m) ? m : 'units'; };
export const notation = () => mode;
const group = v => v.toLocaleString('ko-KR');
export function formatNumber(n, how = mode) {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const sign = v < 0 ? '-' : '', a = Math.abs(v);
  if (how === 'full' || a < 1e4) return sign + group(Number.isInteger(a) ? a : Math.round(a * 100) / 100);
  for (const [size, unit] of units) {
    if (a < size) continue;
    const q = a / size;
    if (q >= 1e4 && size === 1e20) return sign + group(Math.floor(q)) + unit;
    const shown = q < 10 ? Math.floor(q * 10) / 10 : Math.floor(q);
    return sign + group(shown) + unit;
  }
  return sign + group(a);
}

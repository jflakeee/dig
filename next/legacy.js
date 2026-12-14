// Records of the earlier editions in this browser (docs/dig-unified-rebuild-plan-20261125.md §3).
// Their mines, trains and items have no mapping to this edition, so nothing
// is converted: each record is pointed to the preserved edition that reads it.
// Addresses are relative to the site root (/dig/); `editionHref` places them.
export const legacyEditions = [
  {key: 'dig-mines-v2', label: '클래식 광산 기록', url: 'versions/2026-11-25/'},
  {key: 'dig-p0-v1', label: '클래식 초기 기록', url: 'versions/2026-11-25/'},
  {key: 'dig-4d-train-v1', label: '4D 시제품 열차 기록', url: 'versions/2026-11-25/dig-4d.html'},
];
// The earlier editions with a record in `store`, each once by address.
export function legacyFound(store) {
  const found = [];
  for (const e of legacyEditions) {
    let raw = null;
    try { raw = store?.getItem(e.key); } catch { /* storage blocked */ }
    if (raw && !found.some(f => f.url === e.url)) found.push(e);
  }
  return found;
}
// A pasted code from an earlier edition: where it can be restored instead.
export function legacyCode(code) {
  const text = String(code ?? '').trim();
  if (/^DIG4R1/.test(text)) return {label: '4D 시제품 공유 코드', url: 'versions/2026-11-25/dig-4d.html'};
  return null;
}
// A preserved edition's address from a page at `path`: the root page or one
// folder down (/2d/).
export const editionHref = (url, path) => (/\/(2d|next)\/[^/]*$/.test(path ?? '') ? '../' : './') + url;

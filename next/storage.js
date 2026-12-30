// Browser storage, or a stand-in for this visit when the browser refuses it
// (a sandboxed embed, some privacy modes): reading `localStorage` then throws,
// and the game would stop before drawing anything. Imported first by game.js
// so every later read finds the stand-in; the game tells the player that
// progress is not kept (storageBlocked).
function memoryStorage() {
  const items = new Map();
  return {
    get length() { return items.size; },
    key: i => [...items.keys()][i] ?? null,
    getItem: k => items.has(String(k)) ? items.get(String(k)) : null,
    setItem: (k, v) => { items.set(String(k), String(v)); },
    removeItem: k => { items.delete(String(k)); },
    clear: () => items.clear(),
  };
}
function usable(name) {
  try {
    const store = globalThis[name];
    const probe = '__dig-probe__';
    store.setItem(probe, '1');
    store.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}
export const storageBlocked = !usable('localStorage');
for (const name of ['localStorage', 'sessionStorage'])
  if (!usable(name)) Object.defineProperty(globalThis, name, {value: memoryStorage(), configurable: true, writable: true});

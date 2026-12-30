import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The game's static imports, followed through next/: none may reach three.js,
// so the 2D build (2d/main.js -> game.js) never downloads it.
test('game.js reaches neither view3d.js nor three through its static imports', () => {
  const seen = new Set(), queue = ['game.js'];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const src = readFileSync(new URL('../next/' + file, import.meta.url), 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*?from\s+['"]([^'"]+)['"]/gm)) {
      assert.ok(!/^three/.test(spec), file + ' imports ' + spec);
      if (spec.startsWith('./')) queue.push(spec.slice(2));
    }
  }
  assert.ok(seen.has('cells.js'));
  assert.ok(!seen.has('view3d.js'));
});

test('blocked storage is replaced by one that lasts the visit', async () => {
  const blocked = {get() { throw new DOMException('denied', 'SecurityError'); }, configurable: true};
  const before = ['localStorage', 'sessionStorage'].map(n => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  Object.defineProperty(globalThis, 'localStorage', blocked);
  Object.defineProperty(globalThis, 'sessionStorage', blocked);
  try {
    const { storageBlocked } = await import('../next/storage.js?blocked');
    assert.equal(storageBlocked, true);
    localStorage.setItem('k', 1);
    assert.equal(localStorage.getItem('k'), '1');
    assert.equal(localStorage.getItem('missing'), null);
    localStorage.removeItem('k');
    assert.equal(localStorage.length, 0);
    sessionStorage.setItem('s', 'x');
    assert.equal(sessionStorage.getItem('s'), 'x');
  } finally {
    for (const [n, d] of before) d ? Object.defineProperty(globalThis, n, d) : delete globalThis[n];
  }
});

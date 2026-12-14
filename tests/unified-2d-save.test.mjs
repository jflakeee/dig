import assert from 'node:assert/strict';
import { test } from 'node:test';

// Regression (2026-12-14): on the 2D map a drill cut a block beside the plane;
// the world dug the plane cell but the save was told the off-plane cell, found
// no such cut and failed. A checkpoint then saved, the next cut failed again:
// "저장 실패" and "저장 복구" in a loop.
test('a flat world cuts the plane cell and the save accepts it', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { createWorld } = await import('../next/world.js');
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  world.setFlat(0, 0.5);
  // Two blocks beside the plane and one on it, all the same plane cell or next to it.
  const cut = world.cut([[1, 0, 6], [-1, 0, 6], [0, 0, 7]]);
  assert.deepEqual(cut, [[0, 0, 6], [0, 0, 7]]);
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  const before = readSave();
  const s = await commit(before.revision, {type: 'drill', cell: cut[0], cells: cut}, session);
  assert.equal(s.blocksMined, before.blocksMined + 2);
  // The off-plane cell itself was never cut in the world's record.
  await assert.rejects(commit(s.revision, {type: 'drill', cell: [1, 0, 8], cells: [[1, 0, 8]]}, session), /채굴 기록/);
});

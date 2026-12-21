import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld, chunksShown, viewEdge } from '../next/world.js';
import { keptCapFor, keptSaveMax, chunksPerGigabyte, assumedGigabytes } from '../next/keep.js';
import { validSession } from '../next/save.js';

test('kept chunks survive leaving and a save round trip', () => {
  const w = createWorld(true, () => 0);
  w.setKeep(true);
  w.dig(0, 0, 16);
  assert.equal(w.solid(0, 0, 16), false);
  assert.deepEqual(w.stream([96, 0, 0]), []);
  assert.ok(w.keptCount > 0);
  assert.ok(w.mouth);
  const snap = JSON.parse(JSON.stringify(w.snapshot()));
  assert.ok(validSession({hull: 100, pos: [96, 0, 0], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: snap}));
  const r = createWorld(true, () => 0, undefined, undefined, snap, () => 0);
  r.setKeep(true);
  r.stream([0, 0, 0]);
  assert.equal(r.solid(0, 0, 16), false);
  w.stream([0, 0, 0]);
  assert.equal(w.solid(0, 0, 16), false);
});
test('by default far chunks reset; turning keep off resets the kept ones', () => {
  const w = createWorld(true, () => 0);
  w.dig(0, 0, 16);
  assert.ok(w.stream([96, 0, 0]).length);
  w.stream([0, 0, 0]);
  assert.equal(w.solid(0, 0, 16), true);
  const k = createWorld(true, () => 0);
  k.setKeep(true);
  k.dig(0, 0, 16);
  k.stream([96, 0, 0]);
  assert.ok(k.setKeep(false).length);
  assert.equal(k.keptCount, 0);
  k.stream([0, 0, 0]);
  assert.equal(k.solid(0, 0, 16), true);
});
test('kept chunks stay within the cap, oldest reset first', () => {
  const w = createWorld(false, () => 0);
  w.setKeep(true, 10);
  for (let i = 0; i < 40; i++) w.stream([i * 32 + 0.5, 0.5, 0.5]);
  assert.equal(w.keptCount, 10);
  assert.ok(w.setKeep(true, 4).length >= 6);
  assert.equal(w.keptCount, 4);
});
test('chunks the screen shows are made, and reset only past its edge', () => {
  const w = createWorld(false, () => 0);
  const extent = [100, 60, 0];
  w.setView(extent);
  w.stream([0.5, 0.5, 0.5]);
  // Every chunk the screen shows (plus the edge margin) exists.
  for (const x of [-100, 0, 100]) for (const y of [-60, 0, 60])
    assert.ok(w.hasChunk(Math.floor((x + 15) / 32), Math.floor((y + 15) / 32), 0), `${x},${y}`);
  // Moving one chunk on resets nothing still on screen.
  const reset = w.stream([32.5, 0.5, 0.5]);
  for (const key of reset) {
    const [cx, cy] = key.split(',').map(Number);
    const near = Math.max(cx * 32 - 15 - 32.5, 32.5 - (cx * 32 + 16), 0);
    const nearY = Math.max(cy * 32 - 15 - 0.5, 0.5 - (cy * 32 + 16), 0);
    assert.ok(near > extent[0] + viewEdge || nearY > extent[1] + viewEdge, key);
  }
  assert.ok(chunksShown(extent) >= 9);
});
test('the kept cap follows the screen, the step and the device memory', () => {
  const screen = [200, 100, 0], shown = chunksShown(screen);
  assert.equal(keptCapFor(0, screen, 8), 0);
  assert.equal(keptCapFor(1, screen, 8), Math.min(shown, keptSaveMax));
  assert.equal(keptCapFor(2, screen, 8), Math.min(shown * 2, keptSaveMax));
  assert.equal(keptCapFor(4, [500, 500, 500], 1), chunksPerGigabyte);
  assert.equal(keptCapFor(4, [500, 500, 500], undefined), Math.min(assumedGigabytes * chunksPerGigabyte, keptSaveMax));
  assert.ok(keptCapFor(4, [500, 500, 500], 64) <= keptSaveMax);
});

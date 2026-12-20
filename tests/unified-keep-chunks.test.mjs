import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld, keptMax } from '../next/world.js';
import { validSession } from '../next/save.js';
test('kept chunks survive leaving and save round trip', () => {
  const w = createWorld(true, () => 0);
  w.setKeep(true);
  w.dig(0, 0, 16);
  assert.equal(w.solid(0,0,16), false);
  assert.deepEqual(w.stream([96,0,0]), []);
  assert.ok(w.keptCount > 0);
  assert.ok(w.mouth);
  const snap = JSON.parse(JSON.stringify(w.snapshot()));
  assert.ok(validSession({hull:100,pos:[96,0,0],velocity:[0,0,0],yaw:0,pitch:0,sensor:false,entered:-1,world:snap}));
  const r = createWorld(true, () => 0, undefined, undefined, snap, () => 0);
  r.setKeep(true);
  r.stream([0,0,0]);
  assert.equal(r.solid(0,0,16), false);
  w.stream([0,0,0]);
  assert.equal(w.solid(0,0,16), false);
});
test('default resets; turning keep off resets kept', () => {
  const w = createWorld(true, () => 0);
  w.dig(0,0,16);
  assert.ok(w.stream([96,0,0]).length);
  w.stream([0,0,0]); assert.equal(w.solid(0,0,16), true);
  const k = createWorld(true, () => 0); k.setKeep(true); k.dig(0,0,16); k.stream([96,0,0]);
  assert.ok(k.setKeep(false).length); assert.equal(k.keptCount, 0); k.stream([0,0,0]);
  assert.equal(k.solid(0,0,16), true);
});
test('kept is capped', () => {
  const w = createWorld(false, () => 0); w.setKeep(true);
  for (let i = 0; i < 80; i++) w.stream([i*32+0.5, 0.5, 0.5]);
  assert.ok(w.keptCount <= keptMax);
});

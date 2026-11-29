import test from 'node:test';
import assert from 'node:assert/strict';
import { veinGlow, veinColor, veinLevel } from '../next/view3d.js';
import { mineralIds } from '../next/minerals.js';

test('only rare minerals glow, at levels 1 to 3', () => {
  for (const [id, level] of Object.entries(veinGlow)) {
    assert.ok(mineralIds.includes(id), id);
    assert.ok(level >= 1 && level <= 3);
  }
  assert.equal(veinGlow.rock, undefined);
  assert.equal(veinGlow.iron, undefined);
});

test('the glow level survives the red channel and the red comes back', () => {
  for (const red of [0, 0.31, 0.79, 1.4]) for (const level of [0, 1, 2, 3]) {
    const packed = veinColor(red, level);
    assert.equal(veinLevel(packed), level / 3);
    assert.ok(Math.abs((packed % 2) - red) < 1e-9);
  }
});

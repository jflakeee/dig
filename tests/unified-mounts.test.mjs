import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountCount, mountDirections, orbitAbout, toWorld, maxMounts } from '../next/mounts.js';

test('mounts grow with the body surface: 6, 11, 18, 38, at most 64', () => {
  assert.deepEqual([1, 1.5, 2, 3, 10].map(s => mountCount(s)), [6, 11, 18, 38, maxMounts]);
  assert.equal(mountCount(0.5), 6);
});

test('mount points cover the sphere evenly, front first', () => {
  const dirs = mountDirections(18);
  for (const d of dirs) assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9);
  assert.ok(dirs[0][2] > 0.9 && dirs.at(-1)[2] < -0.9, 'front to back');
  for (let i = 1; i < dirs.length; i++) assert.ok(dirs[i][2] < dirs[i - 1][2]);
  // No two points crowd each other.
  let closest = Infinity;
  for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++)
    closest = Math.min(closest, Math.hypot(...dirs[i].map((v, k) => v - dirs[j][k])));
  assert.ok(closest > 0.4, String(closest));
});

test('orbiting turns about the forward axis; the frame maps to world', () => {
  assert.deepEqual(orbitAbout([1, 0, 0.5], Math.PI / 2).map(v => +v.toFixed(9)), [0, 1, 0.5]);
  assert.deepEqual(toWorld([1, 2, 3], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [1, 2, 3]);
});

test('drills gather ahead while cutting; the dropper swings back as it drops', async () => {
  const { gatherForward, gatherBack, dropSwing } = await import('../next/mounts.js');
  const side = [1, 0, 0], behind = [0, 0.6, -0.8];
  assert.deepEqual(gatherForward(side, 0), side);
  for (const d of [side, behind]) {
    const g = gatherForward(d, 1);
    assert.ok(Math.abs(Math.hypot(...g) - 1) < 1e-9);
    assert.ok(g[2] > 0.7, String(g));
    assert.ok(gatherBack(d, 1)[2] < -0.7);
  }
  // It keeps its side of the ring.
  assert.ok(gatherForward(side, 1)[0] > 0 && gatherForward([0, -1, 0], 1)[1] < 0);
  assert.equal(dropSwing(-1), 0);
  assert.equal(dropSwing(0.15), 1);
  assert.ok(dropSwing(0.8) > 0 && dropSwing(0.8) < 1);
  assert.equal(dropSwing(2), 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { portalPull, pullFov } from '../next/view3d.js';

const chunkOf = n => Math.floor((n + 15) / 32);
const portal = {point: [4, 0, 0], chunk: [0, 0, 0], exit: false};

test('pull is 1 at the mouth and fades to 0 eight metres out', () => {
  assert.equal(portalPull([4, 0, 0], [portal], chunkOf), 1);
  assert.ok(Math.abs(portalPull([0, 0, 0], [portal], chunkOf) - 0.5) < 1e-9);
  assert.equal(portalPull([-6, 0, 0], [portal], chunkOf), 0);
  assert.ok(pullFov > 0 && pullFov <= 10);
});

test('exits, other chunks and no portals do not pull; going through does', () => {
  assert.equal(portalPull([3, 0, 0], [{...portal, exit: true}], chunkOf), 0);
  assert.equal(portalPull([3, 0, 0], [{...portal, chunk: [1, 0, 0]}], chunkOf), 0);
  assert.equal(portalPull([3, 0, 0], [], chunkOf), 0);
  assert.equal(portalPull([3, 0, 0], [], chunkOf, true), 1);
});

test('the camera stops in front of a portal behind the machine, from either side', async () => {
  const { portalBehind } = await import('../next/view3d.js');
  const portal = {axis: 2, point: [0, 0, 5], radius: 1.5};
  const r = p => p.radius;
  // Heading +z, camera pulls back toward -z: a portal 2 m behind stops it at 2.
  assert.equal(portalBehind([portal], [0, 0, 7], [0, 0, 1], 6, r), 2);
  // Ahead of the machine, or off to the side, or past the pull: no stop.
  assert.equal(portalBehind([portal], [0, 0, 3], [0, 0, 1], 6, r), Infinity);
  assert.equal(portalBehind([portal], [4, 0, 7], [0, 0, 1], 6, r), Infinity);
  assert.equal(portalBehind([portal], [0, 0, 12], [0, 0, 1], 6, r), Infinity);
  // Facing the other way through the same portal.
  assert.equal(portalBehind([portal], [0, 0, 3], [0, 0, -1], 6, r), 2);
});

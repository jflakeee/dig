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

test('a portal between the camera and the machine, or just before the camera, blocks the view', async () => {
  const { portalBlocks } = await import('../next/view3d.js');
  const portal = {axis: 2, point: [0, 0, 5]};
  assert.equal(portalBlocks(portal, [0, 0, 3], [0, 0, 7], 1.5), true);
  assert.equal(portalBlocks(portal, [0, 0, 8], [0, 0, 11], 1.5), false);
  assert.equal(portalBlocks(portal, [4, 0, 3], [4, 0, 7], 1.5), false);
  assert.equal(portalBlocks(portal, [0.5, 0, 5.4], [0.5, 0, 9], 1.5), true);
});

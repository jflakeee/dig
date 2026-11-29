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

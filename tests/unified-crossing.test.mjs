import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portalCrossing } from '../next/view3d.js';

const portal = {point: [0, 0, 10], axis: 2, sign: 1, radius: 2};

test('a hull overlapping a portal face cuts a circle in it', () => {
  // Centred on the face: the full radius.
  assert.deepEqual(portalCrossing([portal], [0.5, 0, 10], 1), {at: [0.5, 0, 10], r: 1, axis: 2, normal: [0, 0, 1], depth: 1});
  // Halfway through: r = sqrt(1 - 0.6²) = 0.8.
  const half = portalCrossing([portal], [0, 0, 10.6], 1);
  assert.ok(Math.abs(half.r - 0.8) < 1e-9 && Math.abs(half.depth - 0.4) < 1e-9);
  assert.deepEqual(half.at, [0, 0, 10]);
});

test('no circle when the hull is off the face or beside the opening', () => {
  assert.equal(portalCrossing([portal], [0, 0, 11.2], 1), null);
  assert.equal(portalCrossing([portal], [5, 0, 10], 1), null);
  assert.equal(portalCrossing([portal], [0, 0, 10], 0), null);
  // A bigger opening (grown with the body) reaches further.
  assert.ok(portalCrossing([portal], [5, 0, 10], 1, () => 4.5));
});

test('the nearest face wins', () => {
  const other = {point: [0, 0, 10.5], axis: 2, sign: -1, radius: 2};
  assert.equal(portalCrossing([portal, other], [0, 0, 10.4], 1).at[2], 10.5);
});

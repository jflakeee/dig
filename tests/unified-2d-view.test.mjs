import test from 'node:test';
import assert from 'node:assert/strict';
import { sliceAxes, spanOf, toSlice } from '../2d/view2d.js';
import { alpha0 } from '../next/viewmode.js';

const unit = ([i, s]) => [0, 1, 2].map(k => (k === i ? s : 0));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('every slice is a right-handed view: right × up points back at the viewer', () => {
  for (const plane of ['side', 'top'])
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += 0.3) {
      const {a, b, d} = sliceAxes(plane, yaw);
      assert.deepEqual(cross(unit(a), unit(b)).map(v => v + 0), unit(d).map(v => -v + 0));
    }
});

test('side view: the heading points right, up is up', () => {
  for (const yaw of [0, 0.4, Math.PI / 2, 2, Math.PI, -2, -Math.PI / 2]) {
    const {a, b} = sliceAxes('side', yaw);
    const ahead = toSlice([Math.sin(yaw), 0, Math.cos(yaw)], [0, 0, 0], {a, b, d: [0, 1]});
    assert.ok(ahead[0] > 0.7, 'yaw ' + yaw);
    assert.deepEqual(b, [1, 1]);
  }
});

test('top view: yaw 0 points up the screen', () => {
  const axes = sliceAxes('top', 0);
  const [right, up] = toSlice([0, 0, 1], [0, 0, 0], axes);
  assert.equal(right + 0, 0);
  assert.equal(up, 1);
});

test('the default lens shows 16 cells, zoom narrows and widens within limits', () => {
  assert.equal(spanOf(alpha0), 16);
  assert.ok(spanOf(alpha0 / 2) < 16);
  assert.equal(spanOf(Math.PI), 72);
  assert.equal(spanOf(0.01), 6);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { forward } from '../next/world.js';
import { portalMarker } from '../next/view.js';

// The portal guide must land where the 3D camera draws the portal: same side,
// same height; off screen it points that way.
test('the portal guide matches the 3D camera on both axes, from any heading', () => {
  const w = 390, h = 844, f = Math.min(w, h) * 0.82;
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(h / 2 / f) * 180 / Math.PI, w / h, 0.05, 500);
  for (const [yaw, pitch, eye, pt] of [[0, 0, [0, 0, 0], [2, 0, 10]], [0.7, 0.2, [1, 2, -3], [5, 1, 8]],
    [-1.2, -0.3, [0, 0, 0], [-4, 2, 3]], [2.5, 0.4, [3, -1, 2], [-2, 1, -6]]]) {
    const d = forward(yaw, pitch);
    const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    cam.position.set(...eye);
    cam.up.set(...up);
    cam.lookAt(eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]);
    cam.updateMatrixWorld();
    const v = new THREE.Vector3(...pt).project(cam);
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    const m = portalMarker(pt, eye, yaw, pitch, w, h);
    if (!m.offscreen) {
      assert.ok(Math.abs(m.x - sx) < 1 && Math.abs(m.y - sy) < 1, JSON.stringify({yaw, m, sx, sy}));
    } else {
      // Off screen: the arrow points from the centre toward the true side.
      assert.ok(Math.sign(m.x - w / 2) === Math.sign(sx - w / 2) || Math.abs(sx - w / 2) < 1, JSON.stringify({yaw, m, sx}));
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { alpha0, alphaMax, zoomMax, viewAngle, wideness, lensRadius, lensAngle, cornerAngle, facesNeeded, faceSize,
  lensPixelsPer90, panes, cameraPanes, paneRay, zoomTo, nextMode, modeOf, perspectiveLimit } from '../next/viewmode.js';

test('zoom 1 keeps the old lens, zoomMax reaches the whole sphere', () => {
  assert.equal(viewAngle(1), alpha0);
  // Zooming in narrows the lens: 2.5× at 0.4.
  assert.ok(Math.abs(Math.tan(viewAngle(0.4)) - Math.tan(alpha0) * 0.4) < 1e-12);
  assert.ok(Math.abs(viewAngle(zoomMax) - alphaMax) < 1e-9);
  assert.ok(viewAngle(2) > alpha0 && viewAngle(2) < viewAngle(4));
  assert.equal(wideness(1), 0);
  assert.ok(Math.abs(wideness(zoomMax) - 1) < 1e-9);
});

test('the lens is the plain perspective up to 75° and has no jump', () => {
  // Same as tan θ / tan α where the perspective camera is used.
  const a = perspectiveLimit;
  assert.ok(Math.abs(lensRadius(0.3, a) - Math.tan(0.3) / Math.tan(a)) < 1e-12);
  // The edge of the short side is always α; it round-trips.
  for (const alpha of [alpha0, 1.2, 2, 3, Math.PI]) {
    assert.ok(Math.abs(lensRadius(alpha, alpha) - 1) < 1e-9);
    assert.ok(Math.abs(lensAngle(lensRadius(0.8, alpha), alpha) - 0.8) < 1e-9);
  }
  // At the widest lens the whole sphere fits inside the short side's circle.
  assert.ok(lensRadius(Math.PI - 1e-3, Math.PI) <= 1);
  assert.equal(cornerAngle(Math.PI, 390, 844), Math.PI);
});

test('the back face is drawn only once the lens can see behind', () => {
  assert.deepEqual(facesNeeded(1.2), [true, true, true, true, false, true]);
  assert.ok(facesNeeded(cornerAngle(Math.PI, 390, 844))[4]);
  assert.ok(facesNeeded(cornerAngle(1.1, 390, 844)).filter(Boolean).length === 5);
});

test('face size follows the screen and stops at the tier cap', () => {
  assert.equal(faceSize(100, 'low'), 128);
  assert.equal(faceSize(160, 'medium'), 256);
  assert.equal(faceSize(2000, 'low'), 256);
  assert.equal(faceSize(2000, 'high'), 1024);
  assert.ok(lensPixelsPer90(Math.PI, 400) < lensPixelsPer90(1.2, 400));
});

test('nine panes: six cameras, three info corners, a cube net around the front', () => {
  assert.equal(panes.length, 9);
  assert.deepEqual(cameraPanes.map(p => p.id).sort(), ['back', 'down', 'front', 'left', 'right', 'up']);
  assert.deepEqual(panes.filter(p => !p.dir).map(p => p.id), ['chat', 'monitor', 'storage']);
  assert.equal(panes[4].id, 'front');
  const pane = id => panes.find(p => p.id === id);
  const close = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 1e-9);
  const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  // Neighbouring panes meet along one edge: the up pane's bottom edge is the
  // front pane's top edge, and so on.
  assert.ok(close(paneRay(pane('front'), 0, 1, 1), n([0, 1, -1])));
  assert.ok(close(paneRay(pane('up'), 0, -1, 1), n([0, 1, -1])));
  assert.ok(close(paneRay(pane('down'), 0, 1, 1), n([0, -1, -1])));
  assert.ok(close(paneRay(pane('left'), 1, 0, 1), n([-1, 0, -1])));
  assert.ok(close(paneRay(pane('right'), -1, 0, 1), n([1, 0, -1])));
});

test('zooming out past the widest lens opens the monitors; zooming in closes them', () => {
  let s = {zoom: 1, monitors: false, push: 1};
  s = zoomTo(s, 9, 0.4);
  assert.deepEqual(s, {zoom: zoomMax, monitors: false, push: 1});
  s = zoomTo(s, zoomMax * 1.16, 0.4);
  assert.equal(s.monitors, false);
  s = zoomTo(s, zoomMax * 1.16, 0.4);
  assert.equal(s.monitors, true);
  assert.equal(zoomTo(s, zoomMax * 2, 0.4), s);
  s = zoomTo(s, zoomMax * 0.9, 0.4);
  assert.deepEqual(s, {zoom: zoomMax, monitors: false, push: 1});
  assert.equal(zoomTo(s, 0.1, 0.4).zoom, 0.4);
});

test('the view switch cycles default, 360°, monitors', () => {
  let s = {zoom: 0.7, monitors: false};
  assert.equal(modeOf(s), 'default');
  s = nextMode(s);
  assert.equal(modeOf(s), 'wide');
  s = nextMode(s);
  assert.equal(modeOf(s), 'monitors');
  s = nextMode(s);
  assert.equal(modeOf(s), 'default');
  assert.equal(s.zoom, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFx, fxLife, fxMax, lifeOf, chips, flyPoint, flight, drawFx } from '../next/fx.js';

test('effects end after their life and unknown kinds are ignored', () => {
  const fx = createFx();
  fx.add('mine', 1, {point: [0, 0, 0]});
  fx.add('nope', 1);
  assert.equal(fx.live(1.1).length, 1);
  assert.equal(fx.live(1 + fxLife.mine + 0.01).length, 0);
});

test('an effect from a later clock (a reboot resets the age) is dropped', () => {
  const fx = createFx();
  fx.add('hit', 50, {point: [0, 0, 0]});
  assert.equal(fx.live(0.1).length, 0);
});

test('the queue keeps only the newest effects', () => {
  const fx = createFx();
  for (let i = 0; i < fxMax + 10; i++) fx.add('drop', 0, {point: [i, 0, 0]});
  const list = fx.live(0);
  assert.equal(list.length, fxMax);
  assert.equal(list[0].point[0], 10);
});

test('chips start at the block and spread out', () => {
  const e = {kind: 'mine', at: 0, point: [1, 2, 3], seed: 5};
  for (const c of chips(e, 0)) assert.deepEqual(c.point, [1, 2, 3]);
  for (const c of chips(e, 0.3)) assert.ok(Math.hypot(...c.point.map((v, i) => v - e.point[i])) > 0.3);
  assert.deepEqual(chips(e, 0.2), chips(e, 0.2));
});

test('a picked-up piece reaches the hull by the end of its flight', () => {
  const e = {kind: 'pickup', at: 0, point: [4, 0, 0]};
  assert.deepEqual(flyPoint(e, 0, [0, 0, 0]), [4, 0, 0]);
  const end = flyPoint(e, flight * fxLife.pickup, [0, 0, 0]);
  assert.ok(Math.hypot(...end) < 1e-9);
  assert.equal(lifeOf(e, 10), 1);
});

test('every kind draws, with and without reduced motion, off-screen points too', () => {
  const calls = [];
  const ctx = new Proxy({}, {get: (t, k) => (k in t ? t[k] : (...a) => { calls.push(k); return {addColorStop() {}}; }), set: (t, k, v) => { t[k] = v; return true; }});
  const fx = createFx();
  for (const kind of Object.keys(fxLife)) fx.add(kind, 0, {point: [1, 0, 0], power: 0.5});
  for (const reduced of [false, true]) for (const now of [0.01, 0.2, 0.4]) {
    drawFx(ctx, fx.live(now), now, p => [p[0] * 10, p[1] * 10], 2, {w: 100, h: 80, cx: 50, cy: 40, hull: [0, 0, 0], reduced});
    drawFx(ctx, fx.live(now), now, () => null, 2, {w: 100, h: 80, cx: 50, cy: 40, hull: [0, 0, 0], reduced});
  }
  assert.ok(calls.includes('fillRect'));
  assert.ok(calls.includes('fillText'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFx, fxLife, fxMax, lifeOf, chips, flyPoint, flight, drawFx, shards } from '../next/fx.js';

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
  for (const reduced of [false, true]) for (const now of [0.01, 0.2, 0.4]) for (const cell of [undefined, 24]) {
    drawFx(ctx, fx.live(now), now, p => [p[0] * 10, p[1] * 10], 2, {w: 100, h: 80, cx: 50, cy: 40, hull: [0, 0, 0], reduced, cell});
    drawFx(ctx, fx.live(now), now, () => null, 2, {w: 100, h: 80, cx: 50, cy: 40, hull: [0, 0, 0], reduced, cell});
  }
  assert.ok(calls.includes('fillRect'));
  assert.ok(calls.includes('fillText'));
});

// A recording context: the fill calls only.
function recorder() {
  const fills = [];
  const ctx = new Proxy({}, {get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'fillRect') fills.push(a); return {addColorStop() {}}; }), set: (t, k, v) => { t[k] = v; return true; }});
  return {ctx, fills};
}

test('on the 2D map a mined block flashes its whole cell and breaks into quarters', () => {
  const {ctx, fills} = recorder();
  drawFx(ctx, [{kind: 'mine', at: 0, point: [1, 0, 0], seed: 1}], 0.05, p => [p[0] * 24, p[1] * 24, p[2]], 2, {w: 100, h: 80, cx: 0, cy: 0, hull: [0, 0, 0], cell: 24});
  assert.ok(fills.some(([, , w, h]) => w === 24 && h === 24), 'a cell-sized flash');
  const e = {at: 0, seed: 1};
  assert.equal(shards(e, 0).length, 4);
  // The quarters move apart from the cell and fall.
  for (const [a, b] of shards(e, 0)) assert.equal(Math.abs(a), 0.25), assert.equal(Math.abs(b), 0.25);
  const later = shards(e, 0.45);
  assert.ok(later.every(([a]) => Math.abs(a) > 0.25));
  assert.ok(later.every(([, b], i) => b < shards(e, 0.2)[i][1]));
});

test('a block mined off the 2D map plane shows nothing there', () => {
  const {ctx, fills} = recorder();
  drawFx(ctx, [{kind: 'mine', at: 0, point: [1, 0, 3], seed: 1}], 0.05, p => [p[0] * 24, p[1] * 24, p[2]], 2, {w: 100, h: 80, cx: 0, cy: 0, hull: [0, 0, 0], cell: 24});
  assert.equal(fills.length, 0);
});

test('a mineral blast flashes and rings even far from the hull', () => {
  const fx = createFx();
  fx.add('blast', 0, {point: [3, 0, 0], seed: 2});
  assert.equal(fx.live(fxLife.blast - 0.01).length, 1);
  const {ctx, fills} = recorder();
  drawFx(ctx, fx.live(0.3), 0.3, p => [p[0] * 24, p[1] * 24, p[2]], 2, {w: 100, h: 80, cx: 0, cy: 0, hull: [0, 0, 0], cell: 24});
  assert.ok(fills.length > 28);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountPose, recoil, flash, missilePoint, bombPoint, flightSeconds, dropSeconds } from '../next/turret.js';

test('mounting rises, then unfolds with an overshoot, blinking until ready', () => {
  assert.deepEqual(mountPose(0), {rise: 0, unfold: 0, blink: 0, ready: false});
  const mid = mountPose(0.3);
  assert.ok(mid.rise > 0.5 && mid.rise < 1 && mid.unfold === 0);
  assert.ok(Math.max(...[0.7, 0.8, 0.9].map(p => mountPose(p).unfold)) > 1, 'overshoots');
  assert.deepEqual(mountPose(1), {rise: 1, unfold: 1, blink: 0, ready: true});
  assert.deepEqual(mountPose(5), mountPose(1));
  assert.ok(new Set(Array.from({length: 14}, (_, i) => mountPose(i / 14).blink)).size === 2);
});

test('recoil and flash peak at the shot and fade', () => {
  assert.equal(recoil(-1), 0);
  assert.equal(recoil(NaN), 0);
  assert.equal(recoil(0.05), 1);
  assert.ok(recoil(0.4) < 0.01);
  assert.equal(flash(0), 1);
  assert.equal(flash(0.1), 0);
});

test('a missile arcs from the pod to the target; a bomb falls to rest', () => {
  const from = [0, 0, 0], to = [4, 0, 0], up = [0, 1, 0];
  assert.deepEqual(missilePoint(from, to, 0, up, 1), from);
  assert.deepEqual(missilePoint(from, to, 1, up, 1), to);
  assert.deepEqual(missilePoint(from, to, 0.5, up, 1), [2, 1, 0]);
  assert.deepEqual(missilePoint(from, to, 2, up, 1), to);
  assert.deepEqual(bombPoint([0, 1, 0], [0, 0, 0], 0), [0, 1, 0]);
  assert.deepEqual(bombPoint([0, 1, 0], [0, 0, 0], dropSeconds), [0, 0, 0]);
  assert.ok(flightSeconds > 0.2 && flightSeconds < 1);
});

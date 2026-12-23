import assert from 'node:assert/strict';
import { test } from 'node:test';
import { volumeSteps, nextVolume, readVolume, volumeLabel, createGate, cueShape, gaps } from '../next/sfx.js';

test('the sound setting cycles 100% → 50% → off and back', () => {
  assert.equal(nextVolume(1), 0.5);
  assert.equal(nextVolume(0.5), 0);
  assert.equal(nextVolume(0), 1);
  assert.equal(nextVolume(0.3), 1);
  assert.deepEqual(volumeSteps.map(volumeLabel), ['소리 · 100%', '소리 · 50%', '소리 · 끔']);
});
test('a stored volume is read back, anything else starts at full', () => {
  assert.equal(readVolume('0'), 0);
  assert.equal(readVolume('0.5'), 0.5);
  assert.equal(readVolume(null), 1);
  assert.equal(readVolume(''), 1);
  assert.equal(readVolume('loud'), 1);
  assert.equal(readVolume('0.7'), 1);
});
test('each cue waits its own gap before sounding again', () => {
  const gate = createGate();
  assert.equal(gate('cut', 10), true);
  assert.equal(gate('cut', 10 + gaps.cut / 2), false);
  assert.equal(gate('pickup', 10), true, 'another cue is not held back');
  assert.equal(gate('cut', 10 + gaps.cut + 0.001), true);
  assert.equal(gate('warn', 0), true);
  assert.equal(gate('warn', gaps.warn - 0.01), false);
});
test('all five cues have a shape, and a harder hit is louder and lower', () => {
  for (const kind of ['cut', 'pickup', 'hit', 'warn', 'portal']) assert.ok(cueShape(kind), kind);
  assert.equal(cueShape('nothing'), null);
  const light = cueShape('hit', 0.05), hard = cueShape('hit', 1);
  assert.ok(hard.level > light.level);
  assert.ok(hard.from < light.from);
  assert.ok(cueShape('hit', 5).level === hard.level, 'power is capped at 1');
});

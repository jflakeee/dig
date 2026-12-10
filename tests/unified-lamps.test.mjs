import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lampDirections, maxLamps, lampWorld, darkShare } from '../next/lamps.js';
import { upgrades, viewReach, lampCount } from '../next/upgrades.js';

test('lamps go left, right, up, down, the diagonals, then back', () => {
  assert.deepEqual(lampDirections.map(l => l.label),
    ['좌', '우', '상', '하', '좌상', '우상', '우하', '좌하', '후']);
  for (const {dir} of lampDirections) assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-9);
});

test('each lamp darkens less of the sphere and all of them leave nothing dark', () => {
  const shares = Array.from({length: maxLamps + 1}, (_, n) => darkShare(n));
  for (let n = 1; n <= maxLamps; n++) assert.ok(shares[n] < shares[n - 1], 'lamp ' + n);
  assert.equal(shares[maxLamps], 0);
  assert.ok(shares[maxLamps - 1] > 0, 'every lamp is needed');
});

test('fitted lamps light up to nine directions and widen the view to 30 cells', () => {
  assert.equal(upgrades.lamps, undefined);
  const lamp = {kind: 'mount_lamp', durability: 100};
  const fit = n => ({marketTime: 0, mounts: [...Array(n).fill(lamp), null]});
  assert.deepEqual([0, 1, 5, maxLamps, 12].map(n => lampCount(fit(n))), [0, 1, 5, maxLamps, maxLamps]);
  assert.deepEqual([0, 1, 5, 12].map(n => viewReach(fit(n))), [15, 18, 30, 30]);
  // Still mounting or broken lamps give no light.
  assert.equal(lampCount({marketTime: 0, mounts: [{...lamp, readyAt: 3}, {...lamp, durability: 0}]}), 0);
});

test('lamp directions follow the view', () => {
  const [left, , up] = lampWorld(3, [0, 0, -1], [0, 1, 0], [1, 0, 0]);
  assert.deepEqual(left.map(v => v + 0), [0, 0, 1]);
  assert.deepEqual(up.map(v => v + 0), [0, 1, 0]);
  assert.equal(lampWorld(99, [1, 0, 0], [0, 1, 0], [0, 0, 1]).length, maxLamps);
});

test('a version-29 save with more lamps than directions keeps nine, now as lamp pieces', async t => {
  const { readSave, saveKey, saveVersion } = await import('../next/save.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  const clean = readSave();
  data.set(saveKey, JSON.stringify({...clean, version: 29, upgrades: {...clean.upgrades, lamps: 20}}));
  const s = readSave();
  assert.equal(s.version, saveVersion);
  assert.equal(s.mounts.filter(p => p?.kind === 'mount_lamp').length + s.finds.filter(p => p.kind === 'mount_lamp').length, maxLamps);
});

test('lamp brightness climbs until the whole chunk is lit, then stops', async () => {
  const { glowLight, glowMax, chunkDiagonal } = await import('../next/lamps.js');
  const { upgrades, upgradeCost } = await import('../next/upgrades.js');
  assert.equal(upgrades.glow.max, glowMax);
  assert.equal(upgradeCost({upgrades: {glow: glowMax}}, 'glow'), null);
  const levels = Array.from({length: glowMax + 1}, (_, g) => glowLight(g));
  for (let g = 1; g <= glowMax; g++) {
    assert.ok(levels[g].intensity > levels[g - 1].intensity && levels[g].fill > levels[g - 1].fill && levels[g].fog < levels[g - 1].fog);
  }
  // Even with the shortest view (15 cells) the top level's work lamp reaches past a chunk's diagonal.
  assert.ok(15 + 8 + levels[glowMax].distance >= chunkDiagonal);
  assert.ok(15 + 8 + levels[glowMax - 1].distance < chunkDiagonal + 5);
  assert.deepEqual(glowLight(99), levels[glowMax]);
  assert.equal(levels[0].fill, 0.02, 'level 0 is the old faint fill');
});

test('few sweeping lamps widen their cones', async () => {
  const { sweepAngle, lampAngle } = await import('../next/lamps.js');
  assert.ok(sweepAngle(1) > sweepAngle(3) && sweepAngle(3) > sweepAngle(4));
  assert.equal(sweepAngle(9), lampAngle);
  assert.ok(sweepAngle(1) < Math.PI / 2);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lampDirections, maxLamps, lampWorld, darkShare } from '../next/lamps.js';
import { upgrades, upgradeCost, validUpgrades, viewReach } from '../next/upgrades.js';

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

test('the upgrade stops once every direction is lit', () => {
  assert.equal(upgrades.lamps.max, maxLamps);
  assert.equal(upgradeCost({upgrades: {lamps: maxLamps}}, 'lamps'), null);
  assert.ok(upgradeCost({upgrades: {lamps: maxLamps - 1}}, 'lamps'));
  const u = {body: 0, wagon: 0, drills: 0, bore: 0, collector: 0, reach: 0, lamps: maxLamps};
  assert.ok(validUpgrades(u));
  assert.ok(!validUpgrades({...u, lamps: maxLamps + 1}));
  assert.equal(viewReach({upgrades: {lamps: maxLamps}}), 30);
});

test('lamp directions follow the view', () => {
  const [left, , up] = lampWorld(3, [0, 0, -1], [0, 1, 0], [1, 0, 0]);
  assert.deepEqual(left.map(v => v + 0), [0, 0, 1]);
  assert.deepEqual(up.map(v => v + 0), [0, 1, 0]);
  assert.equal(lampWorld(99, [1, 0, 0], [0, 1, 0], [0, 0, 1]).length, maxLamps);
});

test('a version-29 save with more lamps than directions keeps nine', async t => {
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
  assert.deepEqual([readSave().version, readSave().upgrades.lamps], [saveVersion, maxLamps]);
});

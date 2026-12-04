import assert from 'node:assert/strict';
import { energyGain } from '../next/energy.js';
import { test } from 'node:test';
import { devices, pickTarget, laserCells, blastCells } from '../next/devices.js';
import { craftRecipes } from '../next/craft.js';
import { slots, mountSeconds } from '../next/equipment.js';
import { commit, readSave, saveKey } from '../next/save.js';
import { createWorld } from '../next/world.js';

function mockStorage(t) {
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  return data;
}

test('every device is craftable, fits a slot and mounts in 3–8 seconds', () => {
  for (const [id, spec] of Object.entries(devices)) {
    assert.ok(craftRecipes[id], id);
    assert.equal(slots[id].slot, spec.slot);
    assert.ok(mountSeconds[id] >= 3 && mountSeconds[id] <= 8);
    assert.ok(spec.energy > 0 && spec.period > 0);
  }
});

test('targets: minerals first, then the nearest, within range and past the drills', () => {
  const cells = [3, 0, 0, 5, 0, 0, 1, 0, 0, 9, 0, 0];
  const mineral = x => x === 5;
  assert.deepEqual(pickTarget(cells, [0.5, 0.5, 0.5], 6, 1.5, mineral), [5, 0, 0]);
  assert.deepEqual(pickTarget(cells, [0.5, 0.5, 0.5], 6, 1.5, () => false), [3, 0, 0]);
  assert.equal(pickTarget(cells, [0.5, 0.5, 0.5], 2, 1.5, () => false), null);
});

test('the laser burns its first three solid cells along the line; a blast takes its sphere', () => {
  const solid = (x, y, z) => y === 0 && z === 0 && x >= 3 && x !== 5;
  assert.deepEqual(laserCells(solid, [0.5, 0.5, 0.5], [3, 0, 0], 3, 6), [[3, 0, 0], [4, 0, 0], [6, 0, 0]]);
  const all = blastCells(() => true, [0.5, 0.5, 0.5], 1.5);
  assert.ok(all.every(([x, y, z]) => Math.hypot(x, y, z) <= 1.5));
  assert.equal(all.length, 7 + 12);
});

test('a strike spends energy and wear once; far yields drop in place, near ones are collected', async t => {
  const data = mockStorage(t);
  const laser = {id: 'L', kind: 'mining_laser', variant: 'standard', durability: 100};
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], mounts: [laser, null, null, null, null, null]}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  for (const z of [2, 5]) world.dig(0, 0, z);
  const before = readSave();
  const s = await commit(before.revision, {type: 'strike', device: 'mining_laser', cells: [[0, 0, 2], [0, 0, 5]]},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
  // The shot costs its energy; each broken block gives its dust back.
  assert.equal(s.energy, before.energy - devices.mining_laser.energy + 2 * energyGain.strike);
  assert.equal(s.mounts[0].durability, 99);
  assert.equal(s.blocksMined, before.blocksMined + 2);
  // The cell 1.5 m out was drawn in; the one 4.5 m out lies settled where it was.
  const dropped = s.session.world.chunks.flatMap(c => c.ejected ?? []);
  assert.ok(dropped.length >= 1);
  assert.ok(dropped.every(e => e.point[2] === 5.5 && e.speed.every(v => v === 0) && e.cooldown === 0));
  assert.ok(s.rocks + Object.values(s.minerals).reduce((a, b) => a + b, 0) >= 1);
});

test('a strike needs a fitted, mounted device and its energy', async t => {
  const data = mockStorage(t);
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  world.dig(0, 0, 2);
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  const op = {type: 'strike', device: 'mining_laser', cells: [[0, 0, 2]]};
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  await assert.rejects(commit(readSave().revision, op, session), /원격 장치/);
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], marketTime: 0,
    mounts: [{id: 'L', kind: 'mining_laser', variant: 'standard', durability: 100, readyAt: 9}, null, null, null, null, null]}));
  await assert.rejects(commit(readSave().revision, op, session), /원격 장치/);
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], energy: 1,
    mounts: [{id: 'L', kind: 'mining_laser', variant: 'standard', durability: 100}, null, null, null, null, null]}));
  await assert.rejects(commit(readSave().revision, op, session), /에너지 부족/);
});

test('a flare spends its energy and wear when fired and breaks nothing', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { devices } = await import('../next/devices.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  const flare = {id: 'F', kind: 'flare', variant: 'standard', durability: 100};
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], mounts: [flare, null, null, null, null, null], findLog: ['flare']}));
  const before = readSave();
  const s = await commit(before.revision, {type: 'fire-device', device: 'flare'});
  assert.equal(s.energy, before.energy - devices.flare.energy);
  assert.equal(s.mounts[0].durability, 99);
  assert.equal(s.blocksMined, before.blocksMined);
  assert.ok(devices.flare.life > 0 && devices.flare.range > 0);
});

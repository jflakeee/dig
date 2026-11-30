import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lumpAt, looseLumps, lumpLimit } from '../next/crumble.js';

// A solid world with a carved shell around a 2×2×2 lump at the origin.
const lump = new Set(['0,0,0', '1,0,0', '0,1,0', '1,1,0', '0,0,1', '1,0,1', '0,1,1', '1,1,1']);
const solid = (x, y, z) => lump.has([x, y, z].join()) || Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5), Math.abs(z - 0.5)) > 2;

test('a lump cut off from the rock mass is found whole', () => {
  assert.equal(lumpAt(solid, [0, 0, 0]).length, 8);
});

test('a cell still joined to the mass is not a lump', () => {
  assert.equal(lumpAt(solid, [3, 0, 0]), null);
  assert.equal(lumpAt(() => true, [0, 0, 0]), null);
  assert.equal(lumpAt(solid, [-1, 0, 0]), null);
  assert.ok(lumpLimit >= 8);
});

test('the loose lumps beside a cut are returned once, within the cap', () => {
  const cut = [[-1, 0, 0], [-1, 1, 0]];
  const loose = looseLumps(solid, cut);
  assert.equal(loose.length, 8);
  assert.equal(new Set(loose.map(c => c.join())).size, 8);
  assert.equal(looseLumps(solid, cut, 4).length, 0);
});

test('a crumble pays its cells once; far ones drop where they were', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { createWorld } = await import('../next/world.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  for (const z of [2, 6]) world.dig(0, 0, z);
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  const before = readSave();
  const s = await commit(before.revision, {type: 'crumble', cells: [[0, 0, 2], [0, 0, 6]]}, session);
  assert.equal(s.blocksMined, before.blocksMined + 2);
  assert.equal(s.energy, before.energy);
  assert.ok(s.session.world.chunks.flatMap(c => c.ejected ?? []).every(e => e.point[2] === 6.5));
  // Saved again with the same cells: nothing more is paid.
  const again = await commit(s.revision, {type: 'crumble', cells: [[0, 0, 2]]}, session);
  assert.equal(again.blocksMined, s.blocksMined);
});

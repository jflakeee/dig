import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey } from '../next/save.js';
import { createWorld } from '../next/world.js';
import { owned, held } from '../next/craft.js';
import { load } from '../next/train.js';
import { validVault } from '../next/vault.js';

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
const sorted = {done: ['mineral_assay', 'sort_portal'], job: null};
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, ...extra}));
const sessionOf = world => {
  const w = world.snapshot();
  delete w.seed;
  return {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w};
};

test('sorting needs its study; a sorted kind skips the hold and every hundredth is the fee', async t => {
  const data = mockStorage(t);
  start(data, {});
  await assert.rejects(commit(0, {type: 'route', mineral: 'rock', on: true}), /분류 포탈/);
  start(data, {topics: sorted});
  let s = await commit(0, {type: 'route', mineral: 'rock', on: true});
  assert.deepEqual(s.vault.route, ['rock']);
  // A seedless world yields rock: 120 cells go to the store, not the hold.
  const world = createWorld(true, () => 0);
  const cells = [];
  for (let i = 0; i < 120; i++) cells.push([2 + (i % 10), Math.floor(i / 10) % 12, 4]);
  for (let i = 0; i < cells.length; i += 60) {
    const batch = cells.slice(i, i + 60);
    for (const c of batch) world.dig(...c);
    s = await commit(s.revision, {type: 'drill', cell: batch[0], cells: batch}, sessionOf(world));
  }
  assert.equal(s.rocks, 0);
  assert.equal(s.vault.moved, 120);
  assert.equal(s.vault.minerals.rock, 119);
  assert.equal(load(s), 0);
  assert.equal(owned(s, 'rock'), 119);
  assert.equal(held(s, 'rock'), 0);
});

test('upgrades spend the hold first, then the store; withdrawing fills the hold', async t => {
  const data = mockStorage(t);
  start(data, {topics: sorted, rocks: 5, minerals: {iron: 1}, mineralLog: ['rock', 'iron'],
    vault: {route: [], minerals: {rock: 10, iron: 9}, moved: 19}});
  // Wagon level 1: iron 3, rock 8.
  let s = await commit(0, {type: 'upgrade', id: 'wagon'});
  assert.deepEqual([s.rocks, s.minerals.iron ?? 0, s.vault.minerals.rock, s.vault.minerals.iron], [0, 0, 7, 7]);
  s = await commit(s.revision, {type: 'withdraw', mineral: 'iron', count: 50});
  assert.deepEqual([s.minerals.iron, s.vault.minerals.iron ?? 0], [7, 0]);
  await assert.rejects(commit(s.revision, {type: 'withdraw', mineral: 'iron', count: 5}), /꺼낼 수 없습니다/);
});

test('a version-38 save gains an empty store; a malformed one is refused', t => {
  const data = mockStorage(t);
  const {vault, ...old} = readSave();
  data.set(saveKey, JSON.stringify({...old, version: 38}));
  assert.deepEqual(readSave().vault, {route: [], minerals: {}, moved: 0});
  assert.ok(!validVault({route: ['gold_bar'], minerals: {}, moved: 0}));
  assert.ok(!validVault({route: [], minerals: {iron: 0}, moved: 0}));
});

test('tidiness counts sorted kinds that hold something, and eight add the ending line', async () => {
  const { tidiness } = await import('../next/vault.js');
  const { withWarehouseLine, endingLine } = await import('../next/pure.js');
  const s = {vault: {route: ['iron', 'gold', 'coal'], minerals: {iron: 3, gold: 0, coal: 1, copper: 9}, moved: 0}};
  assert.equal(tidiness(s), 2);
  assert.deepEqual(withWarehouseLine(['a'], [], 7), ['a']);
  assert.deepEqual(withWarehouseLine(['a'], [], 8), ['a', endingLine]);
});

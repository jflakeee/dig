import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { tiers, branches, treeOpen, validTree, trimTree, bankCapOf, studyTime } from '../next/echo-tree.js';
import { recastKit } from '../next/recast.js';
import { energyCapOf, addEnergy, validEnergy } from '../next/energy.js';
import { lumpSize, resonanceSecondsOf } from '../next/resonance.js';
import { upgradeCost, echoBoost } from '../next/upgrades.js';
import { bank } from '../next/offline.js';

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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, ...extra}));
const withTree = tree => ({recast: {count: 1, echo: 12, mined: 0, tree}});

test('five tiers of two branches open at 1, 3, 5, 8 and 12 echo', () => {
  assert.equal(tiers.length, 5);
  assert.equal(Object.keys(branches).length, 10);
  assert.deepEqual([0, 1, 2, 3, 5, 8, 11, 12, 99].map(treeOpen), [0, 1, 1, 2, 3, 4, 4, 5, 5]);
  assert.ok(validTree(['a', null, 'b'], 5));
  assert.ok(!validTree(['a', 'b'], 1));
  assert.ok(!validTree(['c'], 5));
  assert.deepEqual(trimTree(['a', 'b', 'a', null], 3), ['a', 'b']);
  assert.deepEqual(trimTree([null, null], 5), []);
});

test('a tier takes its first pick at once and changes only on a recast', async t => {
  const data = mockStorage(t);
  start(data, {blocksMined: 180000, recast: {count: 1, echo: 1, mined: 60000, tree: []}});
  await assert.rejects(commit(0, {type: 'pick-branch', tier: 1, side: 'a'}), /고를 수 없는/);
  await assert.rejects(commit(0, {type: 'pick-branch', tier: 0, side: 'c'}), /고를 수 없는/);
  let s = await commit(0, {type: 'pick-branch', tier: 0, side: 'b'});
  assert.deepEqual(s.recast.tree, ['b']);
  await assert.rejects(commit(s.revision, {type: 'pick-branch', tier: 0, side: 'a'}), /재주조 때/);
  // Echo 2 opens nothing new: tier 1 needs 3.
  await assert.rejects(commit(s.revision, {type: 'recast', confirm: true, tree: ['b', 'a']}), /고를 수 없는/);
  s = await commit(s.revision, {type: 'recast', confirm: true});
  assert.deepEqual(s.recast, {count: 2, echo: 2, mined: 240000, tree: ['b']});
  assert.equal(s.credits, 1000);
  // A recast with new picks changes the branch.
  data.set(saveKey, JSON.stringify({...readSave(), blocksMined: 300000}));
  s = await commit(s.revision, {type: 'recast', confirm: true, tree: ['a']});
  assert.deepEqual([s.recast.echo, s.recast.tree, s.credits], [3, ['a'], 0]);
  assert.deepEqual({...s.minerals, rock: s.rocks}, recastKit(3, true));
  s = await commit(s.revision, {type: 'pick-branch', tier: 1, side: 'b'});
  assert.deepEqual(s.recast.tree, ['a', 'b']);
  assert.equal(readSave().recast.tree.length, 2);
});

test('branch effects', () => {
  const none = withTree([]);
  // Quick start: two more levels, up to 12.
  assert.deepEqual(recastKit(5, true), recastKit(6, true));
  assert.notDeepEqual(recastKit(1, true), recastKit(1));
  assert.deepEqual(recastKit(1, true), recastKit(2));
  // Long rest and big battery.
  assert.equal(bankCapOf(none), 7200);
  assert.equal(bankCapOf(withTree([null, 'a'])), 14400);
  assert.equal(bank(14000, 3600, 14400), 14400);
  const big = withTree([null, 'b']);
  assert.deepEqual([energyCapOf(none), energyCapOf(big)], [100, 130]);
  const s = {...big, energy: 128};
  addEnergy(s, 5);
  assert.equal(s.energy, 130);
  assert.ok(validEnergy(130, 130) && !validEnergy(130, 100));
  // Long ring and heavy ring.
  assert.deepEqual([resonanceSecondsOf(none), resonanceSecondsOf(withTree([null, null, 'a']))], [13, 18]);
  assert.deepEqual([lumpSize(3), lumpSize(3, withTree([null, null, 'b']))], [150, 225]);
  // Fast study.
  assert.deepEqual([studyTime(none, 60), studyTime(withTree([null, null, null, 'a']), 60)], [60, 30]);
  // Deep echo and cheap upgrades.
  assert.equal(echoBoost(none), 1.6);
  assert.ok(Math.abs(echoBoost(withTree([null, null, null, null, 'a'])) - 1.72) < 1e-9);
  const cost = upgradeCost({upgrades: {bore: 0}, ...none}, 'bore');
  const cheap = upgradeCost({upgrades: {bore: 0}, ...withTree([null, null, null, null, 'b'])}, 'bore');
  for (const k of Object.keys(cost)) assert.equal(cheap[k], Math.ceil(cost[k] * 0.85));
});

test('dropping the big battery on a recast trims the energy; v52 saves pick nothing', async t => {
  const data = mockStorage(t);
  start(data, {blocksMined: 480000, energy: 125, recast: {count: 1, echo: 3, mined: 480000, tree: [null, 'b']}});
  const s = await commit(0, {type: 'recast', confirm: true, tree: [null, 'a']});
  assert.deepEqual([s.recast.tree, s.energy], [[null, 'a'], 100]);
  const {recast: {tree, ...old}, ...rest} = readSave();
  assert.deepEqual(migrations[52]({...rest, recast: old}).recast.tree, []);
});

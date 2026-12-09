import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey } from '../next/save.js';
import { cellsPerStroke, rawCut } from '../next/upgrades.js';
import { echoFor, echoGain, blocksToNextEcho, recastKit, echoBlocks } from '../next/recast.js';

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

test('the echo is the square root of all blocks over 60,000, counted across casts', () => {
  assert.deepEqual([0, 59999, 60000, 240000, 540000, 1500000].map(echoFor), [0, 0, 1, 2, 3, 5]);
  const s = {blocksMined: 90000, recast: {count: 1, echo: 1, mined: 180000}};
  assert.equal(echoGain(s), 1);
  assert.equal(blocksToNextEcho(s), 540000 - 270000);
  assert.equal(echoBlocks, 60000);
});

test('each echo adds 5% to the cut after the soft cap', () => {
  const s = {upgrades: {bore: 3}, recast: {count: 0, echo: 0, mined: 0}};
  assert.equal(rawCut(s), 4);
  assert.equal(cellsPerStroke(s), 4);
  assert.equal(cellsPerStroke({...s, recast: {count: 1, echo: 10, mined: 0}}), 6);
  // Past the cap the boost multiplies the damped cut.
  const big = {upgrades: {bore: 199}};
  assert.equal(cellsPerStroke({...big, recast: {count: 1, echo: 4, mined: 0}}), Math.round(cellsPerStroke(big) * 1.2));
});

test('the starting kit buys bore and body twice per echo and one wagon', () => {
  assert.deepEqual(recastKit(0), {});
  // bore 1..2: iron 3+6, graphite 2+4, rock 6+12; body 1..2: iron 4+8,
  // copper 2+4, rock 10+20; wagon: iron 3, rock 10.
  assert.deepEqual(recastKit(1), {iron: 24, graphite: 6, rock: 58, copper_ore: 6});
  assert.deepEqual(recastKit(5), recastKit(9));
});

test('a recast resets the economy, keeps the rest and pays the kit', async t => {
  const data = mockStorage(t);
  const fitted = {id: 'd', kind: 'mount_drill', variant: 'standard', durability: 100};
  start(data, {blocksMined: 65000, rocks: 500, minerals: {iron: 90, coal: 4}, mineralLog: ['rock', 'iron', 'coal'], elementLog: ['Fe'], credits: 1200,
    upgrades: {body: 3, wagon: 2, bore: 5, collector: 1, reach: 1, glow: 1, exchanger_size: 1, exchanger_link: 1}, wagons: ['wagon-1', 'wagon-2'], wagonCount: 2,
    mounts: [fitted, null, null, null, null, null, null, null, null, null], research: ['layered_foil'], endingsSeen: ['made'],
    elements: {Fe: 40}});
  await assert.rejects(commit(0, {type: 'recast'}), /확인 후/);
  const s = await commit(0, {type: 'recast', confirm: true});
  assert.deepEqual(s.recast, {count: 1, echo: 1, mined: 65000, tree: []});
  assert.deepEqual([s.blocksMined, s.credits, s.wagons.length, s.wagonCount, s.bids.length], [0, 0, 0, 2, 0]);
  assert.ok(Object.values(s.upgrades).every(n => n === 0));
  assert.deepEqual({...s.minerals, rock: s.rocks}, recastKit(1));
  assert.deepEqual([s.research, s.endingsSeen, s.elements], [['layered_foil'], ['made'], {Fe: 40}]);
  // The drill is kept: on a mount if the smaller body has room, else stored.
  assert.equal([...s.mounts, ...s.finds].filter(p => p?.id === 'd').length, 1);
  // No echo left to gain until the next square.
  await assert.rejects(commit(s.revision, {type: 'recast', confirm: true}), /잔향이 없습니다/);
});

test('a version-35 save starts with no echo and a bad record is refused', t => {
  const data = mockStorage(t);
  const {recast, ...old} = readSave();
  data.set(saveKey, JSON.stringify({...old, version: 35}));
  assert.deepEqual(readSave().recast, {count: 0, echo: 0, mined: 0, tree: []});
  data.set(saveKey, JSON.stringify({...old, recast: {count: 0, echo: 2, mined: 0, tree: []}}));
  assert.throws(() => readSave(), /읽을 수 없습니다/);
});

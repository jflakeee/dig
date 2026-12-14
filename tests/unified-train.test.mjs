import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trainLength, capacity, load, wagonsBeyondSafe, baseCapacity, wagonCapacity, wagonOffsets, pointsBack, wagonLoad, wagonLookRadius, wagonRadius } from '../next/train.js';
import { commit, readSave, saveKey, saveVersion } from '../next/save.js';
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
const drilling = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], ...extra});
const wagons = n => Array.from({length: n}, (_, i) => 'wagon-' + (i + 1));

test('the train is 2 m plus 3 m a wagon and carries 120 plus 80 a wagon', () => {
  assert.deepEqual([0, 4, 5].map(n => trainLength({wagons: wagons(n)})), [2, 14, 17]);
  assert.deepEqual([0, 2].map(n => capacity({wagons: wagons(n)})), [baseCapacity, baseCapacity + 2 * wagonCapacity]);
  assert.equal(load({rocks: 3, minerals: {iron: 2, gold: 1}}), 6);
  assert.deepEqual(wagonsBeyondSafe({wagons: wagons(6)}), ['wagon-5', 'wagon-6']);
});

test('a full machine leaves mined pieces where they lie', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(drilling({rocks: baseCapacity})));
  const world = createWorld(true, () => 0);
  world.dig(0, 0, 3);
  const w = world.snapshot();
  delete w.seed;
  const s = await commit(0, {type: 'drill', cell: [0, 0, 3]},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w});
  assert.deepEqual([s.rocks, s.leftBehind, s.blocksMined], [baseCapacity, 1, 1]);
});

test('wagons need only materials, and past 16 m need confirmation', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(drilling({rocks: 70, minerals: {iron: 20}, variants: {'iron:magnetite': 2}})));
  let s = readSave();
  for (let i = 0; i < 4; i++) s = await commit(s.revision, {type: 'add-wagon'});
  // Iron is spent from its first sub-species (hematite) before magnetite.
  assert.deepEqual([s.wagons, trainLength(s), s.rocks, s.minerals.iron, s.variants], [wagons(4), 14, 30, 8, {'iron:magnetite': 2}]);
  await assert.rejects(commit(s.revision, {type: 'add-wagon'}), /16m를 넘습니다/);
  s = await commit(s.revision, {type: 'add-wagon', confirm: true});
  assert.equal(trainLength(s), 17);
  s = await commit(s.revision, {type: 'remove-wagon'});
  assert.deepEqual(s.wagons, wagons(4));
  data.set(saveKey, JSON.stringify({...s, rocks: baseCapacity + 3 * wagonCapacity + 1}));
  await assert.rejects(commit(s.revision, {type: 'remove-wagon'}), /먼저 비워/);
  data.set(saveKey, JSON.stringify({...s, rocks: 2, minerals: {iron: 1}, variants: {}}));
  await assert.rejects(commit(s.revision, {type: 'add-wagon', confirm: true}), /재료가 부족/);
});

test('crossing a chunk with a train over 16 m loses the far wagons and the cargo that no longer fits', async t => {
  const data = mockStorage(t);
  const full = baseCapacity + 6 * wagonCapacity;
  data.set(saveKey, JSON.stringify(drilling({wagons: wagons(6), wagonCount: 6,
    rocks: full - 50, minerals: {gold: 50}})));
  let s = await commit(0, {type: 'cross-chunk'});
  assert.deepEqual(s.wagons, wagons(4));
  assert.equal(load(s), capacity(s));
  assert.deepEqual([s.rocks, s.minerals.gold], [capacity(s) - 50, 50]);
  s = await commit(s.revision, {type: 'cross-chunk'});
  assert.deepEqual(s.wagons, wagons(4));
});

test('a portal too small for wagons leaves every wagon behind', async t => {
  const data = mockStorage(t);
  const start = drilling({wagons: wagons(2), wagonCount: 2, rocks: baseCapacity + 30});
  data.set(saveKey, JSON.stringify(start));
  const wide = await commit(0, {type: 'transit', radius: 2, strength: 1});
  assert.deepEqual(wide.wagons, wagons(2));
  data.set(saveKey, JSON.stringify(start));
  const narrow = await commit(0, {type: 'transit', radius: 0.5, strength: 1});
  assert.deepEqual([narrow.wagons, narrow.rocks], [[], baseCapacity]);
});

test('a version-13 save opens without wagons and malformed train state is rejected', t => {
  const data = mockStorage(t);
  const clean = readSave();
  const old = {...clean, version: 13};
  for (const k of ['wagons', 'wagonCount', 'leftBehind']) delete old[k];
  data.set(saveKey, JSON.stringify(old));
  assert.deepEqual([readSave().version, readSave().wagons, readSave().wagonCount, readSave().leftBehind], [saveVersion, [], 0, 0]);
  for (const bad of [{wagons: ['car']}, {wagons: ['wagon-1', 'wagon-1'], wagonCount: 2}, {wagons: ['wagon-1'], wagonCount: 0}, {leftBehind: -1}]) {
    data.set(saveKey, JSON.stringify({...clean, ...bad}));
    assert.throws(readSave, /원본을 보존/, JSON.stringify(bad));
  }
});

test('driving slows with a fuller hold and more wagons, never below 60%', async () => {
  const { speedFactor, carFill } = await import('../next/train.js');
  assert.equal(speedFactor({rocks: 0, minerals: {}, wagons: []}), 1);
  assert.equal(speedFactor({rocks: baseCapacity, minerals: {}, wagons: []}), 0.75);
  assert.ok(Math.abs(speedFactor({rocks: 0, minerals: {}, wagons: wagons(2)}) - 0.94) < 1e-9);
  assert.equal(speedFactor({rocks: 10000, minerals: {}, wagons: wagons(8)}), 0.6);
  assert.deepEqual(carFill({rocks: baseCapacity + wagonCapacity / 2, minerals: {}, wagons: wagons(2)}), [1, 0.5, 0]);
  assert.deepEqual(carFill({rocks: baseCapacity / 2, minerals: {}, wagons: []}), [0.5]);
});

test('cars pass a chunk boundary in turn and cars past 16 m are left behind', async () => {
  const { crossingCars } = await import('../next/train.js');
  const s = {wagons: wagons(5)};
  assert.deepEqual(crossingCars(s, 0), ['pending', 'pending', 'pending', 'pending', 'pending', 'lost']);
  assert.deepEqual(crossingCars(s, 5), ['passed', 'passed', 'pending', 'pending', 'pending', 'lost']);
  assert.deepEqual(crossingCars(s, 14), ['passed', 'passed', 'passed', 'passed', 'passed', 'lost']);
  assert.deepEqual(crossingCars({wagons: []}, 2), ['passed']);
});

test('a nearly full hold grows a wagon by itself, for its materials, without confirmation', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { capacity } = await import('../next/train.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  const fresh = readSave();
  const full = Math.ceil(capacity({...fresh, wagons: []}) * 0.9);
  data.set(saveKey, JSON.stringify({...fresh, front: 'drill-1', drills: ['drill-1'], rocks: full, minerals: {...fresh.minerals, iron: 3}}));
  const s = await commit(readSave().revision, {type: 'add-wagon', snake: true});
  assert.equal(s.wagons.length, 1);
  assert.equal(s.minerals.iron ?? 0, 0);
  // Not yet nearly full: no growth.
  data.set(saveKey, JSON.stringify({...fresh, front: 'drill-1', drills: ['drill-1'], rocks: 20, minerals: {...fresh.minerals, iron: 3}}));
  await assert.rejects(commit(readSave().revision, {type: 'add-wagon', snake: true}), /아직 차지/);
});

test('a wagon follows the path behind the machine, front first', () => {
  const s = {wagons: wagons(2)};
  assert.deepEqual(wagonOffsets(s), [2.5, 5.5]);
  const path = [[0, 0, 0], [0, 0, -2], [0, 0, -4], [0, 0, -6]];
  assert.deepEqual(pointsBack(path, wagonOffsets(s)), [[0, 0, -2.5], [0, 0, -5.5]]);
  assert.deepEqual(pointsBack(path, [7]), [null]);
});

test('a wagon melting in lava takes only its own cargo', async t => {
  const data = mockStorage(t);
  // Machine full, first wagon full, second holding 100.
  data.set(saveKey, JSON.stringify(drilling({wagons: wagons(2), wagonCount: 2,
    rocks: baseCapacity + wagonCapacity + 100})));
  assert.equal(wagonLoad(readSave(), 1), 100);
  let s = await commit(0, {type: 'melt-wagon', wagon: 'wagon-1'});
  assert.deepEqual([s.wagons, s.rocks], [['wagon-2'], baseCapacity + 100]);
  assert.equal(load(s) <= capacity(s), true);
  await assert.rejects(commit(s.revision, {type: 'melt-wagon', wagon: 'wagon-9'}), /녹을 화물칸이 없습니다/);
});

test('the cargo-hold upgrade draws each wagon wider, never touching the next', () => {
  const sizes = [0, 1, 5, 100].map(n => wagonLookRadius({upgrades: {wagon: n}}));
  assert.equal(sizes[0], wagonRadius);
  assert.ok(sizes[1] > sizes[0] && sizes[2] > sizes[1]);
  // Wagon centres lie 3 m (6 cells) apart.
  assert.ok(sizes[3] * 2 < 6);
});

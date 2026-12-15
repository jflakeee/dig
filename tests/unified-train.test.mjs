import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trainLength, capacity, load, wagonsInReset, baseCapacity, wagonCapacity, wagonOffsets, pointsBack, wagonLoad, wagonLookRadius } from '../next/train.js';
import { commit, readSave, saveKey, saveVersion } from '../next/save.js';
import { createWorld } from '../next/world.js';
import { bodyRadius } from '../next/upgrades.js';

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

test('crossing a chunk loses only the wagons named as left in a reset chunk, with the cargo that no longer fits', async t => {
  const data = mockStorage(t);
  const full = baseCapacity + 6 * wagonCapacity;
  data.set(saveKey, JSON.stringify(drilling({wagons: wagons(6), wagonCount: 6,
    rocks: full - 50, minerals: {gold: 50}})));
  // No wagon in a reset chunk: even a 20 m train keeps every wagon.
  let s = await commit(0, {type: 'cross-chunk', wagons: []});
  assert.deepEqual(s.wagons, wagons(6));
  s = await commit(s.revision, {type: 'cross-chunk', wagons: ['wagon-6', 'wagon-9']});
  assert.deepEqual(s.wagons, wagons(5));
  assert.equal(load(s), capacity(s));
  assert.deepEqual([s.rocks, s.minerals.gold], [capacity(s) - 50, 50]);
  await assert.rejects(commit(s.revision, {type: 'cross-chunk'}), /화물칸 정보/);
});

test('a lost wagon\'s cargo bursts out in every direction, to be collected again', async t => {
  const data = mockStorage(t);
  const world = createWorld(false, undefined, undefined, undefined, undefined, undefined, 7);
  const session = () => ({hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
  const start = JSON.stringify(drilling({wagons: wagons(2), wagonCount: 2, rocks: baseCapacity + 2 * wagonCapacity - 10, minerals: {gold: 10}}));
  data.set(saveKey, start);
  const at = [0.5, 0.5, 0.5];
  const s = await commit(0, {type: 'cross-chunk', wagons: ['wagon-2'], at}, session());
  assert.deepEqual(s.wagons, wagons(1));
  const flung = s.session.world.chunks.flatMap(c => c.ejected ?? []).filter(e => e.id.startsWith('wagon:'));
  // A full wagon's worth (rocks first) is lost; up to 64 of those pieces fly out.
  assert.equal(flung.length, 64);
  assert.ok(flung.every(e => e.mineral === 'rock' && Math.hypot(...e.speed) >= 2 && e.point.join() === at.join()));
  // Every way: some go up, some down, some each side.
  for (const k of [0, 1, 2]) assert.ok(flung.some(e => e.speed[k] > 1) && flung.some(e => e.speed[k] < -1), 'axis ' + k);
  // On the 2D map they spread over the plane only.
  data.set(saveKey, start);
  const flat = await commit(0, {type: 'cross-chunk', wagons: ['wagon-2'], at, plane: 2}, session());
  assert.ok(flat.session.world.chunks.flatMap(c => c.ejected ?? []).filter(e => e.id.startsWith('wagon:')).every(e => e.speed[2] === 0));
});

test('a wagon is lost only when its centre lies in a reset chunk, wherever it is in the train', () => {
  const world = createWorld(false, undefined, undefined, undefined, undefined, undefined, 7);
  const s = {wagons: wagons(9)};
  // A straight run along x; wagon offsets are metres, two cells a metre.
  const at = x => [x, 0.5, 0.5];
  const spots = wagonOffsets(s).map(d => at(60 - d * 2));
  // Into chunk x=2 (cells 49..80): chunk x=0 (cells -15..16) resets.
  const reset = world.stream(at(60));
  assert.deepEqual(reset, ['0,0,0']);
  // Only wagons 8 and 9 (cells 13 and 7) sit in it; the rest of the 29 m train stays.
  assert.deepEqual(wagonsInReset(s, spots, reset, world.chunkKey), ['wagon-8', 'wagon-9']);
  // The same train folded back over itself stays in kept chunks: nothing is lost.
  const folded = spots.map(([x]) => at(Math.max(x, 20)));
  assert.deepEqual(wagonsInReset(s, folded, reset, world.chunkKey), []);
  // Unknown positions and moves without a reset lose nothing.
  assert.deepEqual(wagonsInReset(s, [null], reset, world.chunkKey), []);
  assert.deepEqual(wagonsInReset(s, spots, [], world.chunkKey), []);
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

test('a wagon is drawn at 90% of the machine hull', () => {
  for (const body of [0, 3]) {
    const s = {upgrades: {body, wagon: 5}};
    assert.equal(wagonLookRadius(s), 0.9 * bodyRadius(s));
  }
});

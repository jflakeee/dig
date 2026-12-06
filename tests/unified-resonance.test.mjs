import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey } from '../next/save.js';
import { createWorld } from '../next/world.js';
import { resonanceGap, lumpSize, lumpMineral, offPath, validResonance } from '../next/resonance.js';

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
const sessionOf = world => {
  const w = world.snapshot();
  delete w.seed;
  return {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w};
};
const ready = {count: 0, caught: 0, nextAt: 0, cell: null, until: 0};

test('windows come 75-210 s apart, lumps are fifty strokes, rock rings as iron', () => {
  for (let i = 0; i < 50; i++) assert.ok(resonanceGap(7, i) >= 75 && resonanceGap(7, i) <= 210);
  assert.deepEqual([lumpSize(1), lumpSize(4), lumpSize(200)], [50, 200, 10000]);
  assert.deepEqual([lumpMineral('rock'), lumpMineral('coal')], ['iron', 'coal']);
  // 20-60° off the heading, never on it.
  for (const [a, b] of [[0, 0], [0.99, 0.3], [0.5, 0.7]]) {
    const d = offPath([0, 0, 1], [1, 0, 0], [0, 1, 0], a, b);
    const deg = Math.acos(d[2] / Math.hypot(...d)) * 180 / Math.PI;
    assert.ok(deg >= 19.9 && deg <= 60.1, String(deg));
  }
  assert.ok(validResonance(ready) && !validResonance({...ready, caught: 1}));
});

test('a window opens only when due, on a solid block in reach, and pays once in time', async t => {
  const data = mockStorage(t);
  start(data, {resonance: {...ready, nextAt: 50}});
  const world = createWorld(true, () => 0);
  world.dig(0, 0, 1);
  let session = sessionOf(world);
  await assert.rejects(commit(0, {type: 'resonate', cell: [3, 0, 5]}, session), /아직/);
  start(data, {resonance: ready});
  await assert.rejects(commit(0, {type: 'resonate', cell: [0, 0, 1]}, session), /블록이 아닙니다/);
  await assert.rejects(commit(0, {type: 'resonate', cell: [0, 0, 14]}, session), /블록이 아닙니다/);
  let s = await commit(0, {type: 'resonate', cell: [3, 0, 5]}, session);
  assert.deepEqual([s.resonance.cell, s.resonance.until, s.resonance.count], [[3, 0, 5], 13, 1]);
  assert.ok(s.resonance.nextAt >= 13 + 75);
  // A second one waits for the next time.
  await assert.rejects(commit(s.revision, {type: 'resonate', cell: [2, 0, 5]}, session), /아직/);
  const iron = s.minerals.iron ?? 0;
  world.dig(3, 0, 5);
  session = sessionOf(world);
  s = await commit(s.revision, {type: 'drill', cell: [3, 0, 5], cells: [[3, 0, 5]]}, session);
  assert.equal(s.minerals.iron - iron, 50);
  assert.deepEqual([s.resonance.cell, s.resonance.caught], [null, 1]);
});

test('a block broken after its window pays only itself', async t => {
  const data = mockStorage(t);
  start(data, {marketTime: 20, resonance: {...ready, count: 1, cell: [3, 0, 5], until: 13, nextAt: 100}});
  const world = createWorld(true, () => 0);
  world.dig(3, 0, 5);
  const s = await commit(0, {type: 'drill', cell: [3, 0, 5], cells: [[3, 0, 5]]}, sessionOf(world));
  assert.equal(s.minerals.iron ?? 0, 0);
  assert.deepEqual([s.resonance.cell, s.resonance.caught], [null, 0]);
});

test('a version-36 save gets its first window 90 s ahead', t => {
  const data = mockStorage(t);
  const {resonance, ...old} = readSave();
  data.set(saveKey, JSON.stringify({...old, version: 36, marketTime: 40}));
  assert.deepEqual(readSave().resonance, {count: 0, caught: 0, nextAt: 130, cell: null, until: 0});
});

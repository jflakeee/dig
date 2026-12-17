import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderCells, layoutProbes, validLayout, nearestCells, reachKeep, uniqueCells } from '../next/layout.js';
import { topics } from '../next/research.js';
import { commit, readSave, saveKey } from '../next/save.js';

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
const pos = [0.5, 0.5, 0.5], d = [0, 0, 1], right = [1, 0, 0], up = [0, 1, 0];
// Ahead (deep), beside (right), and on a diagonal.
const deep = [0, 0, 3], side = [2, 0, 0], diagonal = [2, 2, 1], stop = [0, 0, 1];

test('the stopping block always goes first; the shape orders the rest', () => {
  const cells = [diagonal, side, deep, stop];
  assert.deepEqual(orderCells(cells, stop, pos, d, right, up, 'line')[1], deep);
  assert.deepEqual(orderCells(cells, stop, pos, d, right, up, 'ring')[1], side);
  assert.deepEqual(orderCells(cells, stop, pos, d, right, up, 'cross')[1], side);
  for (const shape of ['line', 'ring', 'cross']) assert.deepEqual(orderCells(cells, stop, pos, d, right, up, shape)[0], stop);
});

test('side drills reach both sides, rear drills behind, front adds nothing', () => {
  assert.equal(layoutProbes(pos, d, right, 1, 'front').length, 0);
  assert.deepEqual(layoutProbes(pos, d, right, 1, 'side').map(p => Math.sign(p[0] - 0.5)), [1, -1]);
  assert.ok(layoutProbes(pos, d, right, 1, 'back')[0][2] < 0.5);
  assert.ok(validLayout({dir: 'side', shape: 'ring'}) && !validLayout({dir: 'up', shape: 'line'}));
});

test('a layout needs its study; front and line need none', async t => {
  const data = mockStorage(t);
  assert.equal(topics.drill_shape.needs, 'drill_direction');
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  await assert.rejects(commit(readSave().revision, {type: 'set-layout', dir: 'side', shape: 'line'}), /방향 연구/);
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], topics: {done: ['mineral_assay', 'part_structure', 'drill_direction'], job: null}}));
  let s = await commit(readSave().revision, {type: 'set-layout', dir: 'side', shape: 'line'});
  assert.deepEqual(s.drillLayout, {dir: 'side', shape: 'line'});
  await assert.rejects(commit(s.revision, {type: 'set-layout', dir: 'side', shape: 'ring'}), /구조 연구/);
});

test('reach cuts as far beside the body as ahead, never behind', async () => {
  const { notBehind, reachDistance } = await import('../next/layout.js');
  const pos = [0.5, 0.5, 0.5], d = [0, 0, 1];
  // Reach ends where the forward probe's sphere ends.
  assert.equal(reachDistance(1, 0.7, 2), 0.7 + 2 + 0.8);
  const ahead = [0, 0, 3], left = [-3, 0, 0], right = [3, 0, 0], behind = [0, 0, -3];
  assert.deepEqual(notBehind([ahead, left, right, behind], pos, d, 1), [ahead, left, right]);
});

test('reach cells: only the nearest strokes are kept, repeats merged in linear time', () => {
  const cells = [];
  for (let x = -20; x <= 20; x++) for (let y = -20; y <= 20; y++) for (let z = -20; z <= 20; z++) cells.push([x, y, z]);
  assert.equal(reachKeep(4), 8);
  assert.equal(reachKeep(1000), 512);
  const kept = nearestCells(cells, [0.5, 0.5, 0.5], reachKeep(4));
  assert.equal(kept.length, 8);
  assert.deepEqual(kept[0], [0, 0, 0]);
  const t = Date.now();
  const merged = uniqueCells([...cells, ...cells]);
  assert.equal(merged.length, cells.length);
  assert.ok(Date.now() - t < 1000, 'a large pool merges quickly');
});

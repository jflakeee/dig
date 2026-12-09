import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { seedElements, growSeconds, growth, grownCount, livesHere, validSeeds } from '../next/life.js';
import { endingById, lifeEnding } from '../next/endings.js';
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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null,
  seeds: [], finds: [], elements: {}, elementLog: Object.keys(seedElements), endingsSeen: [], marketTime: 0, marketClock: null, ...extra}));
const eye = {id: 'f:eye', kind: 'alien_eye', variant: 'standard'};
const sessionOf = w => ({pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: JSON.parse(JSON.stringify(w.snapshot()))});
const seed = (n, plantedAt, extra = {}) => ({id: 'seed:' + n, plantedAt, layer: plantedAt === null ? null : 'iron_world', harvested: false, at: null, ...extra});

test('a seed takes the elements and one alien find', async t => {
  const data = mockStorage(t);
  start(data, {elements: {...seedElements, C: 25}, finds: [{id: 'f:cup', kind: 'teacup', variant: 'standard'}]});
  await assert.rejects(commit(readSave().revision, {type: 'make-seed', find: 'f:cup'}), /외계 생명/);
  start(data, {elements: {...seedElements, P: 1}, finds: [eye]});
  await assert.rejects(commit(readSave().revision, {type: 'make-seed', find: 'f:eye'}), /원소가 부족/);
  start(data, {elements: {...seedElements, C: 25}, finds: [eye]});
  const s = await commit(readSave().revision, {type: 'make-seed', find: 'f:eye'});
  assert.deepEqual([s.elements, s.finds, s.seeds], [{C: 5}, [], [seed('f:eye', null)]]);
});

test('seeds take root only in a warehouse chunk or on a planet ground', async t => {
  const data = mockStorage(t);
  const heap = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'dump', 'rock');
  start(data, {seeds: [seed(1, null)], marketTime: 40});
  await assert.rejects(commit(readSave().revision, {type: 'plant-seed', id: 'seed:1'}, sessionOf(heap)), /창고 청크나 행성 지표/);
  const planet = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'iron_world', 'rock');
  assert.equal(planet.plantable([0.5, 0.5, 0.5]), true);
  assert.equal(heap.plantable([0.5, 0.5, 0.5]), false);
  start(data, {seeds: [seed(1, null)], marketTime: 40, layer: 'iron_world', transited: true});
  const s = await commit(readSave().revision, {type: 'plant-seed', id: 'seed:1'}, sessionOf(planet));
  assert.deepEqual(s.seeds, [{id: 'seed:1', plantedAt: 40, layer: 'iron_world', harvested: false, at: {world: 5, pos: [0, 0, 0]}}]);
  assert.deepEqual(livesHere(s.seeds, 5, 'iron_world').length, 1);
  assert.deepEqual(livesHere(s.seeds, 6, 'iron_world').length, 0);
});

test('a seed grows over market time and is harvested once', async t => {
  assert.equal(growth(seed(1, 100), 100 + growSeconds / 2), 0.5);
  assert.equal(growth(seed(1, 100), 100 + growSeconds * 3), 1);
  assert.equal(growth(seed(1, null), 1e6), 0);
  const data = mockStorage(t);
  start(data, {seeds: [seed(1, 0)], marketTime: growSeconds - 1, rocks: 0, minerals: {}});
  await assert.rejects(commit(readSave().revision, {type: 'harvest-seed', id: 'seed:1'}), /거둘 생명/);
  start(data, {seeds: [seed(1, 0)], marketTime: growSeconds, rocks: 0, minerals: {}});
  const s = await commit(readSave().revision, {type: 'harvest-seed', id: 'seed:1'});
  assert.deepEqual([s.minerals.coal, s.rocks, s.variants['rock:limestone'], s.seeds[0].harvested], [5, 3, 3, true]);
  await assert.rejects(commit(s.revision, {type: 'harvest-seed', id: 'seed:1'}), /거둘 생명/);
});

test('the third fully grown seed brings life creation, once', async t => {
  const data = mockStorage(t);
  start(data, {seeds: [seed(1, 0), seed(2, 0), seed(3, 10)], marketTime: growSeconds + 5});
  assert.equal(grownCount(readSave()), 2);
  let s = await commit(readSave().revision, {type: 'harvest-seed', id: 'seed:1'});
  assert.equal(s.endingsSeen.includes('life'), false);
  start(data, {seeds: [seed(1, 0), seed(2, 0), seed(3, 10)], marketTime: growSeconds + 10});
  s = await commit(readSave().revision, {type: 'harvest-seed', id: 'seed:1'});
  assert.deepEqual(s.endingsSeen, ['life']);
  assert.equal(endingById('life'), lifeEnding);
  assert.deepEqual(migrations[50]({version: 50}).seeds, []);
});

test('a planted seed keeps its world and cell; v54 seeds have no place', () => {
  assert.ok(validSeeds([seed(1, 10, {at: {world: 7, pos: [1, -2, 3]}})]));
  assert.ok(validSeeds([seed(1, 10)]));
  assert.ok(!validSeeds([seed(1, 10, {at: {world: 7, pos: [1, 2]}})]));
  assert.ok(!validSeeds([seed(1, null, {at: {world: 7, pos: [1, 2, 3]}})]));
  const {at, ...old} = seed(1, 10);
  assert.deepEqual(migrations[54]({version: 54, seeds: [old]}).seeds, [seed(1, 10)]);
});

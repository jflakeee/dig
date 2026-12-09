import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations, saveVersion } from '../next/save.js';
import { topicShown } from '../next/research.js';
import { layerOpen, timeless } from '../next/layers.js';
import { voidAxis, voidDepth, singularity, horizon } from '../next/void.js';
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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null, ...extra}));
const tuned = ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_far'];
const recast = count => ({count, echo: 0, mined: 0});

test('tuning V shows only after a recast, and the black hole opens with it', () => {
  assert.equal(topicShown({recast: recast(0)}, 'portal_tuning_void'), false);
  assert.equal(topicShown({recast: recast(1)}, 'portal_tuning_void'), true);
  assert.equal(topicShown({recast: recast(0)}, 'portal_tuning_far'), true);
  const done = [...tuned, 'portal_tuning_void'];
  assert.equal(layerOpen({topics: {done: tuned}, recast: recast(1)}, 'black_hole'), false);
  assert.equal(layerOpen({topics: {done}, recast: recast(0)}, 'black_hole'), false);
  assert.equal(layerOpen({topics: {done}, recast: recast(1)}, 'black_hole'), true);
  assert.ok(timeless('black_hole') && timeless('iron_world') && !timeless('dump') && !timeless('core'));
});

test('the inward axis is fixed by the seed; depth counts chunks inward from arrival', () => {
  assert.deepEqual(voidAxis(5), voidAxis(5));
  const faces = new Set(Array.from({length: 200}, (_, i) => JSON.stringify(voidAxis(i))));
  assert.equal(faces.size, 6);
  const {axis, sign} = voidAxis(5);
  const at = n => { const c = [0, 0, 0]; c[axis] = sign * n; return c; };
  assert.deepEqual([0, 1, 3, 6, 9].map(n => voidDepth(5, at(n))), [0, 1, 3, 6, 6]);
  assert.equal(voidDepth(5, at(-2)), 0);
  const aside = [0, 0, 0]; aside[(axis + 1) % 3] = 4;
  assert.equal(voidDepth(5, aside), 0);
  assert.ok(horizon < singularity);
});

test('the world keeps the deepest chunk reached and saves it', () => {
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'black_hole', 'rock');
  const {axis, sign} = voidAxis(5);
  const at = n => { const p = [0.5, 0.5, 0.5]; p[axis] = sign * n * 32 + 0.5; return p; };
  assert.deepEqual(w.depth, {now: 0, deepest: 0});
  w.stream(at(2));
  w.stream(at(1));
  assert.deepEqual(w.depth, {now: 1, deepest: 2});
  const saved = JSON.parse(JSON.stringify(w.snapshot()));
  assert.equal(saved.deepest, 2);
  assert.deepEqual(createWorld(false, undefined, 1.64, 2.8, saved).depth, {now: 1, deepest: 2});
  const dump = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'dump', 'rock');
  assert.equal(dump.depth, null);
  assert.equal('deepest' in dump.snapshot(), false);
});

test('transit to the black hole is always now; v48 adds values only', async t => {
  const data = mockStorage(t);
  const topics = {done: [...tuned, 'portal_tuning_era', 'portal_tuning_void'], job: null};
  start(data, {topics, recast: recast(0)});
  await assert.rejects(commit(0, {type: 'set-portal-target', layer: 'black_hole'}), /조율할 수 없는/);
  start(data, {topics, recast: recast(1), portalEra: 'after'});
  let s = await commit(0, {type: 'set-portal-target', layer: 'black_hole'});
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3});
  assert.deepEqual([s.layer, s.era], ['black_hole', 'now']);
  assert.equal(saveVersion, 48);
  assert.equal(migrations[47]({version: 47, a: 1}).a, 1);
});

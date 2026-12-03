import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, planDecompose, maxPlanSteps } from '../next/save.js';
import { energyCost } from '../next/energy.js';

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
const start = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], elements: {}, variants: {}, ...extra});

test('a plan covers the shortfall with the fewest, cheapest pieces and leaves the save alone', t => {
  mockStorage(t);
  const s = start({rocks: 20, minerals: {quartz: 5, iron: 5, gold: 2}});
  const before = JSON.stringify(s);
  const p = planDecompose(s, {Si: 5, Fe: 3});
  assert.deepEqual(p.short, []);
  assert.ok(p.ops.length >= 1 && p.ops.length <= 3, JSON.stringify(p.ops));
  assert.ok(p.gained.Si >= 5 && p.gained.Fe >= 3);
  assert.ok(!p.ops.some(op => op.mineral === 'gold'), 'gold is not spent for Si or Fe');
  assert.equal(JSON.stringify(s), before);
});

test('what cannot be covered is reported, and kept kinds and unknown materials are never used', t => {
  mockStorage(t);
  const s = start({rocks: 0, minerals: {iron: 3}, keep: ['m:iron'],
    finds: [{id: 'u', kind: 'tilt_glass', variant: 'standard'}], findLog: ['tilt_glass']});
  const p = planDecompose(s, {Fe: 1});
  assert.deepEqual([p.ops, p.short.map(([e]) => e)], [[], ['Fe']]);
  // An element nothing holds.
  assert.deepEqual(planDecompose(start({rocks: 5}), {Og: 1}).short.map(([e]) => e), ['Og']);
});

test('the number of steps is capped by the energy allowance', t => {
  mockStorage(t);
  const s = start({rocks: 50});
  const p = planDecompose(s, {Si: 1e6}, 3);
  assert.equal(p.ops.length, 3);
  assert.equal(p.short[0][0], 'Si');
  assert.ok(planDecompose(s, {Si: 1e9}).ops.length <= maxPlanSteps);
});

test('a confirmed plan decomposes all or nothing and pays energy for each', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({rocks: 10, energy: 100})));
  const plan = planDecompose(readSave(), {Si: 30});
  assert.deepEqual(plan.short, []);
  let s = await commit(readSave().revision, {type: 'decompose-plan', ops: plan.ops});
  assert.ok(s.elements.Si >= 30);
  assert.equal(s.energy, 100 - energyCost.decompose * plan.ops.length);
  assert.equal(s.rocks, 10 - plan.ops.length);
  const rev = s.revision;
  await assert.rejects(commit(rev, {type: 'decompose-plan', ops: [{mineral: 'rock', variant: 'granite'}, {mineral: 'diamond', variant: 'diamond'}]}), /바뀌었습니다/);
  assert.equal(readSave().rocks, s.rocks, 'nothing was decomposed');
  await assert.rejects(commit(rev, {type: 'decompose-plan', ops: []}), /실행할 수 없습니다/);
  data.set(saveKey, JSON.stringify({...readSave(), energy: 4}));
  await assert.rejects(commit(rev, {type: 'decompose-plan', ops: [{mineral: 'rock', variant: 'granite'}]}), /에너지 부족/);
});

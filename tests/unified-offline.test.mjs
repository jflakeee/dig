import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bank, bankCap, bankMin, clock } from '../next/offline.js';

test('half the time away is banked, from a minute on, up to two hours', () => {
  assert.equal(bank(0, 30), 0, 'under a minute banks nothing');
  assert.equal(bank(0, 600), 300);
  assert.equal(bank(100, 600), 400, 'adds to what is stored');
  assert.equal(bank(0, 10 * 3600), bankCap);
  assert.equal(bank(bankCap, 3600), bankCap);
  assert.equal(bank(50, -9999), 50, 'a clock set back banks nothing');
  assert.equal(bank('junk', NaN), 0);
  assert.equal(bankMin, 60);
});

test('banked time reads as a clock', () => {
  assert.deepEqual([0, 59.2, 61, 3600, 7199].map(clock), ['0:00', '1:00', '1:01', '1:00:00', '1:59:59']);
});

test('time away brings running research nearer its end, never past now', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], marketTime: 100,
    automation: {unlocked: [], off: [], job: {id: 'repair', endsAt: 160}}, topics: {done: [], job: {id: 'mineral_assay', endsAt: 400}}}));
  let s = await commit(readSave().revision, {type: 'time-away', seconds: 90});
  // The automation study (60 s left) is done; the topic is 90 s nearer.
  assert.deepEqual(s.automation.unlocked, ['repair']);
  assert.equal(s.automation.job, null);
  assert.equal(s.topics.job.endsAt, 310);
  for (const bad of [0, -5, 86401, NaN]) await assert.rejects(commit(s.revision, {type: 'time-away', seconds: bad}), /경과 시간/);
});

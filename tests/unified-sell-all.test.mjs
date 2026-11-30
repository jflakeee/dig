import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, sellAllQuote } from '../next/save.js';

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

test('sell all empties every mineral not kept, at the quoted total', async t => {
  const data = mockStorage(t);
  const fresh = readSave();
  const start = {...fresh, front: 'drill-1', drills: ['drill-1'], rocks: 6,
    minerals: {...fresh.minerals, iron: 4, gold: 2}, keep: ['m:gold']};
  data.set(saveKey, JSON.stringify(start));
  const s0 = readSave();
  const quote = sellAllQuote(s0);
  // Gold is kept; rock and iron are sold.
  assert.equal(quote.count, 10);
  await assert.rejects(commit(s0.revision, {type: 'sell-all', credits: quote.credits + 1}), /시세/);
  const s = await commit(s0.revision, {type: 'sell-all', credits: quote.credits});
  assert.equal(s.credits, s0.credits + quote.credits);
  assert.equal(s.rocks, 0);
  assert.equal(s.minerals.iron ?? 0, 0);
  assert.equal(s.minerals.gold, 2);
  await assert.rejects(commit(s.revision, {type: 'sell-all', credits: 0}), /판매할 광물/);
  assert.ok(quote.credits > 0);
});

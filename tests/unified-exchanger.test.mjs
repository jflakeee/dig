import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations, decompositionPreview, linkReady } from '../next/save.js';
import { upgradeCost, upgradeLimit, aperture, exchangerBatch, linkSeconds, feeCut } from '../next/upgrades.js';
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
const start = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], elements: {}, variants: {}, link: null, ...extra});
const ups = (size, link, body = 0) => ({body, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0, exchanger_size: size, exchanger_link: link});

test('the aperture opens 0.2 m a level and never wider than the body', () => {
  assert.equal(aperture({upgrades: ups(2, 0)}).toFixed(1), '0.6');
  // Base body: diameter 1.84 m, so level 8 (1.8 m) is the last.
  assert.ok(upgradeCost({upgrades: ups(7, 0)}, 'exchanger_size'));
  assert.equal(upgradeCost({upgrades: ups(8, 0)}, 'exchanger_size'), null);
  assert.equal(upgradeLimit({upgrades: ups(8, 0)}, 'exchanger_size'), '기체 지름 한계');
  // A bigger body lets the aperture grow again.
  assert.ok(upgradeCost({upgrades: ups(8, 0, 1)}, 'exchanger_size'));
  assert.equal(upgradeLimit({upgrades: ups(8, 0)}, 'exchanger_link'), null);
  assert.equal(exchangerBatch({upgrades: ups(2, 0)}), 3);
  assert.equal(linkSeconds({upgrades: ups(0, 3)}), 9);
});

test('a wider aperture loses less, never below 6%', t => {
  mockStorage(t);
  const op = {mineral: 'rock', variant: 'granite'};
  const base = decompositionPreview(start({rocks: 1}), op).fee;
  const wide = decompositionPreview(start({rocks: 1, upgrades: ups(4, 0)}), op).fee;
  assert.ok(Math.abs(base - wide - 4 * 0.005) < 1e-9 || wide === 0.06);
  assert.equal(feeCut({upgrades: ups(4, 0)}), 0.02);
  assert.equal(decompositionPreview(start({rocks: 1, upgrades: ups(40, 0)}), op).fee, 0.06);
});

test('the size upgrade is refused past the body', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({upgrades: ups(8, 0), minerals: {copper_ore: 999, quartz: 999}, rocks: 999})));
  await assert.rejects(commit(readSave().revision, {type: 'upgrade', id: 'exchanger_size'}), /기체 지름/);
});

test('without a link each piece pays its energy', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({rocks: 5, energy: 100})));
  const s = await commit(readSave().revision, {type: 'decompose-all'});
  assert.equal(s.energy, 100 - 5 * energyCost.decompose);
  assert.equal(s.link, null);
});

test('a link carries a batch a second for 1 energy a second', async t => {
  const data = mockStorage(t);
  // Batch 2, link up to 9 s: 10 pieces take 5 s, 5 energy.
  data.set(saveKey, JSON.stringify(start({rocks: 10, energy: 100, upgrades: ups(1, 3)})));
  let s = await commit(readSave().revision, {type: 'decompose-all'});
  assert.equal(s.rocks, 0);
  assert.equal(s.energy, 95);
  assert.equal(s.link.left, 0);
  // 30 pieces: the link lasts its 9 s (18 pieces); it stays shut until then, so the rest pay their own energy.
  data.set(saveKey, JSON.stringify(start({rocks: 30, energy: 100, upgrades: ups(1, 3)})));
  s = await commit(readSave().revision, {type: 'decompose-all'});
  assert.equal(s.energy, 100 - 9 - 12 * energyCost.decompose);
  // One piece opens a 1 s link; the next rides it free.
  data.set(saveKey, JSON.stringify(start({rocks: 3, energy: 100, upgrades: ups(1, 1)})));
  const op = {type: 'decompose', mineral: 'rock', variant: 'granite'};
  s = await commit(readSave().revision, op);
  assert.equal(s.energy, 99);
  assert.ok(linkReady(s));
  s = await commit(s.revision, op);
  assert.equal(s.energy, 99);
  assert.equal(s.link.left, 0);
});

test('the link is no longer than the energy held', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({rocks: 20, energy: 2, upgrades: ups(0, 3)})));
  const s = await commit(readSave().revision, {type: 'decompose-all'});
  assert.equal(s.rocks, 18);
  assert.equal(s.energy, 0);
  assert.ok(!linkReady(s));
});

test('v41 saves gain the exchanger levels and no link', t => {
  mockStorage(t);
  const s = migrations[41]({upgrades: {body: 1, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0}});
  assert.deepEqual([s.upgrades.exchanger_size, s.upgrades.exchanger_link, s.link], [0, 0, null]);
});

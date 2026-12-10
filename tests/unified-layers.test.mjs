import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey } from '../next/save.js';
import { blockYield, layerTables } from '../next/minerals.js';
import { layerOpen, layerDepth } from '../next/layers.js';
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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, ...extra}));

test('every layer table covers all bands and each layer leans its own way', () => {
  for (const rows of Object.values(layerTables)) {
    assert.equal(rows.reduce((n, r) => n + r[0], 0), 10000);
    for (const r of rows) if (r[1] === null) assert.equal(r[2].reduce((n, e) => n + e[1], 0), 10000);
  }
  const share = (layer, id) => {
    let n = 0;
    for (let i = 0; i < 20000; i++) n += blockYield(7, [3, 0, 0], 0, i, undefined, layer).base === id;
    return n / 20000;
  };
  assert.ok(share('dump', 'rock') > 0.6 && share('core', 'rock') < 0.1);
  assert.ok(share('core', 'molten_lump') > 0.45 && share('inner_core', 'molten_lump') === 0);
  assert.ok(share('core', 'iron') > 0.05);
  assert.ok(share('mantle', 'chromite') > share('dump', 'chromite'));
  // The heap is the old table: the default argument changes nothing.
  for (let i = 0; i < 200; i++) assert.deepEqual(blockYield(9, [1, 2, 3], 0, i), blockYield(9, [1, 2, 3], 0, i, undefined, 'dump'));
});

test('layers open with portal tuning and show a depth fixed by the seed', () => {
  assert.ok(layerOpen({}, 'dump') && !layerOpen({}, 'crust') && !layerOpen({}, 'nowhere'));
  const tuned = {topics: {done: ['portal_tuning']}};
  assert.ok(layerOpen(tuned, 'crust') && layerOpen(tuned, 'mantle') && !layerOpen(tuned, 'core'));
  assert.ok(layerOpen({topics: {done: ['portal_tuning', 'portal_tuning_deep']}}, 'core'));
  const d = layerDepth('mantle', 12345);
  assert.ok(d >= 35 && d <= 2890 && d === layerDepth('mantle', 12345));
  assert.equal(layerDepth('dump', 1), null);
});

test('the save aims the portal, a transit reaches that layer and a reboot wakes in the heap', async t => {
  const data = mockStorage(t);
  start(data, {});
  await assert.rejects(commit(0, {type: 'set-portal-target', layer: 'mantle'}), /조율할 수 없는/);
  start(data, {topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning'], job: null}});
  let s = await commit(0, {type: 'set-portal-target', layer: 'mantle'});
  assert.equal(s.portalTarget, 'mantle');
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 1});
  assert.equal(s.layer, 'mantle');
  s = await commit(s.revision, {type: 'reboot'});
  assert.deepEqual([s.layer, s.portalTarget], ['dump', 'mantle']);
});

test('a world keeps its layer in its snapshot and mines that layer', () => {
  const w = createWorld(false, undefined, 2, 1, undefined, undefined, 77, 'core');
  const snap = w.snapshot();
  assert.equal(snap.layer, 'core');
  assert.equal(createWorld(false, undefined, 2, 1, snap).snapshot().layer, 'core');
});

test('a version-37 save is in the heap and aims there', t => {
  const data = mockStorage(t);
  const {layer, portalTarget, ...old} = readSave();
  data.set(saveKey, JSON.stringify({...old, version: 37}));
  const s = readSave();
  assert.deepEqual([s.layer, s.portalTarget], ['dump', 'dump']);
  data.set(saveKey, JSON.stringify({...s, portalTarget: 'core'}));
  assert.throws(() => readSave(), /읽을 수 없습니다/);
});

test('the inner core presses on a grown body, and the heat shield halves the extra wear', async () => {
  const { pressureDamage, heatWear, layers } = await import('../next/layers.js');
  const { layerTables } = await import('../next/minerals.js');
  assert.ok(layerTables.inner_core && layers.inner_core.topic === 'portal_tuning_deep');
  assert.equal(pressureDamage('inner_core', 2.9), 0);
  assert.ok(Math.abs(pressureDamage('inner_core', 4) - 0.35) < 1e-9);
  assert.ok(pressureDamage('inner_core', 6) < 1.5, 'a grown body is worn, not crushed in seconds');
  assert.equal(pressureDamage('core', 3), 0);
  assert.equal(heatWear({layer: 'core', topics: {done: []}}), 3);
  assert.equal(heatWear({layer: 'core', topics: {done: ['heat_shield']}}), 2);
  assert.equal(heatWear({layer: 'dump', topics: {done: ['heat_shield']}}), 1);
});

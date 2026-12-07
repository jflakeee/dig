import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { blockYield, layerTables, mineralIds, variants, elementUnits } from '../next/minerals.js';
import { layers, layerOpen, layerEnv, isPlanet, unknownsSeen } from '../next/layers.js';
import { pureVein } from '../next/pure.js';
import { rollFind, findById } from '../next/finds.js';
import { valueOf } from '../next/trade.js';
import { createWorld, roll } from '../next/world.js';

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
const planets = ['iron_world', 'carbon_world', 'ice_moon', 'strange_world'];
const share = (layer, id, n = 20000) => {
  let k = 0;
  for (let i = 0; i < n; i++) k += blockYield(11, [2, 1, 0], 0, i, undefined, layer).base === id;
  return k / n;
};

test('planets have their own tables; the three new minerals stay off Earth', () => {
  assert.deepEqual(planets.filter(isPlanet), planets);
  assert.ok(!isPlanet('core'));
  for (const id of ['moissanite', 'water_ice', 'methane_ice']) {
    assert.ok(mineralIds.includes(id) && variants[id] && valueOf({mineral: id}).base > 0);
    for (const layer of ['dump', 'crust', 'mantle', 'core'])
      assert.ok(!JSON.stringify(layerTables[layer]).includes(id), id + ' on ' + layer);
  }
  assert.deepEqual(elementUnits('water_ice', 'water_ice'), {H: 2, O: 1});
  for (const layer of planets) {
    const rows = layerTables[layer];
    assert.equal(rows.reduce((n, r) => n + r[0], 0), 10000, layer);
    for (const r of rows) if (r[1] === null) assert.equal(r[2].reduce((n, e) => n + e[1], 0), 10000);
  }
  assert.ok(share('iron_world', 'iron') > 0.5);
  assert.ok(share('carbon_world', 'moissanite') > 0.2 && share('carbon_world', 'graphite') > 0.25);
  assert.ok(share('ice_moon', 'water_ice') > 0.45);
  // The strange world mines the heap's table.
  for (let i = 0; i < 100; i++) assert.deepEqual(blockYield(3, [1, 0, 0], 0, i, undefined, 'strange_world'), blockYield(3, [1, 0, 0], 0, i));
});

test('tuning III opens the planets; the strange world also needs four unknown materials', () => {
  const deep = {topics: {done: ['portal_tuning', 'portal_tuning_deep']}};
  assert.ok(!layerOpen(deep, 'iron_world'));
  const far = {topics: {done: ['portal_tuning', 'portal_tuning_deep', 'portal_tuning_far']}, findLog: ['layered_foil', 'spoon', 'echo_crystal', 'tilt_glass']};
  assert.ok(['iron_world', 'carbon_world', 'ice_moon'].every(id => layerOpen(far, id)));
  assert.equal(unknownsSeen(far), 3);
  assert.ok(!layerOpen(far, 'strange_world'));
  assert.ok(layerOpen({...far, findLog: [...far.findLog, 'memory_film']}, 'strange_world'));
});

test('environments: carbon wears twice, iron doubles pure veins and slows the drive, ice slides, strange worlds swirl', () => {
  assert.equal(layers.carbon_world.heat, 2);
  assert.equal(layerEnv('iron_world').thrust, 0.75);
  assert.equal(layerEnv('ice_moon').grip, layerEnv('dump').grip / 2);
  assert.equal(layerEnv('nowhere'), layers.dump);
  let earth = 0, iron = 0;
  for (let x = 1; x <= 3000; x++) {
    earth += !!pureVein(21, [x, 0, 0], 0, 0);
    iron += !!pureVein(21, [x, 0, 0], 0, 0, 'iron_world');
  }
  assert.ok(iron > earth * 1.6 && earth > 0, earth + ' / ' + iron);
  const fields = layer => {
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, layer);
    let n = 0;
    for (let x = 1; x <= 400; x++) n += !!w.microgravity([x * 32 + 0.5, 0.5, 0.5]);
    return n / 400;
  };
  assert.ok(fields('dump') < 0.35 && fields('strange_world') > 0.65);
  // No melt on the ice moon: lava rolls become open space.
  const ice = createWorld(false, () => 0, 1.64, 2.8, undefined, key => key.endsWith(':kind') && !key.startsWith('0,0,0') ? 0.78 : 0, 5, 'ice_moon');
  ice.dig(32, 0, 0);
  assert.equal(ice.snapshot().chunks.find(c => c.x === 1).kind, 'empty');
});

test('a strange world rolls unknown materials about three times as often', () => {
  const unknown = boost => {
    let n = 0;
    for (let i = 0; i < 20000; i++) n += findById(rollFind(k => roll(7, k), 'f' + i + ':', boost).kind).category === 'unknown';
    return n / 20000;
  };
  const base = unknown(1), boosted = unknown(3);
  assert.ok(boosted > base * 2.6 && boosted < base * 3.4, base + ' → ' + boosted);
  // Without a boost, the roll is exactly as before.
  for (let i = 0; i < 50; i++) assert.deepEqual(rollFind(k => roll(9, k), 'g' + i), rollFind(k => roll(9, k), 'g' + i, 1));
});

test('the save aims at a planet only once it is open and a transit lands there', async t => {
  const data = mockStorage(t);
  start(data, {topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep'], job: null}});
  await assert.rejects(commit(0, {type: 'set-portal-target', layer: 'carbon_world'}), /조율할 수 없는/);
  start(data, {topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_far'], job: null}});
  let s = await commit(0, {type: 'set-portal-target', layer: 'carbon_world'});
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3});
  assert.equal(s.layer, 'carbon_world');
  assert.equal(migrations[40]({version: 40, a: 1}).a, 1);
});

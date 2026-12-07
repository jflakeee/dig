import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations, sellSeed, sellPrice } from '../next/save.js';
import { surfaceFinds } from '../next/beyond.js';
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

test('a planet: ground below y = 0, open sky above with no portals, and everything weighs down', async t => {
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined, () => 0, 5, 'iron_world', 'rock');
  w.dig(0, 40, 0);
  w.dig(40, -5, 0);
  const chunks = w.snapshot().chunks;
  const origin = chunks.find(c => !c.x && !c.y && !c.z), sky = chunks.find(c => c.y === 1);
  assert.equal(origin.surface, true);
  assert.equal(sky.kind, 'sky');
  assert.equal(sky.faces.length, 0);
  assert.ok(chunks.find(c => c.x === 1 && c.y === 0).surface);
  assert.ok(!w.solid(5, 3, 5) && !w.solid(5, 16, 5) && !w.solid(0, 40, 0));
  assert.ok(w.solid(5, -3, 5) && w.solid(5, 0, 5));
  assert.equal(w.planetPull, 0.6);
  // Far from the arrival portal, in a chunk with no field, the pull is straight down.
  const far = [40.5, 5.5, 0.5];
  if (!w.microgravity(far)) assert.deepEqual(w.gravity(far, []), [0, -0.6, 0]);
  // Earth has none of this.
  const earth = createWorld(false, () => 0, 1.64, 2.8, undefined, () => 0, 5, 'crust', 'rock');
  earth.dig(0, 40, 0);
  assert.ok(!earth.snapshot().chunks.some(c => c.surface || c.kind === 'sky'));
  assert.equal(earth.planetPull, 0);
  // The save keeps a planet world.
  const data = mockStorage(t);
  start(data, {});
  const s = await commit(0, 'checkpoint', {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()});
  assert.ok(s.session.world.chunks.some(c => c.kind === 'sky'));
  const again = createWorld(false, () => 0, 1.64, 2.8, JSON.parse(JSON.stringify(s.session.world)));
  assert.ok(!again.solid(5, 3, 5) && again.solid(5, -3, 5));
});

test('on a planet lava runs down out of a cut shell', () => {
  // Chunk 1,0,0 is lava under the open sky; the planet pulls it down.
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined,
    key => key.startsWith('1,0,0:') && key.endsWith(':kind') ? 0.78 : 0, 5, 'carbon_world', 'rock');
  w.dig(20, -10, 0);
  assert.ok(w.lavaAt(20, -10, 0) && !w.lavaAt(20, 3, 0), 'molten below ground only');
  if (!w.microgravity([20.5, -10.5, 0.5])) {
    // y -15 is the bottom shell; below it, chunk 1,-1,0 is rock, opened here.
    assert.ok(w.dig(20, -15, 0) && w.dig(20, -16, 0));
    w.advance(0.5);
    assert.ok(w.lavaAt(20, -15, 0) && w.lavaAt(20, -16, 0));
  }
});

test('a planet arrival finds 8-16 pieces on the surface; one taken before the first save counts once', async t => {
  const w = createWorld(false, undefined, 2, 3, undefined, undefined, 77, 'iron_world', 'rock');
  const lying = w.snapshot().chunks.find(c => !c.x && !c.y && !c.z).ejected;
  assert.deepEqual(lying, surfaceFinds(77, 'iron_world'));
  assert.ok(lying.length >= 8 && lying.length <= 16);
  assert.ok(lying.every(e => e.point[1] > 1 && (e.piece ? findById(e.piece.kind).category === 'alien' : mineralIds.includes(e.mineral))));
  // Across seeds about two in five are alien parts.
  const all = Array.from({length: 60}, (_, i) => surfaceFinds(i + 1, 'ice_moon')).flat();
  const alien = all.filter(e => e.piece).length / all.length;
  assert.ok(alien > 0.3 && alien < 0.5, String(alien));
  assert.ok(all.filter(e => !e.piece).some(e => e.mineral === 'water_ice'));
  // No surface on Earth.
  assert.ok(!createWorld(false, undefined, 2, 3, undefined, undefined, 77, 'crust', 'rock').snapshot().chunks[0].ejected?.some(e => e.id.startsWith('surface:')));
  const data = mockStorage(t);
  start(data, {topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_far'], job: null}});
  let s = await commit(0, {type: 'set-portal-target', layer: 'iron_world'});
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3, beyond: 'rock'});
  const world = createWorld(false, undefined, s.arrivalRadius, s.arrivalStrength, undefined, undefined, 77, s.layer, s.arrivalBeyond);
  const alienPiece = world.ejected().map(e => e.item).find(e => e.piece);
  world.takeEjected(alienPiece.point, [0, 0, 0], 0.5);
  const session = {hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  s = await commit(s.revision, {type: 'collect-ejected', id: alienPiece.id}, session);
  assert.ok(s.finds.some(f => f.kind === alienPiece.piece.kind) && s.findLog.includes(alienPiece.piece.kind));
  await assert.rejects(commit(s.revision, {type: 'collect-ejected', id: alienPiece.id}, session), /조각이 없습니다/);
});

test('the surface rolls alien parts about three times as often', () => {
  const alien = boost => {
    let n = 0;
    for (let i = 0; i < 20000; i++) n += findById(rollFind(k => roll(13, k), 'a' + i + ':', boost).kind).category === 'alien';
    return n / 20000;
  };
  const base = alien({}), boosted = alien({alien: 3});
  assert.ok(boosted > base * 2.5 && boosted < base * 3.5, base + ' → ' + boosted);
});

test('on a planet the drone sells into another universe; auctions and Earth keep the usual seed', t => {
  mockStorage(t);
  const earth = {marketSeed: 4242, layer: 'core', transited: true};
  assert.equal(sellSeed(earth), 4242);
  assert.equal(sellSeed({...earth, layer: 'ice_moon', transited: false}), 4242);
  const ice = sellSeed({...earth, layer: 'ice_moon'}), iron = sellSeed({...earth, layer: 'iron_world'});
  assert.ok(ice !== 4242 && iron !== ice && Number.isSafeInteger(ice));
  // Over a few cycles the same piece fetches a different price somewhere.
  const at = (layer, time) => sellPrice({...readSave(), front: 'drill-1', marketSeed: 4242, marketTime: time, transited: true, layer,
    minerals: {...readSave().minerals, iron: 5}}, {source: 'm', kind: 'iron', variant: 'hematite'});
  assert.ok([0, 300, 600, 900].some(time => at('iron_world', time) !== at('core', time)));
});

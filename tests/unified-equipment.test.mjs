import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slots, drillInterval, sensorRange, anchorMass, mountSeconds, mounting, working } from '../next/equipment.js';
import { finds } from '../next/finds.js';
import { commit, readSave, saveKey, saveVersion } from '../next/save.js';
import { craftRecipes } from '../next/craft.js';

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
const piece = (id, kind, durability = 50) => ({id, kind, variant: 'standard', durability});
const drilling = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], ...extra});

test('only the remote devices are equipment; they take three slots', () => {
  const equipment = finds.filter(f => f.category === 'equipment').map(f => f.id).sort();
  assert.deepEqual(Object.keys(slots).sort(), equipment);
  assert.deepEqual(Object.keys(craftRecipes).sort(), equipment);
  assert.deepEqual(new Set(Object.values(slots).map(s => s.slot)), new Set(['weapon', 'dropper', 'flare']));
  // The effects of the removed pieces are now fixed base values.
  assert.deepEqual([drillInterval({}), sensorRange({}), anchorMass({})], [1, 32, 48]);
});

test('fitting, swapping and removing equipment keep every piece in one place', async t => {
  const data = mockStorage(t);
  const a = piece('a', 'mining_laser', 40), b = piece('b', 'micro_missile', 90);
  data.set(saveKey, JSON.stringify(drilling({finds: [a, b, {id: 's', kind: 'spoon', variant: 'chromium'}],
    findLog: ['mining_laser', 'micro_missile', 'spoon']})));
  // A fitted piece carries when it finishes mounting (game time); it is
  // dropped again when the piece goes back to storage.
  let s = await commit(0, {type: 'equip', id: 'a'});
  assert.deepEqual(s.equipment, {weapon: {...a, readyAt: s.marketTime + mountSeconds.mining_laser}});
  s = await commit(s.revision, {type: 'equip', id: 'b'});
  assert.deepEqual(s.equipment, {weapon: {...b, readyAt: s.marketTime + mountSeconds.micro_missile}});
  assert.equal(s.finds.find(p => p.id === 'a').readyAt, undefined);
  assert.deepEqual(s.finds.map(p => p.id).sort(), ['a', 's']);
  for (const id of ['s', 'missing']) await assert.rejects(commit(s.revision, {type: 'equip', id}), /장착할 장비/);
  s = await commit(s.revision, {type: 'unequip', slot: 'weapon'});
  assert.deepEqual(s.equipment, {});
  assert.equal(s.finds.length, 3);
  await assert.rejects(commit(s.revision, {type: 'unequip', slot: 'weapon'}), /장착된 장비/);
});

test('a version-9 save opens with no fitted equipment and mismatched slots are rejected', t => {
  const data = mockStorage(t);
  const clean = readSave();
  const old = {...clean, version: 9};
  delete old.equipment;
  data.set(saveKey, JSON.stringify(old));
  assert.deepEqual([readSave().version, readSave().equipment], [saveVersion, {}]);
  for (const bad of [{equipment: {dropper: piece('x', 'mining_laser')}}, {equipment: {weapon: piece('x', 'mining_laser', 101)}},
    {equipment: {weapon: piece('x', 'mining_laser')}, finds: [piece('x', 'time_bomb')]}]) {
    data.set(saveKey, JSON.stringify({...clean, ...bad}));
    assert.throws(readSave, /원본을 보존/, JSON.stringify(bad));
  }
});

test('a version-27 save loses the removed equipment everywhere and its open bids', t => {
  const data = mockStorage(t);
  const clean = readSave();
  const gone = ['drill_head', 'aux_drill', 'focus_lamp', 'chain_winder', 'gravity_array', 'cargo_coupler', 'buffer_gripper', 'seal_cartridge'];
  data.set(saveKey, JSON.stringify({...clean, version: 27,
    finds: [piece('h', 'drill_head'), piece('l', 'mining_laser'), {id: 's', kind: 'spoon', variant: 'chromium'}],
    equipment: {lamp: piece('f', 'focus_lamp'), coupler: piece('c', 'cargo_coupler'), dropper: piece('b', 'time_bomb')},
    auctions: [{id: 'g', piece: piece('g', 'aux_drill'), origin: 'finds', estimate: 150, endsAt: 99}],
    bids: [{lot: 'c0-0', amount: 10}],
    findLog: [...gone, 'mining_laser', 'time_bomb', 'spoon'], keep: ['f:drill_head', 'f:spoon']}));
  const s = readSave();
  assert.equal(s.version, saveVersion);
  assert.deepEqual(s.finds.map(p => p.id), ['l', 's']);
  assert.deepEqual(Object.keys(s.equipment), ['dropper']);
  assert.deepEqual([s.auctions, s.bids], [[], []]);
  assert.deepEqual(s.findLog, ['mining_laser', 'time_bomb', 'spoon']);
  assert.deepEqual(s.keep, ['f:spoon']);
  for (const kind of gone) assert.equal(finds.find(f => f.id === kind), undefined);
});

test('a fitted piece works only once mounted', () => {
  const laser = {id: 'l', kind: 'mining_laser', variant: 'standard', durability: 50, readyAt: 13};
  const s = {marketTime: 10, equipment: {weapon: laser}};
  assert.equal(mounting(s, 'weapon'), 3);
  assert.equal(working(s, 'weapon'), null);
  assert.equal(working({...s, marketTime: 13}, 'weapon'), laser);
  assert.equal(mounting({...s, marketTime: 20}, 'weapon'), 0);
  assert.equal(working({...s, marketTime: 20, equipment: {weapon: {...laser, durability: 0}}}, 'weapon'), null);
  // Saves from before mounting existed have no readyAt and work at once.
  assert.equal(working({marketTime: 0, equipment: {weapon: {...laser, readyAt: undefined}}}, 'weapon').id, 'l');
  for (const kind of Object.keys(mountSeconds)) assert.ok(mountSeconds[kind] >= 3 && mountSeconds[kind] <= 8);
});

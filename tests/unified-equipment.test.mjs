import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slots, drillInterval, sensorRange, anchorMass, mountSeconds, mounting, working, fitted, freeMount, fitMounts } from '../next/equipment.js';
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

test('equipment is the mount pieces: remote devices, drills, lamps, thrusters and chains', () => {
  const equipment = finds.filter(f => f.category === 'equipment').map(f => f.id).sort();
  assert.deepEqual(Object.keys(slots).sort(), equipment);
  assert.deepEqual(Object.keys(craftRecipes).sort(), equipment.filter(k => k !== 'exchanger'));
  assert.deepEqual(new Set(Object.values(slots).map(s => s.slot)), new Set(['weapon', 'dropper', 'flare', 'drill', 'lamp', 'thruster', 'chain']));
  // The effects of the removed pieces are now fixed base values.
  assert.deepEqual([drillInterval({}), sensorRange({})], [1, 32]);
  // Two fitted chains hold as the old automatic pair did.
  const chain = {kind: 'anchor_chain', durability: 100};
  assert.deepEqual([anchorMass({mounts: []}), anchorMass({mounts: [chain, null, chain]})], [0, 48]);
});

test('pieces fit on mounts, front first, several of a kind; every piece stays in one place', async t => {
  const data = mockStorage(t);
  const a = piece('a', 'mining_laser', 40), b = piece('b', 'micro_missile', 90), c = piece('c', 'mining_laser'), d = piece('d', 'time_bomb');
  data.set(saveKey, JSON.stringify(drilling({finds: [a, b, c, d, {id: 's', kind: 'spoon', variant: 'chromium'}],
    findLog: ['mining_laser', 'micro_missile', 'time_bomb', 'spoon']})));
  // A fitted piece carries when it finishes mounting (game time); it is
  // dropped again when the piece goes back to storage.
  let s = await commit(0, {type: 'equip', id: 'a'});
  assert.equal(s.mounts.length, 6);
  assert.deepEqual(s.mounts[0], {...a, readyAt: s.marketTime + mountSeconds.mining_laser});
  s = await commit(s.revision, {type: 'equip', id: 'c'});
  s = await commit(s.revision, {type: 'equip', id: 'd'});
  assert.deepEqual(s.mounts.map(p => p?.id ?? null), ['a', 'c', null, null, null, 'd']);
  // A chosen mount that holds a piece sends it back to storage.
  s = await commit(s.revision, {type: 'equip', id: 'b', mount: 0});
  assert.deepEqual(s.mounts.map(p => p?.id ?? null), ['b', 'c', null, null, null, 'd']);
  assert.equal(s.finds.find(p => p.id === 'a').readyAt, undefined);
  for (const id of ['s', 'missing']) await assert.rejects(commit(s.revision, {type: 'equip', id}), /장착할 장비/);
  await assert.rejects(commit(s.revision, {type: 'equip', id: 'a', mount: 6}), /빈 장착 공간/);
  s = await commit(s.revision, {type: 'unequip', mount: 1});
  assert.equal(s.mounts[1], null);
  assert.equal(fitted(s).length + s.finds.length, 5);
  await assert.rejects(commit(s.revision, {type: 'unequip', mount: 1}), /장착된 장비/);
});

test('a grown body has more mounts and keeps its pieces; a full body refuses more', () => {
  const s = {upgrades: {body: 0}, finds: [], mounts: Array.from({length: 6}, (_, i) => piece('p' + i, 'mining_laser'))};
  assert.equal(freeMount(s.mounts, 'mining_laser'), -1);
  s.upgrades.body = 5; // radius ×2 → 18 mounts
  fitMounts(s);
  assert.equal(s.mounts.length, 18);
  assert.deepEqual(fitted(s).map(f => f.piece.id).sort(), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  // The front piece stays at the front.
  assert.equal(s.mounts[0].id, 'p0');
  assert.equal(freeMount(s.mounts, 'time_bomb'), 17);
});

test('a version-33 save moves its slots onto mounts; bad mounts are rejected', t => {
  const data = mockStorage(t);
  const clean = readSave();
  const old = {...clean, version: 33, equipment: {weapon: piece('w', 'mining_laser'), dropper: piece('b', 'time_bomb'), flare: piece('f', 'flare')}};
  delete old.mounts;
  data.set(saveKey, JSON.stringify(old));
  const s = readSave();
  assert.equal(s.version, saveVersion);
  assert.equal(s.equipment, undefined);
  assert.deepEqual(s.mounts.map(p => p?.id ?? null), ['w', 'f', null, null, null, 'b']);
  for (const bad of [{mounts: [piece('x', 'spoon')]}, {mounts: [piece('x', 'mining_laser', 101)]},
    {mounts: [piece('x', 'mining_laser')], finds: [piece('x', 'time_bomb')]}, {mounts: Array(65).fill(null)}]) {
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
  assert.deepEqual(fitted(s).map(f => f.piece.kind), ['time_bomb']);
  assert.deepEqual([s.auctions, s.bids], [[], []]);
  assert.deepEqual(s.findLog, ['mining_laser', 'time_bomb', 'spoon']);
  assert.deepEqual(s.keep, ['f:spoon']);
  for (const kind of gone) assert.equal(finds.find(f => f.id === kind), undefined);
});

test('a fitted piece works only once mounted', () => {
  const laser = {id: 'l', kind: 'mining_laser', variant: 'standard', durability: 50, readyAt: 13};
  const s = {marketTime: 10, mounts: [null, laser]};
  assert.equal(mounting(s, 1), 3);
  assert.equal(working(s, 1), null);
  assert.equal(working(s, 0), null);
  assert.equal(working({...s, marketTime: 13}, 1), laser);
  assert.equal(mounting({...s, marketTime: 20}, 1), 0);
  assert.equal(working({...s, marketTime: 20, mounts: [{...laser, durability: 0}]}, 0), null);
  // Saves from before mounting existed have no readyAt and work at once.
  assert.equal(working({marketTime: 0, mounts: [{...laser, readyAt: undefined}]}, 0).id, 'l');
  for (const kind of Object.keys(mountSeconds)) assert.ok(mountSeconds[kind] >= 3 && mountSeconds[kind] <= 8);
});

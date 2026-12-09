import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selfParts } from '../next/self.js';
import { blockDiscovery } from '../next/specimens.js';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { cellOwner, createWorld } from '../next/world.js';
import { challenges, challengeIds, validChallenge, banned, researchCost } from '../next/challenges.js';
import { isOn } from '../next/automation.js';
import { mountBonus } from '../next/upgrades.js';
import { wearScale } from '../next/era.js';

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
const drilling = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], ...extra});
const all = selfParts.map(p => p.id);

test('four challenges, each banning a habit or the automations', () => {
  assert.deepEqual(challengeIds, ['no_research', 'no_equip', 'no_repair', 'by_hand']);
  assert.ok(validChallenge({active: 'no_equip', done: ['by_hand']}));
  assert.ok(!validChallenge({active: 'by_hand', done: ['by_hand']}));
  assert.ok(!validChallenge({active: 'x', done: []}));
  const s = {challenge: {active: 'no_repair', done: []}};
  assert.match(banned(s, 'repair', 'repair'), /고치지 않고/);
  assert.equal(banned(s, 'equip', 'equip'), null);
  const hand = {challenge: {active: 'by_hand', done: []}, automation: {unlocked: ['sell'], off: [], job: null}};
  assert.ok(banned(hand, null, 'automation-switch', {id: 'sell', on: true}));
  assert.equal(banned(hand, null, 'automation-switch', {id: 'sell', on: false}), null);
  assert.equal(isOn(hand, 'sell'), false);
  assert.equal(isOn({...hand, challenge: {active: null, done: []}}, 'sell'), true);
  assert.ok(Object.values(challenges).every(c => c.label && c.ban && c.reward));
});

test('a new cycle starts a challenge; its ban refuses the work; it can be abandoned', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(drilling({selfParts: all, ending: 'made', endingsSeen: ['made'], drillCondition: 10, ceramic: 1,
    challenge: {active: null, done: ['no_equip']}})));
  await assert.rejects(commit(0, {type: 'new-cycle', challenge: 'no_equip'}), /고를 수 없는 도전/);
  await assert.rejects(commit(0, {type: 'new-cycle', challenge: 'nope'}), /고를 수 없는 도전/);
  let s = await commit(0, {type: 'new-cycle', challenge: 'no_repair'});
  assert.deepEqual(s.challenge, {active: 'no_repair', done: ['no_equip']});
  await assert.rejects(commit(s.revision, 'repair'), /도전 중 · 고치지 않고/);
  s = await commit(s.revision, {type: 'abandon-challenge'});
  assert.equal(s.challenge.active, null);
  await assert.rejects(commit(s.revision, {type: 'abandon-challenge'}), /도전이 없습니다/);
  s = await commit(s.revision, 'repair');
  assert.equal(s.actions.repair, 1);
});

test('the challenge is done when the ending is fixed', async t => {
  const data = mockStorage(t);
  const {chunk, index} = cellOwner(0, 0, 3);
  let seed = 0;
  while (!('self' in (blockDiscovery(seed, chunk.join(',') + ':0:cell' + index) ?? {}))) seed++;
  data.set(saveKey, JSON.stringify(drilling({selfParts: all.slice(0, 7), actions: {research: 0, equip: 2, repair: 1},
    challenge: {active: 'no_research', done: []}})));
  t.mock.method(Math, 'random', () => 0.5);
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, seed);
  world.dig(0, 0, 3);
  const s = await commit(0, {type: 'drill', cell: [0, 0, 3]},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
  assert.equal(s.ending, 'made');
  assert.deepEqual(s.challenge, {active: null, done: ['no_research']});
});

test('rewards: half research cost, a mount more, less wear', () => {
  const none = {challenge: {active: null, done: []}};
  const done = id => ({challenge: {active: null, done: [id]}});
  assert.deepEqual(researchCost(none, {Fe: 4}), {Fe: 4});
  assert.deepEqual(researchCost(done('no_research'), {Fe: 4, O: 1}), {Fe: 2, O: 0.5});
  assert.equal(mountBonus({...done('no_equip'), upgrades: {}}) - mountBonus({...none, upgrades: {}}), 1);
  assert.equal(wearScale(done('no_repair')), 0.75);
  assert.equal(wearScale(none), 1);
});

test('v53 saves start with no challenge', () => {
  assert.deepEqual(migrations[53]({version: 53}).challenge, {active: null, done: []});
});

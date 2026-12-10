import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { lawOffer, lawsOf, laws, lawIds, freshUniverse, validUniverse, universeCut, universeSale, universeLeft } from '../next/universe.js';
import { echoTotal, echoFor } from '../next/recast.js';
import { rawCut } from '../next/upgrades.js';
import { pureVein, yieldAt } from '../next/pure.js';
import { voidAxis, singularity } from '../next/void.js';
import { createWorld } from '../next/world.js';
import { playable } from '../next/endings.js';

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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null,
  universe: freshUniverse(), seeds: [], marketTime: 5000, marketClock: null, ...extra}));
const grown = {id: 'seed:a', plantedAt: 0, layer: 'iron_world', harvested: false, at: null};
const atSingularity = seed => {
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed, 'black_hole', 'rock');
  const p = [0.5, 0.5, 0.5]; const {axis, sign} = voidAxis(seed); p[axis] = sign * singularity * 32 + 0.5;
  w.stream(p);
  return {pos: p, velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: JSON.parse(JSON.stringify(w.snapshot()))};
};

test('three laws are offered by seed and count; capped laws drop out', () => {
  const u = freshUniverse();
  const offer = lawOffer(u, 7);
  assert.equal(offer.length, 3);
  assert.deepEqual(lawOffer(u, 7), offer);
  assert.ok(offer.every(id => lawIds.includes(id)));
  const offers = new Set(Array.from({length: 40}, (_, i) => lawOffer(u, i).join()));
  assert.ok(offers.size > 3);
  const full = {count: 5, laws: {favored: 2, portals: 2, cut: 2}, favored: 'iron', kept: [], raised: {}, rerolls: 0};
  assert.deepEqual(lawOffer(full, 7), ['pure', 'slow']);
  assert.ok(validUniverse(full));
  assert.equal(validUniverse({...full, laws: {slow: 2}}), false);
});

test('the laws reach yields, pure chunks, cut, echo and sales', () => {
  const u = {count: 1, laws: {favored: 2, pure: 1, cut: 1, slow: 1}, favored: 'gold'};
  const law = lawsOf(u);
  assert.deepEqual([law.favorChance, law.pure, law.time, law.portal], [0.1, 2, 2, 1]);
  const golds = Array.from({length: 4000}, (_, i) => yieldAt(9, [3, 1, 0], 0, i, 0, 'dump', 'now', law)).filter(y => y.base === 'gold').length;
  const plain = Array.from({length: 4000}, (_, i) => yieldAt(9, [3, 1, 0], 0, i, 0, 'dump', 'now')).filter(y => y.base === 'gold').length;
  assert.ok(golds - plain > 300, plain + ' -> ' + golds);
  const count = pure => Array.from({length: 3000}, (_, i) => pureVein(11, [i + 1, 2, 0], 0, 0, 'dump', 'now', pure)).filter(Boolean).length;
  assert.ok(count(2) > count(1) * 1.6);
  assert.ok(Math.abs(universeCut(u) - 1.65) < 1e-9);
  assert.equal(universeSale({count: 2}), 1.05 ** 2);
  const s = {upgrades: {bore: 3}, recast: {count: 0, echo: 0, mined: 0}};
  assert.equal(rawCut({...s, universe: u}), Math.round(rawCut(s) * 1.65));
  const mined = {blocksMined: 60000 * 2 ** 2 * 1.2, recast: {count: 0, echo: 0, mined: 0}};
  assert.equal(echoTotal(mined), echoFor(mined.blocksMined));
  assert.ok(echoTotal({...mined, universe: u}) >= echoTotal(mined));
  assert.equal(echoTotal({blocksMined: 60000 * 9, recast: {mined: 0}, universe: u}), Math.floor(9 ** 0.55));
  assert.equal(playable('bigbang').lines.length, 5);
});

test('the new world needs the singularity, a grown life and offered laws', async t => {
  const data = mockStorage(t);
  const session = atSingularity(41);
  start(data, {layer: 'black_hole', transited: true, seeds: [grown]});
  const offer = lawOffer(freshUniverse(), readSave().marketSeed);
  const near = {...session, world: {...session.world, center: [0, 0, 0]}};
  await assert.rejects(commit(readSave().revision, {type: 'new-world', laws: offer.slice(0, 2)}, near), /특이점/);
  start(data, {layer: 'black_hole', transited: true, seeds: []});
  await assert.rejects(commit(readSave().revision, {type: 'new-world', laws: offer.slice(0, 2)}, session), /생명/);
  start(data, {layer: 'black_hole', transited: true, seeds: [grown]});
  const outside = lawIds.find(id => !offer.includes(id));
  await assert.rejects(commit(readSave().revision, {type: 'new-world', laws: [offer[0], outside]}, session), /법칙/);
  await assert.rejects(commit(readSave().revision, {type: 'new-world', laws: [offer[0]]}, session), /법칙/);
});

test('a new world resets work and keeps records; laws add up', async t => {
  const data = mockStorage(t);
  const session = atSingularity(41);
  const laser = {id: 'f:laser', kind: 'mining_laser', variant: 'standard', durability: 50};
  const cup = {id: 'f:cup', kind: 'teacup', variant: 'standard'};
  start(data, {layer: 'black_hole', transited: true, seeds: [grown], minerals: {iron: 9, gold: 3}, credits: 500,
    finds: [laser, cup], recast: {count: 2, echo: 0, mined: 0, tree: []}, topics: {done: ['mineral_assay'], job: null},
    endingsSeen: ['life', 'made'], mineralLog: ['iron', 'gold'], deaths: 4, voidReached: 1, upgrades: {...readSave().upgrades, body: 2}});
  const offer = lawOffer(freshUniverse(), readSave().marketSeed);
  const pick = offer.includes('favored') ? ['favored', offer.find(id => id !== 'favored')] : offer.slice(0, 2);
  const s = await commit(readSave().revision, {type: 'new-world', laws: pick}, session);
  assert.deepEqual(s.universe.laws, Object.fromEntries(pick.map(id => [id, 1])));
  assert.equal(s.universe.count, 1);
  assert.equal(s.universe.favored, pick.includes('favored') ? 'iron' : null);
  assert.deepEqual([s.layer, s.era, s.session, s.transited, s.credits, s.minerals, s.seeds, s.topics.done, s.recast.count, s.upgrades.body],
    ['dump', 'now', null, false, 0, {}, [], [], 0, 0]);
  assert.deepEqual(s.finds, [cup]);
  assert.deepEqual([s.endingsSeen, s.mineralLog, s.deaths, s.voidReached], [['life', 'made'], ['iron', 'gold'], 4, 2]);
  assert.deepEqual(migrations[51]({version: 51}).universe, freshUniverse());
});

test('the slow law doubles market time outside the black hole', async t => {
  const data = mockStorage(t);
  start(data, {layer: 'dump', transited: true, universe: {count: 1, laws: {slow: 1}, favored: null, kept: [], raised: {}, rerolls: 0}});
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 21, 'dump', 'rock');
  const session = () => ({pos: [0.5, 0.5, 1.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()});
  let s = await commit(readSave().revision, 'checkpoint', session());
  const before = s.marketTime;
  w.advance(5);
  s = await commit(s.revision, 'checkpoint', session());
  assert.ok(Math.abs(s.marketTime - before - 10) < 1e-6);
});

test('a by-hand challenge done keeps the automation studies through a new world', async t => {
  const data = mockStorage(t);
  const session = atSingularity(41);
  start(data, {layer: 'black_hole', transited: true, seeds: [grown], topics: {done: ['mineral_assay'], job: null},
    automation: {unlocked: ['sell', 'repair'], off: ['repair'], job: null}, challenge: {active: null, done: ['by_hand']}});
  const offer = lawOffer(freshUniverse(), readSave().marketSeed);
  const s = await commit(readSave().revision, {type: 'new-world', laws: offer.slice(0, 2)}, session);
  assert.deepEqual([s.automation.unlocked, s.automation.off, s.topics.done], [['sell', 'repair'], ['repair'], []]);
});

test('a universe keeps a finished study through later new worlds', async t => {
  const data = mockStorage(t);
  const session = atSingularity(41);
  const u = {count: 2, laws: {}, favored: null, kept: [], raised: {}, rerolls: 0};
  start(data, {layer: 'black_hole', transited: true, seeds: [grown], universe: u,
    topics: {done: ['mineral_assay', 'ceramic_firing'], job: null},
    automation: {...readSave().automation, unlocked: ['sell']}});
  await assert.rejects(commit(readSave().revision, {type: 'keep-study', key: 't:ceramic_firing'}), /앞선 연구/);
  await assert.rejects(commit(readSave().revision, {type: 'keep-study', key: 't:portal_emission'}), /끝낸 연구/);
  let s = await commit(readSave().revision, {type: 'keep-study', key: 't:mineral_assay'});
  s = await commit(s.revision, {type: 'keep-study', key: 'a:sell'});
  assert.equal(universeLeft(s.universe), 0);
  await assert.rejects(commit(s.revision, {type: 'keep-study', key: 't:ceramic_firing'}), /우주가 부족/);
  await assert.rejects(commit(s.revision, {type: 'keep-study', key: 'a:sell'}), /보존할 수 없는/);
  const offer = lawOffer(s.universe, s.marketSeed);
  s = await commit(s.revision, {type: 'new-world', laws: offer.slice(0, 2)}, session);
  assert.deepEqual([s.topics.done, s.automation.unlocked, s.universe.count, s.universe.kept], [['mineral_assay'], ['sell'], 3, ['t:mineral_assay', 'a:sell']]);
  assert.equal(universeLeft(s.universe), 1);
  assert.deepEqual(migrations[55]({universe: {count: 1, laws: {}, favored: null}}).universe, {count: 1, laws: {}, favored: null, kept: [], raised: {}, rerolls: 0});
});

test('a universe raises a law cap or draws the offer again', async t => {
  const { lawCap } = await import('../next/universe.js');
  const data = mockStorage(t);
  start(data, {universe: {count: 3, laws: {slow: 1}, favored: null, kept: [], raised: {}, rerolls: 0}});
  const before = lawOffer(readSave().universe, readSave().marketSeed);
  assert.ok(!before.includes('slow'));
  let s = await commit(readSave().revision, {type: 'raise-law', law: 'slow'});
  assert.equal(lawCap(s.universe, 'slow'), 2);
  assert.ok(lawOffer(s.universe, s.marketSeed).length <= 3);
  s = await commit(s.revision, {type: 'raise-law', law: 'slow'});
  await assert.rejects(commit(s.revision, {type: 'raise-law', law: 'slow'}), /더 올릴 수 없는/);
  s = await commit(s.revision, 'reroll-laws');
  assert.deepEqual([s.universe.rerolls, universeLeft(s.universe)], [1, 0]);
  await assert.rejects(commit(s.revision, 'reroll-laws'), /우주가 부족/);
  await assert.rejects(commit(s.revision, {type: 'raise-law', law: 'cut'}), /우주가 부족/);
});

test('rerolls change the offer, fixed by the count', () => {
  const offers = new Set(Array.from({length: 8}, (_, r) => lawOffer({count: 0, laws: {}, rerolls: r}, 77).join()));
  assert.ok(offers.size > 1);
});

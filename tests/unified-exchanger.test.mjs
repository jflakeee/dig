import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations, decompositionPreview, linkReady, swallowing, sellPrice } from '../next/save.js';
import { topics, topicShown } from '../next/research.js';
import { createWorld, cellOwner } from '../next/world.js';
import { oreYield } from '../next/beyond.js';
import { roll } from '../next/roll.js';
import { drillCount } from '../next/upgrades.js';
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
const start = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], elements: {}, variants: {}, link: null, fluids: {water: 0, lava: 0}, ...extra});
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

// After the endings: research, the exchanger piece and the exchange drill (docs/dig-exchanger.md §3-4).
const drillTopics = {done: ['exchanger_twin', 'exchanger_drill'], job: null};
const exchanger = {id: 'exchanger-exchanger_twin', kind: 'exchanger', variant: 'standard', durability: 100};

test('exchanger research shows only after endings and hands over a piece', async t => {
  const data = mockStorage(t);
  assert.ok(!topicShown({endingsSeen: []}, 'exchanger_twin'));
  assert.ok(topicShown({endingsSeen: ['portal']}, 'exchanger_twin') && !topicShown({endingsSeen: ['portal']}, 'exchanger_triple'));
  assert.ok(topicShown({}, 'mineral_assay'));
  const t0 = topics.exchanger_twin;
  const rich = {energy: 100, elements: Object.fromEntries(Object.entries(t0.elements).map(([e, g]) => [e, g * 2])), elementLog: Object.keys(t0.elements)};
  data.set(saveKey, JSON.stringify(start(rich)));
  await assert.rejects(commit(readSave().revision, {type: 'study-topic', id: 'exchanger_twin'}), /연구할 수 없는/);
  data.set(saveKey, JSON.stringify(start({...rich, endingsSeen: ['portal'], marketTime: 0})));
  let s = await commit(readSave().revision, {type: 'study-topic', id: 'exchanger_twin'});
  // The market clock runs the topic out.
  data.set(saveKey, JSON.stringify({...s, marketTime: t0.seconds + 1}));
  s = await commit(readSave().revision, {type: 'checkpoint'});
  assert.ok(s.topics.done.includes('exchanger_twin'));
  assert.deepEqual(s.finds.filter(p => p.kind === 'exchanger').map(p => p.id), ['exchanger-exchanger_twin']);
  // Held in storage it carries decompositions alongside the built-in one.
  assert.equal(exchangerBatch(s), 2);
  // It is never traded, and goes on a mount only once the exchange drill is studied.
  assert.equal(sellPrice(s, {source: 'f', id: exchanger.id}), null);
  await assert.rejects(commit(s.revision, {type: 'equip', id: exchanger.id}), /교환 드릴 연구/);
});

const lavaWorld = () => createWorld(false, () => 0, 1.64, 2.8, undefined,
  key => key.startsWith('1,0,0:') && key.endsWith(':kind') ? 0.78 : 0, 5);
const session = world => ({pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
const swallowRoll = cell => {
  const {chunk, index} = cellOwner(...cell);
  return roll(5, chunk.join(',') + ':0:cell' + index + ':swallow');
};

test('a fitted exchanger swallows one drill\'s share of blocks into the store', async t => {
  const data = mockStorage(t);
  const base = start({energy: 50, endingsSeen: ['portal'], topics: drillTopics, mounts: [exchanger], finds: []});
  assert.ok(swallowing(base) && drillCount(base) === 2);
  const cells = Array.from({length: 12}, (_, i) => [2 + i, 0, 0]);
  const eaten = cells.find(c => swallowRoll(c) < 0.5), kept = cells.find(c => swallowRoll(c) >= 0.5);
  for (const [cell, swallowed] of [[eaten, true], [kept, false]]) {
    data.set(saveKey, JSON.stringify(base));
    const w = lavaWorld();
    w.dig(...cell);
    const s = await commit(readSave().revision, {type: 'drill', cell}, session(w));
    const stored = Object.values(s.vault.minerals).reduce((n, v) => n + v, 0);
    if (swallowed) {
      assert.ok(stored >= 1 && s.rocks === 0 && Object.keys(s.minerals).length === 0, 'all of it went to the store');
      assert.equal(s.energy, 50, 'no dust, no energy');
    } else {
      assert.equal(stored, 0);
      assert.equal(s.energy, 50.5);
    }
  }
});

test('the exchange drill takes the molten core as lava; a drill alone cannot', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({energy: 50, endingsSeen: ['portal'], topics: drillTopics, mounts: [exchanger], finds: []})));
  const w = lavaWorld();
  w.stream([32, 0, 0]);
  assert.ok(!w.dig(18, 0, 0));
  w.setSwallow(true);
  assert.ok(w.dig(18, 0, 0), 'the exchanger takes the core');
  assert.ok(!w.lavaAt(18, 0, 0), 'a hole until run-out lava fills it');
  const s = await commit(readSave().revision, {type: 'drill', cell: [18, 0, 0]}, session(w));
  assert.equal(s.fluids.lava, 1);
  assert.equal(s.blocksMined, readSave().blocksMined);
  // Without the exchanger fitted the save refuses it.
  data.set(saveKey, JSON.stringify(start({energy: 50, topics: {done: [], job: null}, mounts: [], fluids: {water: 0, lava: 0}, session: null})));
  await assert.rejects(commit(readSave().revision, {type: 'drill', cell: [18, 0, 0]}, session(w)), /용암은 채굴할 수 없습니다/);
});

test('ice melts into water one for one, within the cap', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({minerals: {water_ice: 5}, endingsSeen: ['portal'], topics: drillTopics})));
  const s = await commit(readSave().revision, {type: 'melt', count: 3});
  assert.deepEqual([s.minerals.water_ice, s.fluids.water], [2, 3]);
  await assert.rejects(commit(s.revision, {type: 'melt', count: 3}), /재료가 부족/);
  data.set(saveKey, JSON.stringify(start({minerals: {water_ice: 5}, topics: {done: [], job: null}})));
  await assert.rejects(commit(readSave().revision, {type: 'melt', count: 1}), /녹일 수 없습니다/);
});

test('v42 saves gain empty fluids', () => {
  assert.deepEqual(migrations[42]({}).fluids, {water: 0, lava: 0});
});

// Stage 3: letting water and lava out, and the ore they set (docs/dig-exchanger.md §5-6).
const emitTopics = {done: ['exchanger_twin', 'exchanger_drill', 'exchanger_emit'], job: null};

test('the fitted exchanger lets out a unit of water or lava once studied', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({endingsSeen: ['portal'], topics: emitTopics, mounts: [exchanger], finds: [], fluids: {water: 2, lava: 1}})));
  let s = await commit(readSave().revision, {type: 'emit', what: 'water'});
  s = await commit(s.revision, {type: 'emit', what: 'lava'});
  assert.deepEqual(s.fluids, {water: 1, lava: 0});
  await assert.rejects(commit(s.revision, {type: 'emit', what: 'lava'}), /용암이 없습니다/);
  // Not without the study, nor with the exchanger in storage.
  data.set(saveKey, JSON.stringify(start({endingsSeen: ['portal'], topics: drillTopics, mounts: [exchanger], finds: [], fluids: {water: 2, lava: 1}})));
  await assert.rejects(commit(readSave().revision, {type: 'emit', what: 'water'}), /방출할 수 없습니다/);
  data.set(saveKey, JSON.stringify(start({endingsSeen: ['portal'], topics: emitTopics, mounts: [], finds: [exchanger], fluids: {water: 2, lava: 1}})));
  await assert.rejects(commit(readSave().revision, {type: 'emit', what: 'water'}), /방출할 수 없습니다/);
});

// A world with gravity along -y so fluids run down: an open shaft dug at x=4.
const shaftWorld = () => {
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined, () => 0, 5);
  for (let y = 0; y >= -6; y--) w.dig(4, y, 0);
  return w;
};

test('water meeting lava sets an ore block that breaks away and pays', async t => {
  const w = shaftWorld();
  assert.ok(w.emit('lava', [4, -6, 0]), 'lava into the open shaft');
  assert.ok(!w.emit('water', [4, -6, 0]), 'not into a filled cell');
  assert.equal(w.lavaHeat(4, -6, 0) > 0, true);
  assert.ok(w.emit('water', [4, -5, 0]));
  assert.equal(w.lavaHeat(4, -5, 0), 'water');
  // A flow step later the lava has set into ore and the water is gone.
  w.advance(0.3);
  const found = w.mineralAt(4, -6, 0);
  assert.ok(found?.ore && found.base !== 'rock', JSON.stringify(found));
  assert.equal(w.lavaHeat(4, -5, 0), null);
  assert.ok(w.solid(4, -6, 0));
  // Mined, the save pays the ore's mineral from the committed list.
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({session: null, topics: {done: [], job: null}, mounts: []})));
  let s = await commit(readSave().revision, {type: 'checkpoint'}, session(w));
  const {chunk, index} = cellOwner(4, -6, 0);
  assert.ok(s.session.world.chunks.find(c => c.x === chunk[0] && c.y === chunk[1] && c.z === chunk[2]).ore.includes(index));
  assert.equal(w.dig(4, -6, 0), true);
  const pay = oreYield(5, 'dump', chunk, index);
  const before = s.minerals[pay.base] ?? 0;
  s = await commit(s.revision, {type: 'drill', cell: [4, -6, 0]}, session(w));
  assert.ok((s.minerals[pay.base] ?? 0) - before >= 1);
  // Once taken it is not paid again.
  const again = await commit(s.revision, {type: 'drill', cell: [4, -6, 0]}, session(w));
  assert.equal(again.minerals[pay.base], s.minerals[pay.base]);
});

test('water dries away after a minute', () => {
  const w = shaftWorld();
  w.emit('water', [4, -6, 0]);
  w.advance(30);
  assert.equal(w.lavaHeat(4, -6, 0), 'water');
  w.advance(31);
  assert.equal(w.lavaHeat(4, -6, 0), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey } from '../next/save.js';
import { upgradeCost, cellsPerStroke, bodyRadius, drillCount } from '../next/upgrades.js';
import { capacity, carFill } from '../next/train.js';
import { craftCost } from '../next/craft.js';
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

test('the next level costs the base times that level, with no top', () => {
  assert.deepEqual(upgradeCost({upgrades: {wagon: 0}}, 'wagon'), {iron: 3, rock: 8});
  assert.deepEqual(upgradeCost({upgrades: {wagon: 2}}, 'wagon'), {iron: 9, rock: 24});
  // Every upgrade keeps going (docs/dig-genre-mechanics.md §1), dearer each level.
  // Drills are crafted pieces now; the fourth costs four times the base, as the upgrade did.
  const drill = {kind: 'mount_drill', durability: 100};
  assert.deepEqual(craftCost({mounts: [drill, drill], finds: [drill]}, 'mount_drill'), {iron: 20, wolframite: 4, rock: 40});
  // Past level 10 each level costs 12% more again.
  assert.deepEqual(upgradeCost({upgrades: {body: 9}}, 'body'), {iron: 40, copper_ore: 20, rock: 100});
  assert.deepEqual(upgradeCost({upgrades: {body: 10}}, 'body'), {iron: Math.ceil(4 * 11 * 1.12), copper_ore: Math.ceil(2 * 11 * 1.12), rock: Math.ceil(10 * 11 * 1.12)});
  assert.equal(upgradeCost({upgrades: {body: 29}}, 'body').rock, Math.ceil(10 * 30 * 1.12 ** 20));
});

test('upgrades widen the hold, the body and the cut', () => {
  const s = {upgrades: {body: 2, wagon: 1, bore: 1}, mounts: [{kind: 'mount_drill', durability: 100}, {kind: 'mount_drill', durability: 100}], wagons: ['w1', 'w2']};
  // Body 1,200 + 2 × 600; each wagon 1,200 + 400.
  assert.equal(capacity(s), 2400 + 2 * 1600);
  assert.deepEqual(carFill({...s, rocks: 3200, minerals: {}}), [1, 800 / 1600, 0]);
  assert.ok(Math.abs(bodyRadius(s) - 0.92 * 1.4) < 1e-9);
  assert.equal(drillCount(s), 3);
  // Three drills, bore 1 (×2), body ×1.4 → cross-section ×1.96.
  assert.equal(cellsPerStroke(s), 12);
  assert.equal(cellsPerStroke({}), 1);
});

test('an upgrade spends minerals, levels once and counts as equipment work', async t => {
  const data = mockStorage(t);
  start(data, {rocks: 30, minerals: {iron: 20}});
  let s = await commit(0, {type: 'upgrade', id: 'wagon'});
  assert.deepEqual([s.upgrades.wagon, s.rocks, s.minerals.iron, s.actions.equip], [1, 22, 17, 1]);
  s = await commit(s.revision, {type: 'upgrade', id: 'wagon'});
  assert.deepEqual([s.upgrades.wagon, s.rocks, s.minerals.iron], [2, 6, 11]);
  await assert.rejects(commit(s.revision, {type: 'upgrade', id: 'wagon'}), /재료가 부족/);
  await assert.rejects(commit(s.revision, {type: 'upgrade', id: 'warp'}), /강화할 수 없습니다/);
});

test('several drills pay every cut cell once in one save', async t => {
  const data = mockStorage(t);
  start(data, {});
  const world = createWorld(true, () => 0);
  const cells = [[0, 0, 3], [1, 0, 3], [0, 1, 3]];
  for (const c of cells) world.dig(...c);
  const w = world.snapshot();
  delete w.seed;
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w};
  const before = readSave();
  const s = await commit(before.revision, {type: 'drill', cell: cells[0], cells}, session);
  assert.equal(s.blocksMined, 3);
  assert.equal(s.revision, before.revision + 1);
  const again = await commit(s.revision, {type: 'drill', cell: cells[0], cells}, session);
  assert.equal(again.blocksMined, 3, 'already cut cells are not paid twice');
  await assert.rejects(commit(s.revision, {type: 'drill', cell: cells[0], cells: []}, session), /채굴 기록/);
});

test('a version-16 save gains level-0 upgrades and malformed levels are rejected', t => {
  const data = mockStorage(t);
  const clean = readSave();
  const {upgrades, ...old} = clean;
  data.set(saveKey, JSON.stringify({...old, version: 16}));
  // Version 16 added the four upgrades; later ones add the collector, reach,
  // lamps and glow; version 35 turns drills and lamps into pieces.
  assert.deepEqual(readSave().upgrades, {body: 0, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0, exchanger_size: 0, exchanger_link: 0});
  data.set(saveKey, JSON.stringify({...clean, upgrades: {body: -1, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0, exchanger_size: 0, exchanger_link: 0}}));
  assert.throws(() => readSave(), /읽을 수 없습니다/);
  data.set(saveKey, JSON.stringify({...clean, upgrades: {...clean.upgrades, drills: 0}}));
  assert.throws(() => readSave(), /읽을 수 없습니다/);
});

test('a version-34 save turns its drill and lamp levels into fitted pieces and keeps its cut and view', async t => {
  const { viewReach } = await import('../next/upgrades.js');
  const data = mockStorage(t);
  const clean = readSave();
  const old = {...clean, version: 34, front: 'drill-1', drills: ['drill-1'],
    upgrades: {...clean.upgrades, drills: 3, lamps: 2, bore: 1}, mounts: Array(6).fill(null)};
  old.mounts[5] = {id: 'b', kind: 'time_bomb', variant: 'standard', durability: 80};
  data.set(saveKey, JSON.stringify(old));
  const s = readSave();
  assert.equal(s.upgrades.drills, undefined);
  // Six mounts: the bomb, three drills, then the lamps and the two chains as
  // far as they fit; the rest wait in storage.
  const all = [...s.mounts.filter(Boolean), ...s.finds].map(p => p.kind).sort();
  assert.deepEqual(all, ['anchor_chain', 'anchor_chain', 'mount_drill', 'mount_drill', 'mount_drill', 'mount_lamp', 'mount_lamp', 'time_bomb']);
  assert.equal(s.mounts.filter(Boolean).length, 6);
  assert.equal(drillCount(s), 4);
  assert.equal(cellsPerStroke(s), 8);
  assert.equal(viewReach(s), 21 - 3 * s.finds.filter(p => p.kind === 'mount_lamp').length);
});

test('the collector reaches 2.5 m and one metre further per level', async () => {
  const { collectorRange, upgradeCost } = await import('../next/upgrades.js');
  assert.equal(collectorRange({upgrades: {collector: 0}}), 2.5);
  assert.equal(collectorRange({upgrades: {collector: 5}}), 7.5);
  assert.deepEqual(upgradeCost({upgrades: {collector: 1}}, 'collector'), {copper_ore: 6, nickel_ore: 2, rock: 16});
  assert.deepEqual(upgradeCost({upgrades: {collector: 5}}, 'collector'), {copper_ore: 18, nickel_ore: 6, rock: 48});
  assert.equal(collectorRange({upgrades: {collector: 20}}), 22.5);
});

test('drill reach adds half a metre per level, without end', async () => {
  const { drillReach, upgradeCost } = await import('../next/upgrades.js');
  assert.deepEqual([0, 1, 3].map(n => drillReach({upgrades: {reach: n}})), [0, 0.5, 1.5]);
  assert.deepEqual(upgradeCost({upgrades: {reach: 0}}, 'reach'), {iron: 4, graphite: 1, rock: 8});
  assert.deepEqual(upgradeCost({upgrades: {reach: 3}}, 'reach'), {iron: 16, graphite: 4, rock: 32});
});

test('each fitted lamp widens the view by three cells, up to 30', async () => {
  const { viewReach } = await import('../next/upgrades.js');
  const lamps = n => ({mounts: Array(n).fill({kind: 'mount_lamp', durability: 100})});
  assert.deepEqual([0, 2, 4, 9].map(n => viewReach(lamps(n))), [15, 21, 27, 30]);
});

test('thrusters speed and turn the machine, at most twice', async () => {
  const { thrust, turnBoost } = await import('../next/upgrades.js');
  const fit = n => ({mounts: Array(n).fill({kind: 'thruster', durability: 100})});
  assert.equal(thrust(fit(0)), 1);
  assert.ok(Math.abs(thrust(fit(2)) - 1.08 ** 2) < 1e-9 && Math.abs(turnBoost(fit(2)) - 1.21) < 1e-9);
  assert.deepEqual([thrust(fit(20)), turnBoost(fit(20))], [2, 2]);
});

test('the machine grows with what it has mined, ever slower', async () => {
  const { growth, bodyRadius, cellsPerStroke, baseRadius } = await import('../next/upgrades.js');
  const at = n => growth({blocksMined: n});
  assert.equal(at(0), 1);
  assert.ok(Math.abs(at(500) - 1.25) < 1e-9);
  assert.ok(Math.abs(at(1500) - 1.5) < 1e-9);
  assert.ok(Math.abs(at(7500) - 2) < 1e-9);
  assert.ok(at(1e6) > at(1e5));
  assert.ok(Math.abs(bodyRadius({blocksMined: 7500, upgrades: {body: 0}}) - 2 * baseRadius) < 1e-9);
  assert.equal(cellsPerStroke({blocksMined: 7500, upgrades: {bore: 0}, mounts: [{kind: 'mount_drill', durability: 100}]}), 8);
});

test('a bigger body clears its wider tunnel as fast as the base body clears its own', () => {
  // Cells to clear per metre grow with the cross-section; so does the cut.
  for (const body of [0, 3, 6, 12]) {
    const s = {upgrades: {body, bore: 0}};
    const r = bodyRadius(s), perMetre = Math.PI * r * r;
    const base = Math.PI * 0.92 * 0.92;
    assert.ok(Math.abs(cellsPerStroke(s) / perMetre - 1 / base) / (1 / base) < 0.25, String(body));
  }
});

test('a stroke wears the drill once however many cells it takes', async t => {
  const data = mockStorage(t);
  start(data, {drillCondition: 100});
  const world = createWorld(true, () => 0);
  const cells = [[0, 0, 3], [1, 0, 3], [0, 1, 3], [1, 1, 3], [0, 0, 4], [1, 0, 4]];
  for (const c of cells) world.dig(...c);
  const w = world.snapshot();
  delete w.seed;
  t.mock.method(Math, 'random', () => 0);
  const s = await commit(readSave().revision, {type: 'drill', cell: cells[0], cells},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w});
  assert.equal(s.blocksMined, 6);
  assert.equal(s.drillCondition, 98);
});

test('only rock in the direction of motion stops the hull', async () => {
  const { blockingCells } = await import('../next/world.js');
  const around = [[0, 0, 2], [0, 0, -2], [2, 0, 0], [-2, 0, 0], [1, 0, 1]];
  const ahead = blockingCells(around, [0.5, 0.5, 0.5], [0, 0, 1]);
  assert.deepEqual(ahead, [[0, 0, 2], [1, 0, 1]]);
  assert.deepEqual(blockingCells(around, [0.5, 0.5, 0.5], [0, 0, -1]), [[0, 0, -2]]);
  assert.deepEqual(blockingCells(around, [0.5, 0.5, 0.5], [0, 0, 0]), []);
});

test('one stroke may save a whole 6×6×6 block, up to 512 cells (an 8×8×8 block)', async t => {
  const data = mockStorage(t);
  start(data, {});
  const world = createWorld(true, () => 0);
  const cells = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 3; z < 9; z++) cells.push([x, y, z]);
  for (const c of cells) world.dig(...c);
  const w = world.snapshot();
  delete w.seed;
  const s = await commit(readSave().revision, {type: 'drill', cell: cells[0], cells},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w});
  assert.equal(s.blocksMined, 216);
  await assert.rejects(commit(s.revision, {type: 'drill', cell: cells[0], cells: Array(513).fill(cells[0])},
    {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w}), /채굴 기록/);
});

test('the cost curve: linear to level 10, then 12% steeper per level; capped upgrades stay linear', async () => {
  const { costScale } = await import('../next/upgrades.js');
  assert.deepEqual([1, 5, 10].map(n => costScale(n, false)), [1, 5, 10]);
  assert.ok(Math.abs(costScale(30, false) / 30 - 1.12 ** 20) < 1e-9);
  assert.ok(costScale(30, false) > 280 && costScale(30, false) < 300, 'about 289 times the base at level 30');
  assert.equal(costScale(30, true), 30);
  // The next level always costs more than the last.
  for (let n = 2; n < 60; n++) assert.ok(costScale(n, false) > costScale(n - 1, false));
});

test('the next goal is the upgrade nearest to affordable, by the average share held', async () => {
  const { nextGoal, upgradeCost } = await import('../next/upgrades.js');
  const s = {upgrades: {body: 0, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0, exchanger_size: 0, exchanger_link: 0}};
  const held = {iron: 3, rock: 8, copper_ore: 0, wolframite: 0, graphite: 0, nickel_ore: 0, quartz: 0, coal: 0};
  const goal = nextGoal(s, id => held[id] ?? 0);
  // The wagon upgrade (iron 3, rock 8) is fully covered.
  assert.deepEqual([goal.id, goal.level, goal.ready, goal.progress], ['wagon', 1, true, 1]);
  const short = nextGoal(s, id => ({iron: 2, rock: 8})[id] ?? 0);
  assert.equal(short.id, 'wagon');
  assert.ok(Math.abs(short.progress - (2 / 3 + 1) / 2) < 1e-9);
  assert.equal(short.scarce, 'iron');
  assert.ok(upgradeCost(s, 'wagon'));
});

test('milestones at 10, 25, 50 and 100: the bore doubles the cut, the body adds four mounts', async () => {
  const { milestonesReached, nextMilestone, mountBonus, cellsPerStroke } = await import('../next/upgrades.js');
  const { mountCount, maxMounts } = await import('../next/mounts.js');
  const at = (id, n) => ({upgrades: {body: 0, bore: 0, [id]: n}});
  assert.deepEqual([0, 9, 10, 24, 25, 50, 100, 300].map(n => milestonesReached(at('bore', n), 'bore')), [0, 0, 1, 1, 2, 3, 4, 4]);
  assert.deepEqual([0, 10, 99, 100].map(n => nextMilestone(at('bore', n), 'bore')), [10, 25, 100, null]);
  assert.equal(nextMilestone(at('wagon', 3), 'wagon'), null);
  // Bore 9 → 10 jumps from 10 to 22 cells a stroke, not 11.
  assert.deepEqual([9, 10].map(n => cellsPerStroke(at('bore', n))), [10, 22]);
  assert.deepEqual([9, 10, 25].map(n => mountBonus(at('body', n))), [0, 4, 8]);
  assert.equal(mountCount(1, 4), 10);
  assert.equal(mountCount(10, 16), maxMounts);
});

test('a body milestone adds mounts at once; the fitted pieces keep their places', async t => {
  const data = mockStorage(t);
  const drill = {id: 'd', kind: 'mount_drill', variant: 'standard', durability: 100};
  start(data, {rocks: 999, minerals: {iron: 999, copper_ore: 999}, upgrades: {...readSave().upgrades, body: 9}, mounts: [drill, ...Array(9).fill(null)]});
  const before = readSave();
  const s = await commit(before.revision, {type: 'upgrade', id: 'body'});
  assert.equal(s.upgrades.body, 10);
  assert.ok(s.mounts.length >= before.mounts.length + 4, s.mounts.length + ' vs ' + before.mounts.length);
  assert.equal(s.mounts.filter(Boolean).length, 1);
});

test('the cut tapers past 64 cells as t·(x/t)^0.8; two topics move the start and soften the power', async () => {
  const { softCap, cutCap, rawCut, cellsPerStroke } = await import('../next/upgrades.js');
  assert.equal(softCap(40, 64, 0.8), 40);
  assert.equal(softCap(64, 64, 0.8), 64);
  assert.equal(softCap(256, 64, 0.8), Math.round(64 * 4 ** 0.8));
  assert.ok(softCap(256, 64, 0.85) > softCap(256, 64, 0.8));
  const s = topics => ({upgrades: {bore: 25, body: 0}, topics: {done: topics, job: null}});
  // Bore 25: 26 × 2² = 104 raw cells.
  assert.equal(rawCut(s([])), 104);
  assert.deepEqual(cutCap(s([])), {start: 64, power: 0.8});
  assert.equal(cellsPerStroke(s([])), Math.round(64 * (104 / 64) ** 0.8));
  assert.equal(cellsPerStroke(s(['cut_balance'])), 104);
  assert.deepEqual(cutCap(s(['cut_balance', 'cut_damping'])), {start: 128, power: 0.85});
  // Below the start nothing changes.
  assert.equal(cellsPerStroke({upgrades: {bore: 1, body: 0}}), 2);
});

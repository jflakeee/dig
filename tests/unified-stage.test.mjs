import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld, radius } from '../next/world.js';
import { downscale, upscale, downCell, downPoint, upPoint } from '../next/rescale.js';
import { expandCut } from '../next/blocks.js';
import { stageOf, stageFor, stageYield, bodyRadius, fullRadius, sizeScale } from '../next/upgrades.js';
import { capacity } from '../next/train.js';

// A world whose chunks around chunk 6 (cells 160..) were made with the body
// at 1.8: grain-2 scaled chunks, some of them dug.
function prepared() {
  const world = createWorld(false, undefined, undefined, undefined, undefined, undefined, 11);
  world.setBody(radius * 1.8);
  const p = [6 * 32 + 0.5, 6 * 32 + 0.5, 6 * 32 + 0.5];
  world.stream(p);
  for (let x = 6 * 32 - 20; x < 6 * 32 + 20; x++)
    for (let y = 6 * 32 - 20; y < 6 * 32 + 20; y++) world.solid(x, y, 6 * 32);
  // A tunnel of cuts, whole base blocks at a time.
  const options = (corner, cell) => world.grainAt(cell) ?? [1];
  for (let x = 6 * 32 - 12; x < 6 * 32 + 12; x++) world.cut(expandCut(world.solid, world.seed, [[x, 6 * 32, 6 * 32]], options));
  return {world, p};
}

test('the stage follows the body: one each time it doubles; the body the world holds stays 1 to 2', () => {
  for (const [body, stage] of [[0, 0], [5, 1], [14, 1], [15, 2], [35, 3]]) {
    const s = {upgrades: {body}};
    assert.equal(stageFor(s), stage, String(body));
    const at = {...s, stage};
    assert.ok(bodyRadius(at) / radius >= 1 - 1e-9 && bodyRadius(at) / radius < 2, String(body));
    assert.equal(sizeScale(at), fullRadius(at) / radius);
  }
  assert.equal(stageYield({stage: 2}), 64);
  assert.equal(capacity({stage: 1, upgrades: {}, wagons: []}), 8 * capacity({upgrades: {}, wagons: []}));
});

test('halving the world: a grain-2 chunk becomes one ordinary chunk, the same shape, cut and minerals', () => {
  const {world} = prepared();
  const snap = world.snapshot();
  const next = createWorld(false, undefined, undefined, undefined, downscale(snap), undefined, 11);
  assert.equal(next.stage, 1);
  let checked = 0, open = 0;
  for (let x = 6 * 32 - 14; x < 6 * 32 + 14; x += 2)
    for (let y = 6 * 32 - 14; y < 6 * 32 + 14; y += 2) {
      const old = [x, y, 6 * 32 - (6 * 32 + 1) % 2 * 0];
      if (!world.grainAt(old)) continue;
      const base = world.baseBlock(...old).anchor;
      const cell = downCell(base);
      assert.equal(next.grainAt(cell), null, 'an ordinary chunk now');
      assert.equal(next.solid(...cell), world.solid(...base), base.join());
      if (world.solid(...base)) assert.deepEqual(next.mineralAt(...cell), world.mineralAt(...base), base.join());
      else open++;
      checked++;
    }
  assert.ok(checked > 50 && open > 0, checked + ' ' + open);
});

test('the machine stays where it was: points halve about the same frame', () => {
  const p = [100.25, -3.5, 7];
  assert.deepEqual(upPoint(downPoint(p)), p);
  const cell = [6 * 32 - 15 + 4, 0, 0];
  // The cell holding a point holds the point's halved image.
  assert.deepEqual(downCell(cell), downPoint(cell.map(v => v + 0.5)).map(Math.floor));
});

test('chunks that were not scaled keep every open cell open (rock, halved)', () => {
  const world = createWorld(false, undefined, undefined, undefined, undefined, undefined, 5);
  world.stream([0.5, 0.5, 0.5]);
  for (let x = -5; x < 6; x++) world.solid(x, 0, 0);
  for (let x = 3; x < 9; x++) world.dig(x, 0, 0);
  const next = createWorld(false, undefined, undefined, undefined, downscale(world.snapshot()), undefined, 5);
  for (let x = 3; x < 9; x++) assert.equal(next.solid(...downCell([x, 0, 0])), false, String(x));
});

test('doubling back is exact', () => {
  const {world} = prepared();
  const down = downscale(world.snapshot());
  const back = createWorld(false, undefined, undefined, undefined, upscale(down), undefined, 11);
  const mid = createWorld(false, undefined, undefined, undefined, down, undefined, 11);
  assert.equal(back.stage, 0);
  for (let x = 6 * 32 - 14; x < 6 * 32 + 14; x++) {
    const cell = [x, 6 * 32, 6 * 32];
    assert.equal(back.solid(...cell), mid.solid(...downCell(cell)), String(x));
  }
});

test('a save takes a rescaled world, moves its kept cells, and pays 8 times a stage', async t => {
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const {world, p} = prepared();
  const old = {pos: p, velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], transited: true, variants: {},
    upgrades: {...readSave().upgrades, body: 5}, resonance: {...readSave().resonance, cell: [p[0] - 0.5, p[1] - 0.5, p[2] - 0.5]}, session: old}));
  const before = readSave();
  assert.equal(stageFor(before), 1);
  const halved = {...old, pos: downPoint(p), world: downscale(world.snapshot())};
  // Only toward the stage the body calls for, one at a time, with the world of that stage.
  await assert.rejects(commit(before.revision, {type: 'rescale', stage: 2}, halved), /단계/);
  await assert.rejects(commit(before.revision, {type: 'rescale', stage: 1}, old), /단계/);
  let s = await commit(before.revision, {type: 'rescale', stage: 1}, halved);
  assert.equal(s.stage, 1);
  assert.equal(s.session.world.stage, 1);
  assert.deepEqual(s.resonance.cell, downCell([p[0] - 0.5, p[1] - 0.5, p[2] - 0.5]));
  // A cell of stage 1 pays 8.
  const next = createWorld(false, undefined, undefined, undefined, s.session.world, undefined, 11);
  const target = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(d => downCell([6 * 32 + 14 + d, 6 * 32, 6 * 32])).find(c => next.solid(...c) && next.mineralAt(...c)?.base === 'rock' && !next.mineralAt(...c)?.companion);
  assert.ok(target);
  next.cut([target]);
  const rocks = s.rocks;
  s = await commit(s.revision, {type: 'drill', cell: target, cells: [target]}, {...halved, world: next.snapshot()});
  assert.equal(s.rocks - rocks, 8);
});

test('a new game starts at the first stage; a save reset at stage 3 reads again', async t => {
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  const { commit, readSave, saveKey } = await import('../next/save.js');
  // Reset at stage 3: the stage goes with everything else.
  data.set(saveKey, JSON.stringify({...readSave(), stage: 3, upgrades: {...readSave().upgrades, body: 35}}));
  const s = await commit(readSave().revision, {type: 'reset'});
  assert.equal(s.stage, undefined);
  // A save made before this fix: reset at stage 3, its world built 1/8 size.
  const tiny = {hull: 100, pos: [0.5, 0.5, 1.8], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: true, entered: -1,
    world: {seed: 807206862, layer: 'dump', era: 'now', stage: 3, generations: [], elapsed: 2, center: [0, 0, 0], hasMouth: true,
      cargoTime: 0.02, chunks: [{x: 0, y: 0, z: 1, kind: 'rock', seed: 0, remaining: Array(6).fill(1024), faces: [], epoch: 0, scale: 0.13, air: []}]}};
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], transited: false, minerals: {coal: 512}, stage: 3, session: tiny}));
  const back = readSave();
  assert.equal(back.stage, 0);
  assert.equal(back.session, null);
  assert.equal(back.minerals.coal, 512);
});

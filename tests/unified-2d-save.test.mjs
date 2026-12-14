import assert from 'node:assert/strict';
import { test } from 'node:test';

// Regression (2026-12-14): on the 2D map a drill cut a block beside the plane;
// the world dug the plane cell but the save was told the off-plane cell, found
// no such cut and failed. A checkpoint then saved, the next cut failed again:
// "저장 실패" and "저장 복구" in a loop.
test('a flat world cuts the plane cell and the save accepts it', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { createWorld } = await import('../next/world.js');
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  world.setFlat(0, 0.5);
  // Two blocks beside the plane and one on it, all the same plane cell or next to it.
  const cut = world.cut([[1, 0, 6], [-1, 0, 6], [0, 0, 7]]);
  assert.deepEqual(cut, [[0, 0, 6], [0, 0, 7]]);
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  const before = readSave();
  const s = await commit(before.revision, {type: 'drill', cell: cut[0], cells: cut}, session);
  assert.equal(s.blocksMined, before.blocksMined + 2);
  // The off-plane cell itself was never cut in the world's record.
  await assert.rejects(commit(s.revision, {type: 'drill', cell: [1, 0, 8], cells: [[1, 0, 8]]}, session), /채굴 기록/);
});

// 2026-12-14: on the 2D map a block's kind is rolled at random the moment it
// is first seen, kept in the world (and so the save), and paid when mined.
test('a block seen on the 2D map gets a kind rolled at random once, kept through a save', async () => {
  const { createWorld, seenYield } = await import('../next/world.js');
  const cell = [0, 0, 9];
  const kinds = new Set();
  const random = Math.random;
  try {
    for (let i = 0; i < 40; i++) {
      Math.random = () => (i + 0.5) / 40;
      const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 3);
      world.setFlat(0, 0.5);
      assert.equal(world.reveal(...cell), true);
      const first = world.mineralAt(...cell);
      Math.random = () => 0.999;
      assert.equal(world.reveal(...cell), false, 'rolled once');
      assert.deepEqual(world.mineralAt(...cell), first, 'and kept');
      kinds.add(JSON.stringify(first));
      // Saved and loaded, it is the same kind.
      const again = createWorld(true, () => 0, undefined, undefined, world.snapshot(), undefined, 3);
      assert.deepEqual(again.mineralAt(...cell), first);
    }
  } finally { Math.random = random; }
  assert.ok(kinds.size > 3, 'the roll is not the seed: ' + kinds.size + ' kinds');
  assert.equal(seenYield({seen: {5: ['nope', null, null, null]}}, 5), null, 'an unknown kind is ignored');
});

test('mining a seen block pays the kind it was seen as', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const { createWorld } = await import('../next/world.js');
  const { variants } = await import('../next/minerals.js');
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 5);
  world.setFlat(0, 0.5);
  world.reveal(0, 0, 9);
  // Whatever was rolled, make it gold to tell it from the seed's kind.
  const snap = world.snapshot();
  const owner = snap.chunks.find(c => c.seen);
  const index = Number(Object.keys(owner.seen)[0]);
  const gold = ['gold', variants.gold[0][0], null, null];
  const loaded = createWorld(true, () => 0, undefined, undefined, {...snap, chunks: snap.chunks.map(c => c === owner ? {...c, seen: {[index]: gold}} : c)}, undefined, 5);
  loaded.setFlat(0, 0.5);
  assert.equal(loaded.mineralAt(0, 0, 9).base, 'gold');
  const cut = loaded.cut([[0, 0, 9]]);
  const session = {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: loaded.snapshot()};
  const before = readSave();
  const s = await commit(before.revision, {type: 'drill', cell: cut[0], cells: cut}, session);
  assert.equal((s.minerals.gold ?? 0) - (before.minerals?.gold ?? 0), 1);
});

// 2026-12-14: a chunk that is reset and made again rolls its blocks afresh,
// even at the same place: neither the seed nor the old roll comes back.
test('a block in a reset chunk is rolled again when seen', async () => {
  const { createWorld } = await import('../next/world.js');
  const random = Math.random;
  const cell = [0, 0, 40];
  const kinds = new Set();
  try {
    const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 9);
    world.setFlat(0, 0.5);
    for (let i = 0; i < 30; i++) {
      world.stream([0.5, 0.5, 40.5]);
      if (!world.solid(...cell)) world.stream([0.5, 0.5, 0.5]);
      Math.random = () => (i * 7 % 30 + 0.5) / 30;
      assert.equal(world.reveal(...cell), true, 'rolled again after reset ' + i);
      kinds.add(JSON.stringify(world.mineralAt(...cell)));
      // Leave far enough that the chunk is dropped and made again later.
      world.stream([0.5, 0.5, 400.5]);
      world.stream([0.5, 0.5, 0.5]);
    }
  } finally { Math.random = random; }
  assert.ok(kinds.size > 3, kinds.size + ' kinds');
});

test('the 2D map remembers where it has looked: a rolled kind or a cut, nothing else', async () => {
  const { createWorld } = await import('../next/world.js');
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 3);
  world.setFlat(0, 0.5);
  assert.equal(world.seenAt(0, 0, 0), true, 'the starting room was cut');
  assert.equal(world.seenAt(0, 0, 9), false);
  world.reveal(0, 0, 9);
  assert.equal(world.seenAt(0, 0, 9), true);
  assert.equal(world.seenAt(3, 0, 9), true, 'off the plane is the plane cell');
  const again = createWorld(true, () => 0, undefined, undefined, world.snapshot(), undefined, 3);
  again.setFlat(0, 0.5);
  assert.equal(again.seenAt(0, 0, 9), true, 'kept through a save');
});

// 2026-12-14: a chunk that is reset and made again is unseen again.
test('a reset chunk forgets what was seen in it', async () => {
  const { createWorld } = await import('../next/world.js');
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 9);
  world.setFlat(0, 0.5);
  const cell = [0, 0, 40];
  world.stream([0.5, 0.5, 40.5]);
  world.reveal(...cell);
  assert.equal(world.seenAt(...cell), true);
  const before = world.epochAt(...cell);
  world.stream([0.5, 0.5, 400.5]);
  world.stream([0.5, 0.5, 40.5]);
  assert.equal(world.epochAt(...cell), before + 1, 'made again');
  assert.equal(world.seenAt(...cell), false, 'and unseen');
});

// Regression (2026-12-14): the drill's blocker search walked every depth
// across the 2D map's plane, so one map cell came back several times (at
// depths whose large-block sizes differ) and one stroke outlined and cut
// overlapping blocks. On a flat world each blocker is a distinct plane cell.
test('a flat world finds each blocking map cell once, on the plane', async () => {
  const { createWorld } = await import('../next/world.js');
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 1);
  const p = [0.5, -8.5, 0.5];
  assert.ok(world.blockers(p, 1.6).some(c => c[0] !== 0), '3D still walks every depth');
  world.setFlat(0, 0.5);
  const found = world.blockers(p, 1.6);
  assert.ok(found.length > 0);
  assert.ok(found.every(c => c[0] === 0), 'all on the plane');
  assert.equal(new Set(found.map(c => c.join())).size, found.length, 'no cell twice');
  assert.deepEqual(world.plane([3, 1, 2]), [0, 1, 2]);
});

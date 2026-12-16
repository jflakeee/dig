import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grainFor, grainSizes, blockFrame, bigBlock, expandCut, maxCut } from '../next/blocks.js';
import { createWorld, radius, portalHolds } from '../next/world.js';
import { lavaCore, naturalSolid } from '../next/chunk-terrain.js';

// A world made away from the origin's neighbours with the body at `scale`.
function grown(scale, seed = 7) {
  const world = createWorld(false, undefined, undefined, undefined, undefined, undefined, seed);
  world.setBody(radius * scale);
  return world;
}

test('the grain follows the body: doubling steps, capped at 8', () => {
  // Each doubling of the body doubles the grain, up to 8.
  // From 1.5 new chunks are grain 2, ready for the world to be halved at 2.
  assert.deepEqual([1, 1.49, 1.5, 1.99, 2, 0.92 * 2 / 0.92, 3.9, 4, 7.9, 8, 20].map(grainFor), [1, 1, 2, 2, 2, 2, 2, 4, 4, 8, 8]);
  for (let g of [1, 2, 3, 4, 5, 6, 8]) {
    assert.ok(grainSizes(g).length >= 1);
    assert.ok(grainSizes(g).every(m => (m * g) ** 3 <= maxCut));
  }
});

test('a chunk made with a large body is a scaled chunk: g×g×g chunks, made and kept whole', () => {
  const world = grown(2);
  const cell = [5 * 32, 5 * 32, 5 * 32];
  world.stream(cell.map(v => v + 0.5));
  const frame = world.grainAt(cell);
  assert.equal(frame.grain, 2);
  // Its other chunks are made as they are reached, all one scaled chunk.
  assert.ok(!world.hasChunk(4, 4, 4));
  for (let d = 0; d < 8; d++) {
    const c = [4 + (d & 1), 4 + ((d >> 1) & 1), 4 + (d >> 2)];
    world.solid(...c.map(n => n * 32));
    assert.deepEqual(world.grainAt(c.map(n => n * 32)), frame);
  }
  // Even after the body grows again.
  world.setBody(radius * 4);
  world.solid(4 * 32, 3 * 32, 4 * 32);
  assert.deepEqual(world.grainAt([4 * 32, 3 * 32, 4 * 32]).grain, 4, 'outside it: the new size');
  world.setBody(radius * 2);
  // It stays while the machine is within its own size of it, and goes whole.
  let reset = world.stream([7 * 32 + 0.5, 5 * 32 + 0.5, 5 * 32 + 0.5]);
  assert.equal(reset.filter(k => /^[45],[45],[45]$/.test(k)).length, 0, 'two chunks off a scale-2 chunk: kept');
  reset = world.stream([8 * 32 + 0.5, 5 * 32 + 0.5, 5 * 32 + 0.5]);
  assert.equal(reset.filter(k => /^[45],[45],[45]$/.test(k)).length, 8, 'past its size: all eight go together');
});

test('chunks already made keep their size; only new ones scale', () => {
  const world = grown(1);
  world.stream([5 * 32 + 0.5, 0.5, 0.5]);
  assert.equal(world.grainAt([5 * 32, 0, 0]), null);
  world.setBody(radius * 4);
  // The chunk the machine is in stays as it was, its new neighbour scales.
  assert.equal(world.solid(5 * 32, 0, 0) !== undefined, true);
  assert.equal(world.grainAt([5 * 32, 0, 0]), null);
  world.solid(7 * 32, 0, 0);
  assert.equal(world.grainAt([7 * 32, 0, 0]).grain, 4);
  // The scaled chunk grew around the chunks already there, not over them.
  assert.equal(world.grainAt([5 * 32, 0, 0]), null);
});

test('the arrival chunk and its neighbours are never scaled', () => {
  const world = grown(4);
  for (const n of [-1, 0, 1]) {
    world.solid(n * 32, 0, 0);
    assert.equal(world.grainAt([n * 32, 0, 0]), null, String(n));
  }
  world.solid(-5 * 32, 0, 0);
  assert.equal(world.grainAt([-5 * 32, 0, 0]).grain, 4);
});

test('a scaled chunk cuts in base blocks, whatever cell is asked for', () => {
  const world = grown(2.2);
  const at = [6 * 32 + 3, 6 * 32 + 3, 6 * 32 + 3];
  world.stream(at.map(v => v + 0.5));
  const options = (corner, cell) => world.grainAt(cell) ?? [1, 2, 3];
  // Find a solid cell and check its block is base-aligned to the scaled chunk.
  let cell = null;
  for (let i = 0; i < 64 && !cell; i++) if (world.solid(at[0] + i, at[1], at[2])) cell = [at[0] + i, at[1], at[2]];
  assert.ok(cell);
  const f = blockFrame(world.seed, cell, options), origin = world.grainAt(cell).origin;
  assert.equal(f.base, 2);
  assert.ok(f.k % 2 === 0);
  assert.ok(f.baseAnchor.every((v, i) => (v - origin[i]) % 2 === 0));
  const cut = world.cut(expandCut(world.solid, world.seed, [cell], options));
  assert.ok(cut.length >= 8 && cut.length % 8 === 0, String(cut.length));
  // One cell lost alone (lava, debris) leaves the rest of its base block to go together.
  const next = cut.map(c => [c[0] + 12, c[1], c[2]]).find(c => world.solid(...c) && bigBlock(world.solid, world.seed, c, options)?.k === 2);
  if (next) {
    const block = bigBlock(world.solid, world.seed, next, options);
    world.cut([block.cells[1]]);
    assert.equal(bigBlock(world.solid, world.seed, next, options).cells.length, 7);
  }
});

test('a base block shows one mineral', () => {
  const world = grown(4);
  const at = [9 * 32, 9 * 32, 9 * 32];
  world.stream(at.map(v => v + 0.5));
  const base = world.baseBlock(...at);
  assert.equal(base.grain, 4);
  const kinds = new Set();
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++)
    kinds.add(JSON.stringify(world.mineralAt(base.anchor[0] + x, base.anchor[1] + y, base.anchor[2] + z)));
  assert.equal(kinds.size, 1);
});

test('terrain is the same shape, g times larger', () => {
  const cave = {kind: 'cave', seed: 5, x: 0, y: 0, z: 0};
  const big = {kind: 'cave', seed: 5, x: 8, y: 8, z: 8, grain: 2, macro: [8, 8, 8]};
  const o = 8 * 32 - 15;
  for (const [a, b, c] of [[0, 0, 0], [15, 15, 15], [3, 15, 15], [30, 2, 9]]) {
    const small = naturalSolid(cave, a - 15, b - 15, c - 15);
    for (const d of [0, 1]) assert.equal(naturalSolid(big, o + 2 * a + d, o + 2 * b, o + 2 * c + d), small);
  }
  const lava = {...big, kind: 'lava'};
  assert.equal(lavaCore(lava, o, o + 20, o + 20), false, 'shell, one base block thick');
  assert.equal(lavaCore(lava, o + 1, o + 20, o + 20), false);
  assert.equal(lavaCore(lava, o + 2, o + 20, o + 20), true);
  assert.equal(lavaCore(lava, o + 40, o + 40, o + 40), true, 'the core runs across its 16 m chunks');
});

test('a portal in a scaled chunk pulls through the whole of it', () => {
  const portal = {chunk: [4, 4, 4], span: 2};
  assert.ok(portalHolds(portal, [5, 5, 4]));
  assert.ok(!portalHolds(portal, [6, 4, 4]));
  assert.ok(portalHolds({chunk: [1, 1, 1]}, [1, 1, 1]));
  assert.ok(!portalHolds({chunk: [1, 1, 1]}, [2, 1, 1]));
});

test('a scaled chunk is saved and read back, and passes the save check', async () => {
  globalThis.localStorage ??= {getItem: () => null, setItem() {}, removeItem() {}};
  const { validSession } = await import('../next/save.js');
  const world = grown(2);
  world.stream([5 * 32 + 0.5, 5 * 32 + 0.5, 5 * 32 + 0.5]);
  const cell = [5 * 32, 5 * 32, 5 * 32];
  world.cut(expandCut(world.solid, world.seed, [cell], (corner, c) => world.grainAt(c) ?? [1]));
  const snap = world.snapshot();
  assert.ok(snap.chunks.some(c => c.grain === 2));
  const session = {pos: [0, 0, 0], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: JSON.parse(JSON.stringify(snap))};
  assert.ok(validSession(session));
  const bad = JSON.parse(JSON.stringify(session));
  bad.world.chunks.find(c => c.grain === 2).macro[0] += 1;
  assert.ok(!validSession(bad));
  const again = createWorld(false, undefined, undefined, undefined, snap, undefined, 7);
  assert.deepEqual(again.grainAt(cell), world.grainAt(cell));
  assert.equal(again.solid(...cell), world.solid(...cell));
});

test('each doubling of the body doubles new chunks and blocks; under 1.5, blocks stay one cell', async () => {
  const { bodyRadius, baseRadius } = await import('../next/upgrades.js');
  // Body level 5 is +100%: the body has doubled.
  const scale = bodyRadius({upgrades: {body: 5}}) / baseRadius;
  assert.equal(grainFor(scale), 2);
  const world = grown(scale);
  world.solid(5 * 32, 5 * 32, 5 * 32);
  assert.equal(world.grainAt([5 * 32, 5 * 32, 5 * 32]).grain, 2);
  // Under 1.5: an ordinary chunk with the first block sizes.
  const under = grown(1.4);
  under.solid(5 * 32, 5 * 32, 5 * 32);
  assert.equal(under.grainAt([5 * 32, 5 * 32, 5 * 32]), null);
  assert.equal(under.scaleAt([5 * 32, 5 * 32, 5 * 32]), 1);
  for (const [s, g] of [[3, 2], [4, 4], [6, 4], [8, 8]]) {
    const w = grown(s);
    w.solid(-9 * 32, 0, 0);
    assert.equal(w.grainAt([-9 * 32, 0, 0]).grain, g);
  }
});

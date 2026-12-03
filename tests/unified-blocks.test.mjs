import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sizeOptions, blockSize, groupOf, bigBlock, expandCut, regionSide } from '../next/blocks.js';

test('three sizes, larger with the machine', () => {
  assert.deepEqual(sizeOptions(1), [1, 2, 3]);
  assert.deepEqual(sizeOptions(2), [2, 3, 4]);
});

test('a region keeps one size, fixed by the seed, and all three sizes turn up', () => {
  const seen = new Set();
  for (let r = 0; r < 200; r++) {
    const a = blockSize(7, [r * regionSide, 0, 0], [1, 2, 3]);
    assert.equal(blockSize(7, [r * regionSide + 5, 3, 11], [1, 2, 3]), a);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
});

test('a wholly solid aligned group is one large block; a broken one is not', () => {
  assert.deepEqual(groupOf([3, 5, -1], 2)[0], [2, 4, -2]);
  assert.equal(groupOf([0, 0, 0], 3).length, 27);
  const seed = [...Array(500).keys()].find(s => blockSize(s, [0, 0, 0], [1, 2, 3]) === 3);
  const all = () => true;
  assert.equal(bigBlock(all, seed, [1, 1, 1], [1, 2, 3]).cells.length, 27);
  assert.equal(bigBlock((x, y, z) => !(x === 2 && y === 2 && z === 2), seed, [1, 1, 1], [1, 2, 3]), null);
  // A cut of one cell takes the whole block, once, within the cap.
  assert.equal(expandCut(all, seed, [[1, 1, 1], [0, 0, 0]], [1, 2, 3]).length, 27);
  assert.equal(expandCut(all, seed, [[1, 1, 1]], [1, 2, 3], 8).length, 0);
});

test('sizes climb a ladder that tiles a region, up to 6 cells a side', async () => {
  const { sizeLadder, maxCut } = await import('../next/blocks.js');
  assert.deepEqual([1, 1.6, 2.5, 5].map(sizeOptions), [[1, 2, 3], [2, 3, 4], [3, 4, 6], [3, 4, 6]]);
  for (const k of sizeLadder) assert.equal(regionSide % k, 0, String(k));
  assert.ok(maxCut >= 6 ** 3);
});

test('a region takes the sizes its corner reports, the same for every cell in it', () => {
  const calls = [];
  const options = corner => { calls.push(corner.join()); return corner[0] >= regionSide ? [3, 4, 6] : [1, 2, 3]; };
  const seed = [...Array(500).keys()].find(s => blockSize(s, [regionSide, 0, 0], options) === 6);
  assert.equal(blockSize(seed, [regionSide + 11, 5, 7], options), 6);
  assert.ok(calls.every(c => c === regionSide + ',0,0'));
  assert.ok([1, 2, 3].includes(blockSize(seed, [0, 0, 0], options)));
});

test('a chunk keeps the block scale of the body that first exposed it', async () => {
  const { createWorld } = await import('../next/world.js');
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 3);
  assert.equal(world.scaleAt([0, 0, 0]), 1);
  world.setBody(0.92 * 2.5);
  world.mineralAt(40, 0, 0);
  assert.equal(world.scaleAt([0, 0, 0]), 1, 'an existing chunk keeps its scale');
  world.stream([40.5, 0.5, 0.5]);
  assert.equal(world.solid(40, 0, 0), true);
  assert.equal(world.scaleAt([40, 0, 0]), 2.5, 'a new chunk takes the scale now');
  const again = createWorld(true, () => 0, undefined, undefined, world.snapshot(), undefined, 3);
  assert.equal(again.scaleAt([40, 0, 0]), 2.5, 'saved with the world');
});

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

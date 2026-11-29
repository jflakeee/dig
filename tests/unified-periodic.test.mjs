import test from 'node:test';
import assert from 'node:assert/strict';
import { periodicCell } from '../next/periodic.js';
import { elementSymbols, atomicNumber } from '../next/elements.js';

test('known elements land where a printed table puts them', () => {
  const at = s => periodicCell(atomicNumber(s));
  assert.deepEqual(at('H'), [1, 1]);
  assert.deepEqual(at('He'), [1, 18]);
  assert.deepEqual(at('B'), [2, 13]);
  assert.deepEqual(at('Ar'), [3, 18]);
  assert.deepEqual(at('Fe'), [4, 8]);
  assert.deepEqual(at('Xe'), [5, 18]);
  assert.deepEqual(at('Ba'), [6, 2]);
  assert.deepEqual(at('La'), [9, 3]);
  assert.deepEqual(at('Lu'), [9, 17]);
  assert.deepEqual(at('Hf'), [6, 4]);
  assert.deepEqual(at('Au'), [6, 11]);
  assert.deepEqual(at('Ac'), [10, 3]);
  assert.deepEqual(at('Og'), [7, 18]);
});

test('all 118 elements get a cell of their own', () => {
  const cells = elementSymbols.map((_, i) => periodicCell(i + 1));
  assert.equal(cells.length, 118);
  assert.ok(cells.every(Boolean));
  assert.equal(new Set(cells.map(c => c.join())).size, 118);
});

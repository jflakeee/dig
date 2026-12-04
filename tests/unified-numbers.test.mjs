import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatNumber } from '../next/numbers.js';

test('Korean units: full number under 만, then at most four digits before the unit', () => {
  const f = n => formatNumber(n, 'units');
  assert.deepEqual([0, 7, 1234, 9999].map(f), ['0', '7', '1,234', '9,999']);
  assert.deepEqual([12345, 123456, 1234567, 12345678, 123456789].map(f), ['1.2만', '12만', '123만', '1,234만', '1.2억']);
  assert.deepEqual([1e12, 5.67e16, 2e20, 3e25].map(f), ['1조', '5.6경', '2해', '300,000해']);
  assert.equal(f(-25000), '-2.5만');
  assert.equal(f(12.345), '12.35');
});

test('the full notation shows every digit', () => {
  assert.equal(formatNumber(123456789, 'full'), '123,456,789');
  assert.equal(formatNumber(Infinity, 'full'), 'Infinity');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bank, bankCap, bankMin, clock } from '../next/offline.js';

test('half the time away is banked, from a minute on, up to two hours', () => {
  assert.equal(bank(0, 30), 0, 'under a minute banks nothing');
  assert.equal(bank(0, 600), 300);
  assert.equal(bank(100, 600), 400, 'adds to what is stored');
  assert.equal(bank(0, 10 * 3600), bankCap);
  assert.equal(bank(bankCap, 3600), bankCap);
  assert.equal(bank(50, -9999), 50, 'a clock set back banks nothing');
  assert.equal(bank('junk', NaN), 0);
  assert.equal(bankMin, 60);
});

test('banked time reads as a clock', () => {
  assert.deepEqual([0, 59.2, 61, 3600, 7199].map(clock), ['0:00', '1:00', '1:01', '1:00:00', '1:59:59']);
});

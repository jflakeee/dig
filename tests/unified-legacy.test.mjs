import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legacyFound, legacyCode, editionHref } from '../next/legacy.js';

test('earlier editions found in the browser point to their preserved edition', () => {
  const data = new Map([['dig-mines-v2', '{}'], ['dig-p0-v1', 'x']]);
  const found = legacyFound({getItem: k => data.get(k) ?? null});
  assert.deepEqual(found.map(f => f.url), ['versions/2026-11-25/']);
  data.set('dig-4d-train-v1', '{}');
  assert.equal(legacyFound({getItem: k => data.get(k) ?? null}).length, 2);
  assert.deepEqual(legacyFound({getItem: () => { throw Error('blocked'); }}), []);
  assert.equal(legacyCode(' DIG4R1abc').url, 'versions/2026-11-25/dig-4d.html');
  assert.equal(legacyCode('DIG1.z.abc'), null);
});

test('preserved editions are found from the root page and from one folder down', () => {
  assert.equal(editionHref('versions/2026-11-25/', '/dig/'), './versions/2026-11-25/');
  assert.equal(editionHref('versions/2026-11-25/', '/dig/index.html'), './versions/2026-11-25/');
  assert.equal(editionHref('versions/2026-11-25/', '/dig/2d/'), '../versions/2026-11-25/');
});

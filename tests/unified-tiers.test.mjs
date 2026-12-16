import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sizeOf, baseOf, sized, sizedName, pieceWord } from '../next/tiers.js';
import { findById, findPiece, findLabel } from '../next/finds.js';
import { specimenById, specimenPiece, specimenLabel } from '../next/specimens.js';
import { valueOf, auctionEstimate } from '../next/trade.js';
import { partsOf, partsEach } from '../next/parts.js';

test('a sized kind: kind@n, size 0 without @, a limit, and back to its base', () => {
  assert.equal(sized('spoon', 0), 'spoon');
  assert.equal(sized('spoon', 2), 'spoon@2');
  assert.equal(sizeOf('spoon@2'), 2);
  assert.equal(sizeOf('spoon'), 0);
  assert.equal(sizeOf('spoon@0'), 0);
  assert.equal(sizeOf('spoon@99'), 0);
  assert.equal(baseOf('spoon@2'), 'spoon');
  assert.equal(findById('spoon@99'), undefined);
  assert.equal(findById('nothing@2'), undefined);
});

test('a larger find: a matching object, 8 times the grams, value and parts per size', () => {
  const spoon = findById('spoon'), big = findById('spoon@1'), bigger = findById('spoon@2');
  assert.equal(big.name, '스테인리스 싱크대');
  assert.equal(bigger.name, '스테인리스 저장 탱크');
  assert.equal(big.category, 'household');
  assert.equal(big.weight, 0);
  assert.equal(big.grams, spoon.grams * 8);
  assert.equal(findPiece('spoon@2', 'chromium').grams, spoon.grams * 64);
  assert.deepEqual(findPiece('spoon@2', 'chromium').fractions, findPiece('spoon', 'chromium').fractions);
  assert.equal(valueOf({kind: 'spoon@2', variant: 'chromium'}).base, valueOf({kind: 'spoon', variant: 'chromium'}).base * 64);
  assert.deepEqual(partsOf('desk_clock@1', 'standard'), partsOf('desk_clock', 'standard'));
  assert.equal(partsEach('desk_clock@1'), 8);
  assert.equal(partsEach('desk_clock'), 1);
  assert.equal(findLabel({kind: 'lunch_box@1', variant: 'standard'}), '알루미늄 냉장고');
  // Past the named sizes, the largest with how much longer it is.
  assert.equal(findById('lunch_box@5').name, '알루미늄 격납고 ×2');
  // Aliens grow from pieces into whole bodies and colonies.
  assert.equal(findById('alien_heart@1').name, '박동기 둘인 외계 개체');
  assert.equal(findById('alien_heart@3').category, 'alien');
});

test('unknown materials, Earth objects and specimens take a size word', () => {
  assert.equal(findById('echo_crystal@1').name, '대형 역음향 결정');
  assert.equal(findById('echo_crystal@2').name, '거대 역음향 결정');
  assert.equal(auctionEstimate({kind: 'echo_crystal@1', variant: 'standard'}), auctionEstimate({kind: 'echo_crystal', variant: 'standard'}) * 8);
  assert.equal(specimenById('galena@1').name, '대형 방연석');
  assert.equal(specimenLabel('galena@1', 'galena'), '대형 방연석');
  assert.equal(specimenPiece('galena@1', 'galena').grams, specimenPiece('galena', 'galena').grams * 8);
  assert.equal(valueOf({kind: 'galena@1', variant: 'galena'}).base, valueOf({kind: 'galena', variant: 'galena'}).base * 8);
  assert.equal(sizedName('x', '물체', 6), '극대형 ×4 물체');
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(pieceWord), ['조각', '덩어리', '바위', '암괴', '암반', '암반 ×2']);
});

test('equipment and accident causes never grow', () => {
  assert.equal(findById('mining_laser@1'), undefined);
  assert.equal(findById('proto_coil@1'), undefined);
});

test('drops past the first stage come only at the machine size; a save keeps and trades them', async t => {
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {locks: {request: async (k, f) => f()}}});
  const { commit, readSave, saveKey, dropKind, keepKey } = await import('../next/save.js');
  assert.equal(dropKind('spoon', 0), 'spoon');
  assert.equal(dropKind('spoon', 2), 'spoon@2');
  assert.equal(dropKind('galena', 1), 'galena@1');
  assert.equal(dropKind('capsule', 3), 'capsule');
  assert.equal(dropKind('mining_laser', 3), 'mining_laser');
  assert.equal(dropKind('proto_coil', 3), 'proto_coil');
  assert.ok(keepKey('f:spoon@2'));
  assert.ok(!keepKey('m:rock@2'));
  assert.ok(!keepKey('f:spoon@0'));
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], transited: true,
    finds: [{id: 'a', kind: 'desk_clock@1', variant: 'standard', stoppedAt: 30}], findLog: ['desk_clock@1'], clockLog: [30]}));
  const before = readSave();
  assert.equal(before.finds[0].kind, 'desk_clock@1');
  const s = await commit(before.revision, {type: 'salvage', find: 'desk_clock@1', variant: 'standard'});
  assert.equal(s.finds.length, 0);
  assert.equal(s.parts.brass_gear, 8);
  assert.equal(s.parts.steel_spring, 8);
});

test('every find and specimen kind grows, digits in its id included', async () => {
  const { finds } = await import('../next/finds.js');
  const { specimens } = await import('../next/specimens.js');
  for (const f of finds.filter(f => !['equipment', 'cause'].includes(f.category))) assert.ok(findById(f.id + '@1'), f.id);
  for (const s of specimens) assert.ok(specimenById(s.id + '@1'), s.id);
  assert.equal(findById('krs5_window@1').category, 'artifact');
});

test('a save that filed a sized krs5_window as a specimen reads again, the piece among the finds', async t => {
  const data = new Map();
  const original = ['navigator', 'localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis, k));
  t.after(() => ['navigator', 'localStorage'].forEach((k, i) => {
    if (original[i]) Object.defineProperty(globalThis, k, original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}});
  const { readSave, saveKey, keepKey } = await import('../next/save.js');
  assert.ok(keepKey('f:krs5_window'));
  assert.ok(keepKey('f:krs5_window@1'));
  const piece = {id: '0,0,0:0:8299@1854~1', kind: 'krs5_window@1', variant: 'standard'};
  data.set(saveKey, JSON.stringify({...readSave(), specimens: [{id: 'x', kind: 'ice@1', variant: 'ice'}, piece],
    specimenLog: ['ice@1', 'krs5_window@1'], findLog: []}));
  const s = readSave();
  assert.deepEqual(s.specimens.map(p => p.kind), ['ice@1']);
  assert.deepEqual(s.finds.map(p => p.kind), ['krs5_window@1']);
  assert.deepEqual(s.specimenLog, ['ice@1']);
  assert.deepEqual(s.findLog, ['krs5_window@1']);
});

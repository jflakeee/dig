import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { terrainKind } from '../next/chunk-terrain.js';
import { yieldAt, pureVein } from '../next/pure.js';
import { blockYield } from '../next/minerals.js';
import { rollFind, findById, findLabel } from '../next/finds.js';
import { valueOf } from '../next/trade.js';
import { arrivalReading } from '../next/arrival.js';
import { roll } from '../next/roll.js';
import { createWorld } from '../next/world.js';

function mockStorage(t) {
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  return data;
}
const start = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null, ...extra});

test('the sorted future takes warehouses out of open space; now is unchanged', () => {
  assert.deepEqual([0.5, 0.78, 0.85, 0.92, 0.98].map(r => terrainKind(r)), ['rock', 'lava', 'cave', 'empty', 'warehouse']);
  assert.deepEqual([0.5, 0.78, 0.85, 0.92, 0.98].map(r => terrainKind(r, 'after')), ['rock', 'lava', 'cave', 'warehouse', 'warehouse']);
  assert.equal(terrainKind(0.905, 'after'), 'empty');
  assert.equal(terrainKind(0.92, 'before'), 'empty');
});

test('before the accident the heap is still crust; other layers and now are unchanged', () => {
  for (let i = 0; i < 40; i++) {
    const chunk = [1 + i, 0, 0];
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'dump', 'before'), pureVein(7, chunk, 0, 0, 'dump', 'before') ? yieldAt(7, chunk, 0, i * 97, 0, 'crust') : blockYield(7, chunk, 0, i * 97, undefined, 'crust'));
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'dump', 'now'), yieldAt(7, chunk, 0, i * 97, 0, 'dump'));
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'mantle', 'before'), yieldAt(7, chunk, 0, i * 97, 0, 'mantle'));
  }
});

test('the sorted future holds about three times the pure chunks', () => {
  const count = era => Array.from({length: 3000}, (_, i) => pureVein(11, [i + 1, 2, 0], 0, 0, 'dump', era)).filter(Boolean).length;
  const now = count('now'), after = count('after');
  assert.ok(now > 10 && after > now * 2.4 && after < now * 3.6, now + ' / ' + after);
});

test('before the accident goods are rarer but whole, and sell for twice as much', () => {
  const everyday = p => ['household', 'artifact'].includes(findById(p.kind).category);
  const draw = boost => Array.from({length: 4000}, (_, i) => rollFind(k => roll(3, i + ':' + k), 'f:', boost));
  const now = draw(1).filter(everyday).length, before = draw({goods: 0.3, intact: true});
  const share = before.filter(everyday).length / now;
  assert.ok(share > 0.24 && share < 0.36, String(share));
  assert.ok(before.filter(everyday).every(p => p.intact) && !before.some(p => !everyday(p) && p.intact));
  assert.ok(draw(1).every(p => !p.intact), 'now draws are unchanged');
  const cup = {kind: 'teacup', variant: findById('teacup').variants[0].variant};
  assert.equal(valueOf({...cup, intact: true}).base, valueOf(cup).base * 2);
  assert.match(findLabel({...cup, intact: true}), /원형$/);
});

test('the clock settles on one time once an era is chosen', () => {
  assert.match(arrivalReading(5, 2, 'before').line, /^도착 · 사고 [\d,]+일 전$/);
  assert.match(arrivalReading(5, 2, 'accident').line, /오작동 \d+분 후/);
  assert.match(arrivalReading(5, 2, 'after').line, /사고 후 [\d,]+년 · 분류 완료/);
  assert.equal(arrivalReading(5, 2).line, arrivalReading(5, 2, 'now').line);
  assert.match(arrivalReading(5, 2).line, /시간대 판정 불가/);
});

test('the dial needs tuning IV; a transit takes the era on Earth, a planet and a reboot are now', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({})));
  await assert.rejects(commit(readSave().revision, {type: 'set-portal-era', era: 'before'}), /시대/);
  data.set(saveKey, JSON.stringify(start({topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_era'], job: null}})));
  await assert.rejects(commit(readSave().revision, {type: 'set-portal-era', era: 'someday'}), /시대/);
  let s = await commit(readSave().revision, {type: 'set-portal-era', era: 'before'});
  assert.deepEqual([s.portalEra, s.era], ['before', 'now']);
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3, beyond: 'rock'});
  assert.equal(s.era, 'before');
  s = await commit(s.revision, {type: 'reboot'});
  assert.equal(s.era, 'now');
  data.set(saveKey, JSON.stringify({...s, portalTarget: 'iron_world', topics: {...s.topics, done: [...s.topics.done, 'portal_tuning_far']}}));
  s = await commit(readSave().revision, {type: 'transit', radius: 2, opening: 2, strength: 3, beyond: 'rock'});
  assert.deepEqual([s.layer, s.era, s.portalEra], ['iron_world', 'now', 'before']);
});

test('v44 saves are now', () => {
  assert.deepEqual(migrations[44]({}), {era: 'now', portalEra: 'now'});
});

test('a world before the accident snapshots its era and uses the crust table', () => {
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined, undefined, 9, 'dump', 'rock', 'before');
  assert.equal(w.snapshot().era, 'before');
});

// Stage 2: the accident day's item rain (docs/dig-time-travel.md §3).
import { rainPiece, rainHeavy, rainMax } from '../next/beyond.js';

test('the rain is everyday goods and Earth objects, fixed by the seed', () => {
  const pieces = Array.from({length: 200}, (_, n) => rainPiece(17, n));
  assert.deepEqual(rainPiece(17, 3), pieces[3]);
  assert.ok(pieces.every(p => ['household', 'artifact'].includes(findById(p.kind).category) && p.kind !== 'desk_clock' && !findById(p.kind).sensitive));
  assert.ok(pieces.some(rainHeavy) && pieces.some(p => !rainHeavy(p)));
  assert.ok(pieces.filter(rainHeavy).every(p => findById(p.kind).grams >= 500));
});

const rainy = era => createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 31, 'dump', 'rock', era);
const pieces = w => w.ejected().filter(e => e.item.id.startsWith('rain:'));

test('the exit rains a piece every 2 s from 5 s on, at most 40, only on the accident day', () => {
  const w = rainy('accident');
  w.stream([0.5, 0.5, 0.5]);
  w.advance(4.9);
  assert.equal(pieces(w).length, 0);
  w.advance(0.4);
  assert.equal(pieces(w).length, 1);
  assert.equal(w.rainLeft(), rainMax - 1);
  w.advance(10);
  assert.equal(pieces(w).length, 6);
  w.advance(200);
  assert.equal(w.rainLeft(), 0);
  assert.equal(w.snapshot().chunks.find(c => !c.x && !c.y && !c.z).rained, rainMax);
  const now = rainy('now');
  now.advance(30);
  assert.equal(pieces(now).length, 0);
  assert.equal(now.rainLeft(), 0);
});

test('a piece of the rain taken before the first save is collected once', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({era: 'accident', transited: true})));
  const w = rainy('accident');
  w.advance(6);
  const rain = pieces(w)[0].item;
  rain.cooldown = 0;
  assert.equal(w.takeEjected(rain.point, [0, 0, 0], 1), rain);
  const session = {hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()};
  let s = await commit(readSave().revision, {type: 'collect-ejected', id: rain.id}, session);
  assert.ok(s.finds.some(p => p.id === rain.id && p.kind === rain.piece.kind));
  await assert.rejects(commit(s.revision, {type: 'collect-ejected', id: rain.id}, session), /조각이 없습니다/);
  // Not on another day, nor past the 40.
  data.set(saveKey, JSON.stringify(start({era: 'now', transited: true, finds: []})));
  await assert.rejects(commit(readSave().revision, {type: 'collect-ejected', id: rain.id}, session), /조각이 없습니다/);
  data.set(saveKey, JSON.stringify(start({era: 'accident', transited: true, finds: []})));
  await assert.rejects(commit(readSave().revision, {type: 'collect-ejected', id: 'rain:40'}, session), /조각이 없습니다/);
});

test('a heavy piece strikes the hull once; light ones do not', () => {
  const seed = Array.from({length: 200}, (_, i) => i).find(s => rainHeavy(rainPiece(s, 0)));
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed, 'dump', 'rock', 'accident');
  w.advance(5.1);
  const [{item}] = pieces(w);
  assert.ok(item.heavy);
  // The machine sits just ahead of the mouth, where the piece flies.
  const pos = item.point.map((v, i) => v + item.speed[i] * 0.15);
  let damage = 0;
  for (let i = 0; i < 20; i++) damage += w.hullContacts(0.05, pos, [0, 0, 0], false).damage;
  assert.ok(damage > 0, 'struck');
  assert.equal(item.heavy, undefined, 'only once');
});

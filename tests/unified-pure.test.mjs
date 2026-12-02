import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pureVein, pureVeinChance, pureWeights, usualShares, yieldAt } from '../next/pure.js';
import { roll } from '../next/roll.js';
import { terrainKind } from '../next/chunk-terrain.js';
import { volumeFactor, volumeFree } from '../next/trade.js';
import { createDirector, preferredLine, eventCategory } from '../next/story.js';
import { commit, readSave, saveKey, saveVersion, sellPrice, sellAllQuote, soldThisCycle } from '../next/save.js';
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
const chunkAt = n => [n % 7 + 1, Math.floor(n / 7) % 7 - 3, Math.floor(n / 49) - 10];

test('pure veins come from rock chunks only, never the start, fixed by the seed', () => {
  let rock = 0, pure = 0;
  for (let n = 0; n < 10000; n++) {
    const c = chunkAt(n), v = pureVein(42, c, 0, 0);
    const isRock = terrainKind(roll(42, c.join(',') + ':0:kind')) === 'rock';
    if (isRock) rock++;
    if (v) { pure++; assert.ok(isRock); assert.deepEqual(v, pureVein(42, c, 0, 0)); }
  }
  assert.ok(Math.abs(pure / rock - 0.02) < 0.005, String(pure / rock));
  assert.equal(pureVein(42, [0, 0, 0], 0, 99), null);
  assert.equal(pureVein(undefined, [1, 0, 0], 0, 0), null);
});

test('the chance grows with portal trips up to 6%', () => {
  assert.deepEqual([0, 1, 4, 8, 20].map(pureVeinChance), [0.02, 0.025, 0.04, 0.06, 0.06]);
  let rock = 0, pure = 0;
  for (let n = 0; n < 10000; n++) {
    const c = chunkAt(n);
    if (terrainKind(roll(7, c.join(',') + ':0:kind')) === 'rock') { rock++; if (pureVein(7, c, 0, 8)) pure++; }
  }
  assert.ok(Math.abs(pure / rock - 0.06) < 0.005, String(pure / rock));
});

test('minerals are weighted by the root of their usual share', () => {
  assert.equal(Object.keys(usualShares).length, 16);
  assert.ok(Math.abs(pureWeights.reduce((n, [, w]) => n + w, 0) - 1) < 1e-9);
  const w = Object.fromEntries(pureWeights);
  assert.ok(Math.abs(w.diamond - 0.014) < 0.001 && Math.abs(w.rock - 0.248) < 0.001);
});

test('every block of a pure vein yields its one mineral and sub-species, no companion', () => {
  let c = null;
  for (let n = 0; !c; n++) if (pureVein(3, chunkAt(n), 0, 0)) c = chunkAt(n);
  const v = pureVein(3, c, 0, 0);
  for (const index of [0, 77, 31000]) assert.deepEqual(yieldAt(3, c, 0, index, 0),
    {base: v.mineral, baseVariant: v.variant, companion: null, companionVariant: null, pure: true});
  assert.ok(!yieldAt(3, [0, 0, 0], 0, 5, 0).pure);
});

test('drilling a pure vein pays its mineral and finds nothing else', async t => {
  const data = mockStorage(t);
  let seed = 0;
  while (!pureVein(seed, [1, 0, 0], 0, 0)) seed++;
  const v = pureVein(seed, [1, 0, 0], 0, 0);
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1']}));
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, seed);
  const cells = [[20, 0, 0], [21, 0, 0], [22, 0, 0], [20, 1, 0]];
  for (const c of cells) world.dig(...c);
  assert.equal(world.mineralAt(20, 0, 0).base, v.mineral);
  assert.deepEqual(world.pureAt([20.5, 0.5, 0.5]), v);
  const s = await commit(readSave().revision, {type: 'drill', cell: cells[0], cells},
    {pos: [19.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
  const got = v.mineral === 'rock' ? s.rocks : s.minerals[v.mineral];
  assert.equal(got, 4);
  assert.deepEqual([s.specimens, s.finds, s.captures, s.selfParts], [[], [], [], []]);
});

test('selling much of one mineral in a cycle lowers its price, back next cycle', async t => {
  assert.deepEqual([1, volumeFree, volumeFree + 1, volumeFree + 50, volumeFree + 100, 1000].map(volumeFactor), [1, 1, 0.996, 0.8, 0.6, 0.6]);
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], minerals: {iron: 120}, marketTime: 0,
    variants: {}}));
  let s = readSave();
  const op = {type: 'sell', source: 'm', kind: 'iron', variant: 'hematite'};
  const first = sellPrice(s, op);
  // The quote for all sums each unit at its place in the volume.
  const quote = sellAllQuote(s);
  assert.ok(quote.credits < first * 120 && quote.credits > first * 120 * 0.6);
  s = await commit(s.revision, {type: 'sell-all', credits: quote.credits});
  assert.equal(soldThisCycle(s, 'iron'), 120);
  data.set(saveKey, JSON.stringify({...s, minerals: {iron: 1}, variants: {}}));
  s = readSave();
  assert.ok(sellPrice(s, op) < first, 'cheaper after 120 sold');
  await assert.rejects(commit(s.revision, {...op, price: first}), /시세가 바뀌었습니다/);
  s = await commit(s.revision, {...op, price: sellPrice(s, op)});
  assert.equal(soldThisCycle(s, 'iron'), 121);
  // A new market cycle forgets the volume.
  assert.equal(soldThisCycle({...s, marketTime: s.marketTime + 10000}, 'iron'), 0);
});

test('a version-30 save starts with nothing sold; a malformed count is rejected', t => {
  const data = mockStorage(t);
  const {sold, ...old} = readSave();
  data.set(saveKey, JSON.stringify({...old, version: 30}));
  assert.deepEqual([readSave().version, readSave().sold], [saveVersion, {cycle: -1, counts: {}}]);
  data.set(saveKey, JSON.stringify({...readSave(), sold: {cycle: 0, counts: {unobtainium: 3}}}));
  assert.throws(() => readSave(), /읽을 수 없습니다/);
});

test('entering a pure vein shows its own clue first', () => {
  const store = new Map();
  const d = createDirector({get: k => store.get(k) ?? null, set: (k, v) => store.set(k, v)});
  assert.equal(eventCategory.pure_chunk, 'time_shift');
  assert.ok(d.emit('pure_chunk', 'a'));
  assert.equal(d.next(1000, true), preferredLine.pure_chunk);
  assert.ok(d.emit('pure_chunk', 'b'));
  assert.notEqual(d.next(5000, true), preferredLine.pure_chunk);
});

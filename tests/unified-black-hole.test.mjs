import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations, saveVersion } from '../next/save.js';
import { topicShown } from '../next/research.js';
import { layerOpen, timeless } from '../next/layers.js';
import { voidAxis, voidDepth, singularity, horizon, tide, capsuleChance } from '../next/void.js';
import { pureVein } from '../next/pure.js';
import { cargoLoss } from '../next/hazards.js';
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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null, ...extra}));
const tuned = ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_far'];
const recast = count => ({count, echo: 0, mined: 0, tree: []});

test('tuning V shows only after a recast, and the black hole opens with it', () => {
  assert.equal(topicShown({recast: recast(0)}, 'portal_tuning_void'), false);
  assert.equal(topicShown({recast: recast(1)}, 'portal_tuning_void'), true);
  assert.equal(topicShown({recast: recast(0)}, 'portal_tuning_far'), true);
  const done = [...tuned, 'portal_tuning_void'];
  assert.equal(layerOpen({topics: {done: tuned}, recast: recast(1)}, 'black_hole'), false);
  assert.equal(layerOpen({topics: {done}, recast: recast(0)}, 'black_hole'), false);
  assert.equal(layerOpen({topics: {done}, recast: recast(1)}, 'black_hole'), true);
  assert.ok(timeless('black_hole') && timeless('iron_world') && !timeless('dump') && !timeless('core'));
});

test('the inward axis is fixed by the seed; depth counts chunks inward from arrival', () => {
  assert.deepEqual(voidAxis(5), voidAxis(5));
  const faces = new Set(Array.from({length: 200}, (_, i) => JSON.stringify(voidAxis(i))));
  assert.equal(faces.size, 6);
  const {axis, sign} = voidAxis(5);
  const at = n => { const c = [0, 0, 0]; c[axis] = sign * n; return c; };
  assert.deepEqual([0, 1, 3, 6, 9].map(n => voidDepth(5, at(n))), [0, 1, 3, 6, 6]);
  assert.equal(voidDepth(5, at(-2)), 0);
  const aside = [0, 0, 0]; aside[(axis + 1) % 3] = 4;
  assert.equal(voidDepth(5, aside), 0);
  assert.ok(horizon < singularity);
});

test('the world keeps the deepest chunk reached and saves it', () => {
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'black_hole', 'rock');
  const {axis, sign} = voidAxis(5);
  const at = n => { const p = [0.5, 0.5, 0.5]; p[axis] = sign * n * 32 + 0.5; return p; };
  assert.deepEqual(w.depth, {now: 0, deepest: 0});
  w.stream(at(2));
  w.stream(at(1));
  assert.deepEqual(w.depth, {now: 1, deepest: 2});
  const saved = JSON.parse(JSON.stringify(w.snapshot()));
  assert.equal(saved.deepest, 2);
  assert.deepEqual(createWorld(false, undefined, 1.64, 2.8, saved).depth, {now: 1, deepest: 2});
  const dump = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 5, 'dump', 'rock');
  assert.equal(dump.depth, null);
  assert.equal('deepest' in dump.snapshot(), false);
});

test('transit to the black hole is always now; v48 adds values only', async t => {
  const data = mockStorage(t);
  const topics = {done: [...tuned, 'portal_tuning_era', 'portal_tuning_void'], job: null};
  start(data, {topics, recast: recast(0)});
  await assert.rejects(commit(0, {type: 'set-portal-target', layer: 'black_hole'}), /조율할 수 없는/);
  start(data, {topics, recast: recast(1), portalEra: 'after'});
  let s = await commit(0, {type: 'set-portal-target', layer: 'black_hole'});
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3});
  assert.deepEqual([s.layer, s.era], ['black_hole', 'now']);
  assert.ok(saveVersion >= 48);
  assert.equal(migrations[47]({version: 47, a: 1}).a, 1);
});

const along = (seed, n, k) => { const {axis, sign} = voidAxis(seed); const c = [k, k + 1, k + 2]; c[axis] = sign * n; return c; };

test('pure chunks grow toward the singularity, which is all pure', () => {
  const count = n => Array.from({length: 3000}, (_, k) => pureVein(13, along(13, n, k + 1), 0, 0, 'black_hole')).filter(Boolean).length;
  const out = count(0), mid = count(2);
  assert.ok(out > 10 && mid > out * 2.4 && mid < out * 3.6, out + ' / ' + mid);
  assert.equal(count(singularity), 3000);
  assert.equal(Array.from({length: 3000}, (_, k) => pureVein(13, along(13, 2, k + 1), 0, 0, 'dump')).filter(Boolean).length < mid / 2, true);
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 13, 'black_hole', 'rock');
  const p = [0.5, 0.5, 0.5]; const {axis, sign} = voidAxis(13); p[axis] = sign * singularity * 32 + 0.5;
  w.stream(p);
  assert.equal(w.mineralAt(...p.map(Math.floor))?.pure, true);
});

test('tidal loss grows with the square of the body and with depth; it takes the front racks', () => {
  assert.equal(tide(1, 0), 0.05);
  assert.equal(tide(1, 6), 0.2);
  assert.ok(Math.abs(tide(2, 6) - 0.4) < 1e-9);
  assert.ok(Math.abs(tide(4, 6) - 0.8) < 1e-9);
  assert.deepEqual(cargoLoss('tide', [0, 0, 0], [0, 0, 0], 0, 0), [1, 1, 0]);
  assert.equal(capsuleChance(0), 0);
  assert.ok(capsuleChance(6) > capsuleChance(3));
});

test('outside time runs ten times faster from inside the black hole', async t => {
  const data = mockStorage(t);
  for (const [layer, gain] of [['black_hole', 50], ['dump', 5]]) {
    start(data, {layer, transited: true, marketTime: 0, marketClock: null});
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 21, layer, 'rock');
    const session = () => ({pos: [0.5, 0.5, 1.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()});
    let s = await commit(readSave().revision, 'checkpoint', session());
    const before = s.marketTime;
    w.advance(5);
    s = await commit(s.revision, 'checkpoint', session());
    assert.ok(Math.abs(s.marketTime - before - gain) < 1e-6, layer + ' ' + (s.marketTime - before));
  }
});

const inward = (seed, n) => { const p = [0.5, 0.5, 0.5]; const {axis, sign} = voidAxis(seed); p[axis] = sign * n * 32 + 0.5; return p; };
const sessionAt = w => ({pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: JSON.parse(JSON.stringify(w.snapshot()))});

test('no portal opens past the event horizon, and crossing it seals the way back', () => {
  let inside = 0, outside = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed, 'black_hole', 'rock');
    // Portals open 60-360 s after their chunk appears; count them at each step inward.
    for (let n = 1; n <= 5; n++) {
      w.stream(inward(seed, n));
      w.advance(361);
      for (const p of w.portals()) if (p.chunk) (voidDepth(seed, p.chunk) >= horizon ? inside++ : outside++);
    }
    assert.equal(w.sealed, true);
  }
  assert.equal(inside, 0);
  assert.ok(outside > 0);
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 3, 'black_hole', 'rock');
  w.stream(inward(3, horizon - 1));
  assert.equal(w.sealed, false);
});

test('past the horizon transit is refused; at the singularity turning back keeps the cargo', async t => {
  const data = mockStorage(t);
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 41, 'black_hole', 'rock');
  w.stream(inward(41, horizon));
  start(data, {layer: 'black_hole', transited: true, recast: recast(1), session: sessionAt(w)});
  await assert.rejects(commit(readSave().revision, {type: 'transit', radius: 2, opening: 2, strength: 3}), /지평선/);
  await assert.rejects(commit(readSave().revision, {type: 'bounce'}, sessionAt(w)), /특이점/);
  w.stream(inward(41, singularity));
  start(data, {layer: 'black_hole', transited: true, recast: recast(1), cargo: [1, 1, 1], drillCondition: 90, voidReached: 0, session: sessionAt(w)});
  const s = await commit(readSave().revision, {type: 'bounce'}, sessionAt(w));
  assert.deepEqual([s.layer, s.era, s.session, s.transited, s.cargo, s.drillCondition, s.voidReached], ['dump', 'now', null, false, [1, 1, 1], 63, 1]);
  start(data, {layer: 'dump', voidReached: 0});
  await assert.rejects(commit(readSave().revision, {type: 'bounce'}, sessionAt(w)), /특이점/);
  assert.equal(migrations[48]({version: 48}).voidReached, 0);
});

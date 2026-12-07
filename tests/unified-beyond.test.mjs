import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { rollBeyond, inferBeyond, looseLumps, arrivalKind } from '../next/beyond.js';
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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, ...extra}));

test('the terrain beyond sets the pull: rock and lava pull hard, a loose cluster not at all', () => {
  assert.deepEqual(rollBeyond(0, 0), {beyond: 'rock', strength: 2.4});
  assert.deepEqual(rollBeyond(0.54, 1), {beyond: 'rock', strength: 4.8});
  assert.deepEqual(rollBeyond(0.6, 0), {beyond: 'cave', strength: 1.2});
  assert.deepEqual(rollBeyond(0.77, 0), {beyond: 'lava', strength: 3});
  assert.deepEqual(rollBeyond(0.85, 0.7), {beyond: 'loose', strength: 0});
  assert.deepEqual(rollBeyond(0.97, 0, 0.2), {beyond: 'empty', strength: 0.4});
  assert.deepEqual(rollBeyond(0.99, 1, 0.8), {beyond: 'warehouse', strength: 0.8});
  // Older saves kept only a strength.
  assert.deepEqual([0.6, 1.5, 3].map(inferBeyond), ['empty', 'cave', 'rock']);
  assert.equal(arrivalKind('lava'), 'rock');
});

test('a portal onto a loose cluster has no pull, forming or open; the same seed rolls the same beyond', () => {
  // Every roll 0 except the terrain beyond, which lands on a loose cluster.
  const random = key => key.endsWith('beyond') ? 0.85 : 0;
  const w = createWorld(false, random);
  assert.equal(w.forming([0.5, 0.5, 0.5]), null);
  w.advance(61);
  const gate = w.portals().find(p => !p.exit);
  assert.deepEqual([gate.beyond, gate.strength], ['loose', 0]);
  const near = gate.point.map((v, i) => v + (i === gate.axis ? 2 : 0));
  const micro = w.microgravity(near);
  assert.deepEqual(w.gravity(near, [gate]), micro ? micro.dir.map(v => v * micro.strength) : [0, 0, 0]);
  const faces = seed => {
    const world = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed);
    for (let x = -3; x <= 3; x++) world.dig(x * 32, 0, 0);
    return world.snapshot().chunks.flatMap(c => c.faces.map(f => [f.beyond, f.strength]));
  };
  const a = faces(4242);
  assert.ok(a.length > 0);
  assert.deepEqual(faces(4242), a);
});

test('the arrival chunk is the terrain beyond; a loose cluster floats its lumps', () => {
  const loose = createWorld(false, undefined, 1.64, 0, undefined, undefined, 99, 'dump', 'loose');
  const origin = loose.snapshot().chunks.find(c => !c.x && !c.y && !c.z);
  assert.equal(origin.kind, 'loose');
  assert.ok(origin.ejected.length >= 32 && origin.ejected.length <= 64);
  assert.deepEqual(origin.ejected, looseLumps(99, [0, 0, 0], 0, 'dump'));
  assert.ok(origin.ejected.every(e => e.mineral !== 'rock' && e.point.every(v => Math.abs(v - 0.5) <= 13)));
  // Mostly one mineral, but mixed.
  const counts = {};
  for (const e of origin.ejected) counts[e.mineral] = (counts[e.mineral] ?? 0) + 1;
  assert.ok(Math.max(...Object.values(counts)) >= origin.ejected.length * 0.4);
  // Floating with no solid around, the collector takes a lump.
  const lump = origin.ejected[0];
  assert.equal(loose.takeEjected(lump.point, [0, 0, 0], 1)?.id, lump.id);
  const cave = createWorld(false, undefined, 1.64, 1.5, undefined, undefined, 99, 'dump', 'cave');
  assert.equal(cave.snapshot().chunks.find(c => !c.x && !c.y && !c.z).kind, 'cave');
  // A saved world keeps its own chunks; the tutorial room is never replaced.
  assert.equal(createWorld(false, undefined, 1.64, 0, loose.snapshot(), undefined, 99, 'dump', 'rock').snapshot()
    .chunks.find(c => !c.x && !c.y && !c.z).kind, 'loose');
  assert.notEqual(createWorld(true, () => 0, undefined, undefined, undefined, undefined, 99, 'dump', 'loose').snapshot()
    .chunks.find(c => !c.x && !c.y && !c.z).kind, 'loose');
});

test('a transit carries the terrain beyond; a lump made before the first save is collected once', async t => {
  const data = mockStorage(t);
  start(data, {});
  await assert.rejects(commit(0, {type: 'transit', radius: 2, opening: 2, strength: 0, beyond: 'nowhere'}), /이동 기록/);
  let s = await commit(0, {type: 'transit', radius: 2, opening: 2, strength: 0, beyond: 'loose'});
  assert.deepEqual([s.arrivalBeyond, s.arrivalStrength, s.session], ['loose', 0, null]);
  const world = createWorld(false, undefined, s.arrivalRadius, s.arrivalStrength, undefined, undefined, 31, s.layer, s.arrivalBeyond);
  const lump = world.ejected()[0].item;
  world.takeEjected(lump.point, [0, 0, 0], 1);
  const session = {hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()};
  const before = s.minerals[lump.mineral] ?? 0;
  s = await commit(s.revision, {type: 'collect-ejected', id: lump.id}, session);
  assert.equal(s.minerals[lump.mineral], before + 1);
  await assert.rejects(commit(s.revision, {type: 'collect-ejected', id: lump.id}, session), /조각이 없습니다/);
  // An older page sends no terrain: it is read from the strength.
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 1.5});
  assert.equal(s.arrivalBeyond, 'cave');
});

test('version 39 saves read their portals beyond from the strength', () => {
  const face = {point: [0, 0, 0], axis: 0, sign: 1, chunk: [0, 0, 0], exit: false, radius: 1, strength: 1, ready: 0, cleared: 0};
  const s = migrations[39]({arrivalStrength: 0.6, session: {world: {chunks: [{faces: [face, {...face, strength: 4}]}]}}});
  assert.equal(s.arrivalBeyond, 'empty');
  assert.deepEqual(s.session.world.chunks[0].faces.map(f => f.beyond), ['cave', 'rock']);
  assert.equal(migrations[39]({session: null}).arrivalBeyond, 'rock');
});

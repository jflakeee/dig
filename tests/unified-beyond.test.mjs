import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { rollBeyond, inferBeyond, looseLumps, arrivalKind, shellYield } from '../next/beyond.js';
import { terrainKind, lavaCore } from '../next/chunk-terrain.js';
import { cellOwner } from '../next/world.js';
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
  assert.deepEqual(w.gravity(near, [gate]).map(v => v + 0), micro ? micro.dir.map(v => v * micro.strength) : [0, 0, 0]);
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

// Chunk 1,0,0 rolls lava; everything else rolls rock.
const lavaWorld = (seed = 5) => createWorld(false, () => 0, 1.64, 2.8, undefined,
  key => key.startsWith('1,0,0:') && key.endsWith(':kind') ? 0.78 : 0, seed);

test('a lava chunk: molten core inside a basalt shell, unmineable, burning, sensed from afar', () => {
  assert.deepEqual([0.76, 0.78, 0.81].map(terrainKind), ['rock', 'lava', 'cave']);
  const w = lavaWorld();
  w.stream([32, 0, 0]);
  const lava = w.snapshot().chunks.find(c => c.x === 1 && !c.y && !c.z);
  assert.equal(lava.kind, 'lava');
  assert.equal(lava.faces.length, 0, 'no portal opens inside the melt');
  // x 17 is the shell face toward the origin; x 18 is molten.
  assert.ok(!lavaCore(lava, 17, 0, 0) && lavaCore(lava, 18, 0, 0) && !lavaCore(lava, 18, 16, 0));
  assert.ok(w.solid(18, 0, 0) && w.lavaAt(18, 0, 0) && !w.lavaAt(17, 0, 0));
  assert.ok(!w.dig(18, 0, 0), 'the core cannot be mined');
  assert.equal(w.mineralAt(18, 0, 0), null);
  const shell = w.mineralAt(17, 0, 0);
  if (shell.base === 'rock') assert.equal(shell.baseVariant, 'basalt');
  assert.ok(w.dig(17, 0, 0), 'the shell can');
  assert.ok(w.lavaTouch([17.5, 0.5, 0.5], 0.6) && !w.lavaTouch([14.5, 0.5, 0.5], 0.6));
  assert.equal(w.lavaDistance([0.5, 0.5, 0.5]), 16.5);
  // Heat minerals at the shell pay one more half the time.
  assert.equal(shellYield({base: 'chromite', companion: null}, 0.2).bonus, 'chromite');
  assert.equal(shellYield({base: 'iron', companion: 'diamond'}, 0.2).bonus, 'diamond');
  assert.equal(shellYield({base: 'chromite', companion: null}, 0.7).bonus, null);
  assert.equal(shellYield({base: 'iron', companion: null}, 0.2).bonus, null);
});

test('lava keeps off the arrival chunk; a portal onto lava lands beside it', () => {
  const w = createWorld(false, undefined, 1.64, 3.5, undefined, undefined, 808, 'dump', 'lava');
  for (const at of [[32, 0, 0], [-32, 0, 0], [0, 32, 0], [0, -32, 0], [0, 0, 32], [0, 0, -32]]) w.dig(...at);
  const kinds = w.snapshot().chunks.map(c => [[c.x, c.y, c.z].join(), c.kind]);
  assert.equal(kinds.find(([k]) => k === '0,0,0')[1], 'rock');
  assert.ok(kinds.some(([k, kind]) => k !== '0,0,0' && kind === 'lava' && k.split(',').map(Number).reduce((n, v) => n + Math.abs(v), 0) === 1));
});

test('the save pays basalt from the shell and refuses the molten core', async t => {
  const data = mockStorage(t);
  start(data, {});
  const w = lavaWorld();
  w.dig(17, 0, 0);
  const session = world => ({pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});
  const s = await commit(0, {type: 'drill', cell: [17, 0, 0]}, session(w));
  assert.equal(s.variants['rock:basalt'] ?? 0, s.rocks, 'every rock from the shell is basalt');
  // A forged core cell is refused.
  const forged = session(w);
  const {index} = cellOwner(18, 0, 0);
  const chunk = forged.world.chunks.find(c => c.x === 1 && !c.y && !c.z);
  chunk.air = [...chunk.air, index];
  await assert.rejects(commit(s.revision, {type: 'drill', cell: [18, 0, 0]}, forged), /용암은 채굴할 수 없습니다/);
});

// A seed whose lava chunk 1,0,0 holds a steady field along -x (toward the
// origin) of at least 0.15, and one with no field there.
function fieldSeeds() {
  let toward = null, none = null;
  for (let seed = 1; seed < 3000 && (toward === null || none === null); seed++) {
    const w = lavaWorld(seed);
    const f = w.microgravity([20.5, 0.5, 0.5]);
    if (!f && none === null) none = seed;
    if (f && !f.varied && f.strength >= 0.15 && -f.dir[0] > Math.max(Math.abs(f.dir[1]), Math.abs(f.dir[2]))) toward ??= seed;
  }
  return {toward, none};
}

test('lava runs downhill out of a cut shell, cools to unpaid basalt in 60 s, and never runs without gravity', () => {
  const {toward, none} = fieldSeeds();
  assert.ok(toward && none);
  const calm = lavaWorld(none);
  calm.dig(17, 0, 0);
  calm.advance(5);
  assert.ok(!calm.lavaAt(17, 0, 0), 'with no gravity the melt stays behind the shell');
  const w = lavaWorld(toward);
  assert.ok(w.dig(17, 0, 0));
  w.advance(0.25);
  assert.ok(w.lavaAt(17, 0, 0) && w.solid(17, 0, 0) && w.lavaHeat(17, 0, 0) > 0.99);
  assert.equal(w.dig(17, 0, 0), undefined, 'flowing lava cannot be cut');
  // Saved and read back, the run-out lava keeps its cooling time.
  const again = createWorld(false, () => 0, 1.64, 2.8, JSON.parse(JSON.stringify(w.snapshot())));
  assert.ok(again.lavaAt(17, 0, 0));
  w.advance(30);
  assert.ok(Math.abs(w.lavaHeat(17, 0, 0) - 0.5) < 0.02, 'it cools over a minute');
  w.advance(30.25);
  assert.equal(w.lavaHeat(17, 0, 0), 'basalt');
  assert.ok(w.solid(17, 0, 0) && !w.lavaAt(17, 0, 0));
  // Basalt breaks away but is never reported as mined; the melt runs in again.
  assert.equal(w.dig(17, 0, 0), undefined);
  assert.ok(!w.solid(17, 0, 0));
  w.advance(0.25);
  assert.ok(w.lavaAt(17, 0, 0));
});

test('at most 24 cells run per chunk per step', () => {
  const w = lavaWorld(fieldSeeds().toward);
  for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) w.dig(17, y, z);
  w.advance(0.25);
  const chunk = w.snapshot().chunks.find(c => c.x === 1 && !c.y && !c.z);
  assert.equal(chunk.lava.length, 24);
});

test('an exit whose far side is lava pushes it out of its mouth after twenty seconds; the save keeps it', async t => {
  const w = createWorld(false, () => 0, 1.64, 3.5, undefined, undefined, 808, 'dump', 'lava');
  w.advance(19.9);
  assert.ok(!w.lavaAt(0, 0, -1));
  w.advance(1.1);
  assert.ok(w.lavaAt(0, 0, -1), 'poured into the mouth');
  w.advance(3);
  // Pushed away from the exit, toward the machine's side.
  assert.ok(w.lavaAt(0, 0, 0));
  assert.ok(w.lavaTouch([0.5, 0.5, 1.5], 0.8));
  const data = mockStorage(t);
  start(data, {});
  const s = await commit(0, 'checkpoint', {pos: [0.5, 0.5, 1.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()});
  assert.ok(s.session.world.chunks.find(c => !c.x && !c.y && !c.z).lava.length >= 2);
});

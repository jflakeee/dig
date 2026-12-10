import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portalFrame, crossesOpening, throughOpening, portalRayDistance, portalSide, createWorld } from '../next/world.js';
import { portalCrossing, portalBehind } from '../next/view3d.js';

const s = Math.SQRT1_2;
// Tilted 45° between +x and +z, opening half-width 1 at the origin.
const tilted = {point: [0, 0, 0], axis: 0, sign: 1, normal: [s, 0, s], radius: 1, exit: false};

test('a tilted portal has an orthonormal frame with its way through first', () => {
  const {n, u, v} = portalFrame(tilted);
  const dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
  assert.ok(Math.abs(dot(n, u)) < 1e-12 && Math.abs(dot(n, v)) < 1e-12 && Math.abs(dot(u, v)) < 1e-12);
  assert.ok([n, u, v].every(a => Math.abs(Math.hypot(...a) - 1) < 1e-12));
  // An axis portal keeps its old frame.
  assert.deepEqual(portalFrame({axis: 2, sign: -1}), {n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0]});
});

test('a tilted opening lets through only along its way, inside its square', () => {
  assert.ok(crossesOpening(tilted, [-1, 0, -1], [1, 0, 1], 0.2));
  assert.ok(!crossesOpening(tilted, [1, 0, 1], [-1, 0, -1], 0.2), 'not from behind');
  assert.ok(crossesOpening(tilted, [-1, 0, 0], [1, 0, 0], 0.2), 'straight along x still meets the tilted plane');
  assert.ok(!crossesOpening(tilted, [-1, 3, -1], [1, 3, 1], 0.2), 'beside the opening');
  assert.ok(crossesOpening(tilted, [-1, 3, -1], [1, 3, 1], 0.2, 4), 'a grown opening reaches');
  assert.ok(!throughOpening({...tilted, exit: true}, [-1, 0, -1], [1, 0, 1], 0));
  assert.ok(portalSide(tilted, [1, 0, 1]) > 0 && portalSide(tilted, [-1, 0, 0]) < 0);
});

test('rays, the hull cut and the camera stop follow the tilt', () => {
  const t = portalRayDistance(tilted, [-2, 0, 0], [1, 0, 0], 10);
  assert.ok(Math.abs(t - 2) < 1e-9);
  assert.equal(portalRayDistance(tilted, [2, 0, 0], [-1, 0, 0], 10), Infinity);
  const cut = portalCrossing([tilted], [0.3, 0, 0.3], 1);
  assert.ok(cut && Math.abs(cut.r - Math.sqrt(1 - 0.18)) < 1e-9 && cut.at.every(v => Math.abs(v) < 1e-9));
  assert.ok(Math.abs(portalBehind([tilted], [2, 0, 0], [1, 0, 0], 6, p => p.radius) - 2) < 1e-9);
});

test('random portals face any way, the same for the same seed, and saved worlds keep them', () => {
  const normals = seed => {
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed);
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) w.dig(x * 32, 0, z * 32);
    return w.snapshot().chunks.flatMap(c => c.faces.filter(f => f.cause === 'random').map(f => f.normal));
  };
  const a = normals(777);
  assert.ok(a.length > 3);
  assert.deepEqual(normals(777), a);
  assert.ok(a.every(n => Math.abs(Math.hypot(...n) - 1) < 1e-9));
  assert.ok(a.some(n => Math.max(...n.map(Math.abs)) < 0.95), 'not only on the axes');
});

test('a checkpoint keeps a tilted portal', async t => {
  const { commit, readSave, saveKey } = await import('../next/save.js');
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], transited: true}));
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined, undefined, 5);
  w.advance(61);
  const snap = w.snapshot();
  assert.ok(snap.chunks.some(c => c.faces.some(f => f.normal)));
  const s = await commit(readSave().revision, 'checkpoint', {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: snap});
  assert.ok(s.session.world.chunks.some(c => c.faces.some(f => f.normal)));
  const back = createWorld(false, undefined, 1.64, 2.8, s.session.world, undefined, 5);
  assert.deepEqual(back.portals().find(p => !p.exit)?.normal, w.portals().find(p => !p.exit)?.normal);
});

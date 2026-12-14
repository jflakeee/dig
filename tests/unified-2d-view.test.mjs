import test from 'node:test';
import assert from 'node:assert/strict';
import { sliceAxes, spanOf, toSlice } from '../2d/view2d.js';
import { alpha0 } from '../next/viewmode.js';

const unit = ([i, s]) => [0, 1, 2].map(k => (k === i ? s : 0));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('the map is a right-handed view: right × up points back at the viewer', () => {
  for (let yaw = -Math.PI; yaw <= Math.PI; yaw += 0.3) {
    const {a, b, d} = sliceAxes(yaw);
    assert.deepEqual(cross(unit(a), unit(b)).map(v => v + 0), unit(d).map(v => -v + 0));
  }
});

test('the map: the heading points right, up is up', () => {
  for (const yaw of [0, 0.4, Math.PI / 2, 2, Math.PI, -2, -Math.PI / 2]) {
    const {a, b} = sliceAxes(yaw);
    const ahead = toSlice([Math.sin(yaw), 0, Math.cos(yaw)], [0, 0, 0], {a, b, d: [0, 1]});
    assert.ok(ahead[0] > 0.7, 'yaw ' + yaw);
    assert.deepEqual(b, [1, 1]);
  }
});

test('the default lens shows 16 cells, zoom narrows and widens within limits', () => {
  assert.equal(spanOf(alpha0), 16);
  assert.ok(spanOf(alpha0 / 2) < 16);
  assert.equal(spanOf(Math.PI), 72);
  assert.equal(spanOf(0.01), 6);
});

import { steerSide, sideAxisOf, flipAfter } from '../2d/view2d.js';
const heading = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
// Screen right and up of a heading in the side slice along `side`.
const onScreen = (side, yaw, pitch) => { const f = heading(yaw, pitch); return [side[1] * f[side[0]], f[1]]; };

test('side steering: a heading off the slice is brought into it', () => {
  const side = sideAxisOf(0.3);
  const [yaw, pitch] = steerSide(side, 0.3, 0.2, 0, 0);
  const f = heading(yaw, pitch);
  assert.ok(Math.abs(f[0]) < 1e-9, 'no part across the slice');
  assert.ok(onScreen(side, yaw, pitch)[0] > 0.9);
});

test('side steering: holding left turns the machine round to face left, level', () => {
  for (const yaw0 of [0, Math.PI / 2, -2]) {
    const side = sideAxisOf(yaw0);
    let s = [yaw0, 0, 1, 0];
    for (let i = 0; i < 3; i++) s = steerSide(side, s[0], s[1], -0.05, 0, s[2], s[3]);
    const [right, up] = onScreen(side, s[0], s[1]);
    assert.ok(right < -0.99 && Math.abs(up) < 1e-9, 'yaw0 ' + yaw0);
    // Not before the flip threshold: one short nudge leaves it facing right.
    const once = steerSide(side, yaw0, 0, -flipAfter / 2, 0, 1, 0);
    assert.ok(onScreen(side, once[0], once[1])[0] > 0.99);
  }
});

test('side steering: up tilts toward straight up and stops there, either facing', () => {
  const side = [0, 1];
  for (const facing of [1, -1]) {
    let s = [facing > 0 ? Math.PI / 2 : -Math.PI / 2, 0, facing, 0];
    for (let i = 0; i < 40; i++) s = steerSide(side, s[0], s[1], 0, 0.1, s[2], s[3]);
    assert.ok(Math.abs(s[1] - Math.PI / 2) < 1e-9);
    // Pushing the way it faces levels it again, and it still faces the same way.
    for (let i = 0; i < 40; i++) s = steerSide(side, s[0], s[1], 0.1 * facing, 0, s[2], s[3]);
    const [right, up] = onScreen(side, s[0], s[1]);
    assert.ok(Math.abs(up) < 1e-9 && Math.sign(right) === facing);
  }
});

import { readFileSync } from 'node:fs';
test('every renderer method the game uses is in the renderer contract, and both full renderers can project', () => {
  const game = readFileSync(new URL('../next/game.js', import.meta.url), 'utf8');
  const doc = readFileSync(new URL('../docs/dig-2d-view.md', import.meta.url), 'utf8');
  const used = new Set([...game.matchAll(/render\.([a-zA-Z]+)/g)].map(m => m[1]));
  for (const name of used) assert.ok(doc.includes('`' + name + '('), 'docs/dig-2d-view.md §6 lists ' + name);
  for (const file of ['../2d/view2d.js', '../next/view3d.js'])
    assert.match(readFileSync(new URL(file, import.meta.url), 'utf8'), /render\.project = /, file);
});


import { createWorld } from '../next/world.js';
test('a flat world shows portals and takes items as on its plane, keeping their true points inside', () => {
  const world = createWorld(true, null, undefined, undefined, null, null, 7);
  const [mouth] = world.portals();
  const raw = mouth.point.slice();
  world.setFlat(0, 9.5);
  const [flat] = world.portals();
  assert.deepEqual(flat.point, [9.5, raw[1], raw[2]]);
  assert.equal(flat.radius, mouth.radius);
  assert.equal(world.portals()[0], flat, 'the same view each time');
  world.setFlat(null);
  assert.deepEqual(world.portals()[0].point, raw);
});

import { steerToward } from '../2d/view2d.js';
test('drag stick: leaning left turns the machine round, leaning up-left tilts it up while facing left', () => {
  const side = [2, 1];
  let [yaw, pitch, facing] = steerToward(side, 0, 0, -1, 0, 0.1, 1);
  assert.equal(facing, -1);
  for (let i = 0; i < 20; i++) [yaw, pitch, facing] = steerToward(side, yaw, pitch, -0.7, 0.7, 0.1, facing);
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  assert.ok(f[2] < -0.6 && f[1] > 0.6 && Math.abs(f[0]) < 1e-9, JSON.stringify(f));
  // A lean mostly up keeps the facing.
  [yaw, pitch, facing] = steerToward(side, yaw, pitch, 0.1, 1, 0.1, facing);
  assert.equal(facing, -1);
});

test('a flat world is one plane of cells, the same at every depth across it, and cuts land on it', () => {
  const world = createWorld(true, null, undefined, undefined, null, null, 11);
  const plane = 0;
  let solidCell = null;
  for (let y = -6; y < 6 && !solidCell; y++) for (let z = -6; z < 6 && !solidCell; z++) if (world.solid(plane, y, z)) solidCell = [y, z];
  assert.ok(solidCell);
  world.setFlat(0, plane + 0.5);
  const [y, z] = solidCell;
  for (const x of [-9, -1, 3, 20]) assert.equal(world.solid(x, y, z), true, 'x ' + x);
  assert.equal(world.dig(7, y, z), true);
  for (const x of [-9, 0, 7]) assert.equal(world.solid(x, y, z), false);
  world.setFlat(null);
  assert.equal(world.solid(plane, y, z), false, 'the cut is the plane cell');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { exposedCells, drawnRadius, maxDrawn, dustFog } from '../next/view3d.js';
import { createWorld } from '../next/world.js';

// The plain scan the occupancy grid replaced: every cell in the sphere,
// asking the world for it and its six neighbours.
function plainScan(world, around, reach) {
  const [cx, cy, cz] = around.map(Math.floor), out = [];
  const open = (x, y, z) => !world.solid(x, y, z);
  for (let x = cx - reach; x <= cx + reach; x++)
    for (let y = cy - reach; y <= cy + reach; y++)
      for (let z = cz - reach; z <= cz + reach; z++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 > reach * reach || open(x, y, z)) continue;
        if (!open(x + 1, y, z) && !open(x - 1, y, z) && !open(x, y + 1, z) && !open(x, y - 1, z) && !open(x, y, z + 1) && !open(x, y, z - 1)) continue;
        out.push(x, y, z);
      }
  return out;
}

test('the occupancy scan finds exactly the cells the plain scan found', () => {
  for (const seed of [1854, 7, 42]) {
    const world = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed);
    for (const around of [[0.5, 0.5, 0.5], [9.2, -3.7, 4.1], [-14.5, 15.5, 2]]) {
      assert.deepEqual(exposedCells(world, around, 15), plainScan(world, around, 15), seed + ' ' + around);
    }
  }
});

test('the scan asks the world about each cell at most once', () => {
  const world = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 1854);
  let calls = 0;
  const counted = {solid: (x, y, z) => { calls++; return world.solid(x, y, z); }};
  exposedCells(counted, [0.5, 0.5, 0.5], 15);
  // Lattice points within the padded radius (16.5): about 18,800, where
  // the plain scan asked about 90,000 times.
  assert.ok(calls < 20000, String(calls));
});

test('rubble fills only open cells in the outer shell', async () => {
  const { edgeRubble } = await import('../next/view3d.js');
  // A world that is open everywhere: the whole outer shell becomes rubble.
  const open = {solid: () => false};
  exposedCells(open, [0.5, 0.5, 0.5], 6);
  const rubble = edgeRubble([0.5, 0.5, 0.5], 6);
  for (let i = 0; i < rubble.length; i += 3) {
    const d = rubble[i] ** 2 + rubble[i + 1] ** 2 + rubble[i + 2] ** 2;
    assert.ok(d > 25 && d <= 36);
  }
  assert.ok(rubble.length / 3 > 100);
  // A solid world has no open cells, so no rubble.
  exposedCells({solid: () => true}, [0.5, 0.5, 0.5], 6);
  assert.equal(edgeRubble([0.5, 0.5, 0.5], 6).length, 0);
});

test('zooming out draws further, in steps of 5, up to the phone cap', () => {
  assert.equal(drawnRadius(15, 0), 15);
  assert.equal(drawnRadius(15, 0.3), 20);
  assert.equal(drawnRadius(15, 12), 30);
  assert.equal(drawnRadius(30, 20), maxDrawn);
});

test('the drawing scan adds cells that touch open air only by an edge or a corner', () => {
  // One open cell at the origin in solid rock.
  const world = {solid: (x, y, z) => !(x === 0 && y === 0 && z === 0)};
  const key = cells => { const out = new Set(); for (let i = 0; i < cells.length; i += 3) out.add(cells.slice(i, i + 3).join()); return out; };
  const faces = key(exposedCells(world, [0.5, 0.5, 0.5], 6));
  const touching = key(exposedCells(world, [0.5, 0.5, 0.5], 6, true));
  assert.equal(faces.size, 6);
  // All 26 neighbours, and nothing at the edge of the sphere.
  assert.equal(touching.size, 26);
  assert.ok(touching.has('1,1,1') && touching.has('-1,1,0'));
});

test('the dust fog hides everything by the drawn edge and starts later with brighter lamps', () => {
  assert.equal(dustFog(20).far, 20);
  assert.ok(dustFog(20).near < dustFog(20, 0.5).near);
  assert.ok(dustFog(20, 0.44).near < 20);
});

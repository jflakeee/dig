// WebGL renderer for the trial build, built on three.js. It draws what the
// Canvas 2D ray tracer (view.js) drew, with real lights: the work lamps are
// spotlights on the machine and the core beam casts shadows. Stones use the
// same fractured shapes the rays and the laser hit (rock-shapes.js). Dust,
// the laser, sparks and chains stay on a 2D overlay; the drills are 3D in every view.
// Called with the same state object as view.js; game logic is untouched.
import { mountPose, recoil, flash, missilePoint, bombPoint } from './turret.js';
import { mountCount, mountDirections, orbitAbout, toWorld, gatherForward, gatherBack, dropSwing } from './mounts.js';
import { lampDirections, lampAngle, lampWorld, maxLamps, glowLight, sweepAngle } from './lamps.js';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { identify } from './chunk-terrain.js';
import { stoneCount, stoneVariant, stonePlanes } from './rock-shapes.js';
import { mineralTint } from './minerals.js';
import { drawFx } from './fx.js';
import { isSeam, seamReach } from './pure.js';
import { forward, portalFrame } from './world.js';
import { blockFrame, cube } from './blocks.js';
import { createDust } from './dust.js';
import { roll } from './roll.js';
import { alpha0, perspectiveLimit, lensK, lensRadius, cornerAngle, facesNeeded, faceSize, lensPixelsPer90, panes } from './viewmode.js';

// Cells drawn around the camera (about 7.5 m); lamps widen it, up to maxReach.
const baseReach = 15;
export const maxReach = 30;
// Terrain is drawn around the camera: as far as the lamps reach past the
// machine, plus however far the camera stands back from it (in steps of 5
// cells, so zooming rebuilds rarely), up to maxDrawn for phones.
export const maxDrawn = 40;
// Dust fog, linear in distance from the camera: clear up close, then thicker
// until it hides everything at the drawn edge. The
// brightness upgrade (`thin` < 1) pushes where it starts further out.
export const dustFog = (drawn, thin = 1) => ({near: drawn * (1 - 0.85 * thin), far: drawn});
export const drawnRadius = (reach, back) => Math.min(maxDrawn, reach + Math.ceil(Math.max(0, back) / 5) * 5);
const dustColor = 0x1d1a16;
// Fog by true distance from the camera, not depth along the view: with the
// wide phone view, the screen's edges would otherwise see past the fog.
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = length( mvPosition.xyz );');
const rebuildGap = 0.12;     // seconds between terrain rebuilds at most
const theme = {
  void: 0x020304, stone: [0.36, 0.33, 0.30], debris: 0x89775c, hull: 0x9fb0ab, drill: 0x8d918a,
  lava: 0xda5927, unstable: 0xdfaa59, drone: 0x9aa7ab, signal: 0x9ff0c8, dust: 0xdecfae,
  items: [0xa2bdca, 0xb5a68c, 0x9c8fbd], lamp: 0xffe6c4, heat: 0xff7a35,
};

// Terrain stones, drawn one of two ways behind the same begin/add/end calls.
// Where the GPU can draw many meshes in one call (WEBGL_multi_draw), every
// stone of every variant is one BatchedMesh: one draw for the view and one
// for the shadow, culled and sorted per stone. Elsewhere (Firefox) each
// variant is an InstancedMesh, which costs a draw per visible variant but
// never a draw per stone, as BatchedMesh would without the extension.
export function createTerrain(renderer, scene, material, batched = renderer.extensions.has('WEBGL_multi_draw')) {
  const geometries = Array.from({length: stoneCount}, (_, v) => stoneGeometry(v));
  return batched ? batchedTerrain(scene, material, geometries) : instancedTerrain(scene, material, geometries);
}
function batchedTerrain(scene, material, geometries) {
  const vertices = geometries.reduce((n, g) => n + g.attributes.position.count, 0);
  let room = 2048;
  const mesh = new THREE.BatchedMesh(room, vertices, 0, material);
  const ids = geometries.map(g => mesh.addGeometry(g));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  // Instances are pooled: the first `used` show stones, the rest are hidden.
  let made = 0, used = 0, shown = 0;
  return {
    kind: 'batched',
    begin() { used = 0; },
    add(v, matrix, color) {
      if (used === made) {
        if (made === room) mesh.setInstanceCount(room *= 2);
        mesh.addInstance(ids[v]);
        made++;
      } else mesh.setGeometryIdAt(used, ids[v]);
      mesh.setMatrixAt(used, matrix);
      mesh.setColorAt(used, color);
      if (used >= shown) mesh.setVisibleAt(used, true);
      used++;
    },
    end() {
      for (let i = used; i < shown; i++) mesh.setVisibleAt(i, false);
      shown = used;
      mesh.visible = used > 0;
      if (used) mesh.computeBoundingSphere();
    },
    count: () => used,
  };
}
function instancedTerrain(scene, material, geometries) {
  const meshes = geometries.map(g => {
    const mesh = new THREE.InstancedMesh(g, material, 256);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    // Every terrain mesh carries instance colours from the start, so all 64
    // share one shader program instead of switching between draws.
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(mesh);
    return mesh;
  });
  const counts = new Array(meshes.length).fill(0);
  return {
    kind: 'instanced',
    begin() { counts.fill(0); },
    add(v, matrix, color) {
      const mesh = meshes[v];
      // A variant past its room drops the stone, as before.
      if (counts[v] >= mesh.instanceMatrix.count) return;
      mesh.setMatrixAt(counts[v], matrix);
      mesh.setColorAt(counts[v], color);
      counts[v]++;
    },
    end() {
      meshes.forEach((mesh, v) => {
        mesh.count = counts[v];
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        // Bounds follow the instances, so variants off screen or outside the
        // shadow camera are skipped in both passes.
        if (counts[v]) mesh.computeBoundingSphere();
        mesh.visible = counts[v] > 0;
      });
    },
    count: () => counts.reduce((a, b) => a + b, 0),
  };
}

// Rare minerals glow faintly where their veins are exposed: level 0–3.
// A fixed sample in [0, 1) for star `i`, channel `k`.
function shadeOf(i, k) {
  let h = Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 40503);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
export const veinGlow = {ilmenite: 1, wolframite: 1, gold: 2, silver_ore: 2, platinum: 3, diamond: 3};
// The glow level rides in the red channel: the stone red (always below 2)
// plus twice the level; the shader splits them again.
export const veinColor = (red, level) => Math.min(red, 1.999) + 2 * level;
export const veinLevel = red => Math.floor(red / 2) / 3;

// Solid cells within `reach` of `around` that touch open air, as a flat
// [x, y, z, ...] list in x-y-z order. Each cell's solidity is asked once:
// an occupancy grid covers the sphere plus one cell, so the six neighbour
// checks read the grid instead of the world (about a fifth of the calls).
let occupancy = null;
// With `touching`, a cell that meets open air only along an edge or at a
// corner counts too: the renderer draws those so the cut corners of the
// stones around a concave edge show stone behind them, not the void.
export function exposedCells(world, around, reach, touching = false) {
  const [cx, cy, cz] = around.map(Math.floor), r = reach + 1, n = 2 * r + 1;
  if (!occupancy || occupancy.length !== n * n * n) occupancy = new Uint8Array(n * n * n);
  const at = (x, y, z) => ((x + r) * n + (y + r)) * n + (z + r);
  const near = (r + 0.5) * (r + 0.5);
  // 1 = solid, 0 = open, 2 = past the padded sphere: never asked, never read
  // as a face neighbour, and taken as solid by the edge and corner check.
  for (let x = -r; x <= r; x++)
    for (let y = -r; y <= r; y++)
      for (let z = -r; z <= r; z++)
        occupancy[at(x, y, z)] = x * x + y * y + z * z > near ? 2 : world.solid(cx + x, cy + y, cz + z) ? 1 : 0;
  const out = [], limit = reach * reach, step = n * n;
  const diagonals = touching ? diagonalOffsets(n) : null;
  for (let x = -reach; x <= reach; x++)
    for (let y = -reach; y <= reach; y++)
      for (let z = -reach; z <= reach; z++) {
        if (x * x + y * y + z * z > limit) continue;
        const i = at(x, y, z);
        if (!occupancy[i]) continue;
        if (occupancy[i + step] && occupancy[i - step] && occupancy[i + n] && occupancy[i - n] && occupancy[i + 1] && occupancy[i - 1] &&
          (!diagonals || diagonals.every(d => occupancy[i + d] !== 0))) continue;
        out.push(cx + x, cy + y, cz + z);
      }
  return out;
}

// Index steps to the 20 neighbours that share only an edge or a corner.
function diagonalOffsets(n) {
  const out = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++)
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1) out.push((x * n + y) * n + z);
  return out;
}

// How far the camera can pull back from `center` (against heading `d`)
// before meeting a portal's opening, from either side; Infinity when none.
// The circle a hull of `radius` at `center` cuts in the face of the nearest
// portal it overlaps (its opening within reach), or null: centre on the face,
// radius, the face's axis, and how deep the hull sits in it (1 = centred).
export function portalCrossing(portals, center, radius, radiusOf = p => p.radius) {
  if (!(radius > 0)) return null;
  let best = null;
  for (const p of portals) {
    const {n, u, v} = portalFrame(p), rel = center.map((c, i) => c - p.point[i]);
    const gap = rel[0] * n[0] + rel[1] * n[1] + rel[2] * n[2];
    if (Math.abs(gap) >= radius) continue;
    const lateral = Math.hypot(rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2], rel[0] * v[0] + rel[1] * v[1] + rel[2] * v[2]);
    if (lateral > radiusOf(p) + radius) continue;
    if (!best || Math.abs(gap) < Math.abs(best.gap)) best = {p, gap, n};
  }
  if (!best) return null;
  const at = center.map((c, i) => c - best.n[i] * best.gap);
  const axis = best.n.map(Math.abs).indexOf(Math.max(...best.n.map(Math.abs)));
  return {at, r: Math.sqrt(radius * radius - best.gap * best.gap), axis, normal: best.n, depth: 1 - Math.abs(best.gap) / radius};
}
export function portalBehind(portals, center, d, limit, radiusOf) {
  let best = Infinity;
  for (const p of portals) {
    const {n, u, v} = portalFrame(p), point = p.point;
    const step = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]);
    if (Math.abs(step) < 1e-6) continue;
    const t = ((point[0] - center[0]) * n[0] + (point[1] - center[1]) * n[1] + (point[2] - center[2]) * n[2]) / step;
    if (t <= 0 || t > limit || t >= best) continue;
    const r = radiusOf(p), h = center.map((c, i) => c - d[i] * t - point[i]);
    if (Math.abs(h[0] * u[0] + h[1] * u[1] + h[2] * u[2]) <= r && Math.abs(h[0] * v[0] + h[1] * v[1] + h[2] * v[2]) <= r) best = t;
  }
  return best;
}

// Degrees the view widens at full portal pull.
export const pullFov = 8;
// How strongly an entrance portal pulls at a distance: 1 at its mouth,
// fading to 0 eight metres out, and only within the portal's own chunk.
export function portalPull(pos, portals, chunkOf, inside = false, scale = 1) {
  if (inside) return 1;
  let pull = 0;
  for (const p of portals) {
    const at = pos.map(v => chunkOf(Math.floor(v)));
    if (p.exit || !p.chunk.every((n, i) => at[i] >= n && at[i] < n + (p.span ?? 1))) continue;
    const distance = Math.hypot(...p.point.map((v, i) => v - pos[i]));
    pull = Math.max(pull, 1 - distance / (8 * Math.max(1, scale)));
  }
  return Math.max(0, Math.min(1, pull));
}

// Quality tiers: internal resolution (a share of the device pixel ratio with a
// floor), shadows and their map size, and HDR bloom. `auto` starts at medium
// and moves by measured frame time.
export const tiers = {
  low: {scale: 0.45, floor: 0.6, shadows: false, map: 256, bloom: false},
  medium: {scale: 0.55, floor: 0.7, shadows: true, map: 512, bloom: false},
  high: {scale: 0.8, floor: 1, shadows: true, map: 1024, bloom: true},
};
export const tierOrder = ['low', 'medium', 'high'];
// Auto quality: frame time averaged over a window, after a settling pause.
// Below `down` fps it steps down; above `up` it steps up, but never back up
// to a tier it already left for being slow, so it does not oscillate.
export const autoRule = {settle: 3, window: 4, down: 28, up: 57};
export function nextAutoTier(tier, fps, slowTiers, rule = autoRule) {
  const i = tierOrder.indexOf(tier);
  if (fps < rule.down && i > 0) return tierOrder[i - 1];
  if (fps > rule.up && i < tierOrder.length - 1 && !slowTiers.includes(tierOrder[i + 1])) return tierOrder[i + 1];
  return tier;
}

// The convex stone of one variant: the unit cell cut by its corner planes.
function stoneGeometry(variant) {
  const planes = [[1,0,0,0.5],[-1,0,0,0.5],[0,1,0,0.5],[0,-1,0,0.5],[0,0,1,0.5],[0,0,-1,0.5],
    ...stonePlanes(variant).map(p => [p.x, p.y, p.z, p.bound])];
  const points = [];
  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length; j++)
      for (let k = j + 1; k < planes.length; k++) {
        const [a, b, c] = [planes[i], planes[j], planes[k]];
        const m = new THREE.Matrix3().set(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        if (Math.abs(m.determinant()) < 1e-6) continue;
        const v = new THREE.Vector3(a[3], b[3], c[3]).applyMatrix3(m.invert());
        if (planes.every(p => p[0] * v.x + p[1] * v.y + p[2] * v.z <= p[3] + 1e-6)) points.push(v);
      }
  return new ConvexGeometry(points);
}

export function createView3d(canvas) {
  let reach = baseReach, drawnReach = baseReach;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.info.autoReset = false;
  // A 2D layer over the WebGL canvas for dust, the laser and the cockpit drill.
  const overlay = document.createElement('canvas');
  overlay.className = 'scene-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  canvas.after(overlay);
  const ctx = overlay.getContext('2d');

  const scene = new THREE.Scene();
  // Dust fog in a dark, warm dust colour; the background is the same colour
  // (one Color), so far rock fades into dust instead of black void.
  const { near: fogNear, far: fogFar } = dustFog(baseReach);
  scene.fog = new THREE.Fog(dustColor, fogNear, fogFar);
  scene.background = scene.fog.color;
  const fogBase = new THREE.Color(dustColor), fogTint = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  // The 360° view (docs/dig-360-view.md): six 90° cameras on one rig render
  // the cube of directions around a point; one full-screen pass then draws it
  // through the wide lens, or as the nine monitors. Faces are half-float so
  // the lamps' highlights keep their range; the pass tone-maps like the screen.
  const cubeRig = new THREE.CubeCamera(0.05, 60, null);
  cubeRig.coordinateSystem = renderer.coordinateSystem;
  cubeRig.updateCoordinateSystem();
  const cubeCams = cubeRig.children;
  let cubeTarget = null;
  function cubeOf(size) {
    if (cubeTarget?.width === size) return cubeTarget;
    cubeTarget?.dispose();
    cubeTarget = new THREE.WebGLCubeRenderTarget(size, {type: THREE.HalfFloatType, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
    return cubeTarget;
  }
  const paneDirs = panes.map(p => new THREE.Vector3(...(p.dir ?? [0, 0, -1])));
  const paneUps = panes.map(p => new THREE.Vector3(...(p.up ?? [0, 1, 0])));
  const paneRights = panes.map((p, i) => new THREE.Vector3().crossVectors(paneDirs[i], paneUps[i]));
  const lensPass = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      cube: {value: null}, size: {value: new THREE.Vector2(1, 1)}, alpha: {value: 1}, k: {value: 1},
      monitors: {value: 0}, bezel: {value: 2}, dust: {value: new THREE.Color(dustColor)},
      dirs: {value: paneDirs}, ups: {value: paneUps}, rights: {value: paneRights},
      live: {value: panes.map(p => p.dir ? 1 : 0)},
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform samplerCube cube; uniform vec2 size; uniform float alpha, k, monitors, bezel; uniform vec3 dust;
      uniform vec3 dirs[9]; uniform vec3 ups[9]; uniform vec3 rights[9]; uniform float live[9];
      void main() {
        vec3 colour;
        if (monitors > 0.5) {
          // Nine panes, row 0 at the top; a thin dark bezel between them.
          vec2 cell = size / 3.0;
          vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
          int col = int(clamp(floor(at.x / cell.x), 0.0, 2.0)), row = int(clamp(floor(at.y / cell.y), 0.0, 2.0));
          int i = row * 3 + col;
          vec2 local = at - vec2(float(col), float(row)) * cell;
          float edge = min(min(local.x, cell.x - local.x), min(local.y, cell.y - local.y));
          vec3 d = vec3(0.0), u = vec3(0.0), r = vec3(0.0); float on = 0.0;
          for (int j = 0; j < 9; j++) if (j == i) { d = dirs[j]; u = ups[j]; r = rights[j]; on = live[j]; }
          if (edge < bezel) colour = vec3(0.004, 0.005, 0.006);
          else if (on < 0.5) colour = vec3(0.012, 0.014, 0.016);
          else {
            // The short side of each pane spans 90°.
            float aspect = cell.x / cell.y;
            vec2 s = (local / cell) * 2.0 - 1.0;
            s.y = -s.y;
            s *= aspect >= 1.0 ? vec2(aspect, 1.0) : vec2(1.0, 1.0 / aspect);
            colour = textureCube(cube, normalize(d + r * s.x + u * s.y)).rgb;
          }
        } else {
          // The lens: r = tan(θ / k) / tan(α / k), r in half the short side.
          vec2 p = (gl_FragCoord.xy - size * 0.5) / (min(size.x, size.y) * 0.5);
          float r = length(p);
          float theta = k * atan(r * tan(alpha / k));
          if (theta > 3.14159265) {
            // Past the whole sphere: dust, with a faint rim at the edge.
            float rim = exp(-(theta - 3.14159265) * 40.0);
            colour = dust * 0.5 + vec3(0.10, 0.13, 0.13) * rim;
          } else {
            vec2 n = r > 1e-6 ? p / r : vec2(0.0);
            colour = textureCube(cube, vec3(sin(theta) * n, -cos(theta))).rgb;
          }
        }
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const lensScene = new THREE.Scene();
  const lensQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lensPass);
  lensQuad.frustumCulled = false;
  lensScene.add(lensQuad);
  const lensCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // What the screen shows now: 'perspective', 'lens' or 'monitors', with the lens angle.
  const view = {mode: 'perspective', alpha: alpha0, k: 1};
  // A planet's sky (docs/dig-exoplanets.md §5): its colour fills the background
  // above ground and 200 fixed stars ride with the camera.
  const skyColors = {iron_world: 0x4a2c18, carbon_world: 0x16123a, ice_moon: 0x56677a, strange_world: 0x2a1840};
  const voidColor = new THREE.Color(theme.void), skyTint = new THREE.Color();
  // The sky is a dome around the camera: its colour above the horizon, the
  // usual dark below, so gaps between ground stones still read as dark.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(48, 24, 12), new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0}));
  dome.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count * 3), 3));
  dome.visible = false;
  dome.renderOrder = -2;
  function paintDome() {
    const at = dome.geometry.attributes.position, color = dome.geometry.attributes.color, mix = new THREE.Color();
    for (let i = 0; i < at.count; i++) {
      const up = at.getY(i) / 48, k = Math.min(1, Math.max(0, (up + 0.05) / 0.35));
      mix.copy(voidColor).lerp(skyTint, k * k * (3 - 2 * k));
      color.setXYZ(i, mix.r, mix.g, mix.b);
    }
    color.needsUpdate = true;
  }
  let domeSky = null, domeAt = 0;
  const stars = (() => {
    const points = new Float32Array(600);
    for (let i = 0; i < 200; i++) {
      const u = shadeOf(i, 1), v = shadeOf(i, 2) * 0.9 + 0.1, a = 2 * Math.PI * u, r = Math.sqrt(1 - v * v);
      points.set([45 * r * Math.cos(a), 45 * v, 45 * r * Math.sin(a)], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    const p = new THREE.Points(geometry, new THREE.PointsMaterial({color: 0xe8ecff, size: 1.6, sizeAttenuation: false,
      fog: false, transparent: true, opacity: 0, depthWrite: false}));
    p.visible = false;
    p.renderOrder = -1;
    return p;
  })();
  const fillLight = new THREE.AmbientLight(0xb8c4d0, 0.02);
  // The black hole (docs/dig-black-hole.md §8): a dark disc ringed by a hot
  // accretion disc and a thin bent-light band, hung far along the inward axis
  // and riding with the camera like the sky. Rock in front hides it.
  const hole = (() => {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({color: 0x000000, fog: false, depthWrite: false}));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 3.2, 96, 4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: {time: {value: 0}, glow: {value: 0}},
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, glow; varying vec2 vP;
        void main() {
          float r = length(vP), a = atan(vP.y, vP.x);
          float band = smoothstep(1.25, 1.5, r) * (1.0 - smoothstep(1.8, 3.2, r));
          float swirl = 0.65 + 0.35 * sin(a * 7.0 - time * 1.7 + r * 5.0);
          vec3 hot = mix(vec3(1.0, 0.85, 0.6), vec3(0.9, 0.35, 0.08), smoothstep(1.3, 3.0, r));
          gl_FragColor = vec4(hot * band * swirl * glow, band * glow);
        }`}));
    // The bent light: a thin cyan-to-amber circle just outside the dark.
    const lens = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.12, 96), new THREE.MeshBasicMaterial({
      color: 0x9fe8ff, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
    ring.rotation.x = -1.2;
    g.add(ring, disc, lens);
    g.visible = false;
    g.renderOrder = -1;
    for (const m of [disc, ring, lens]) m.renderOrder = -1;
    return {g, disc, ring, lens};
  })();
  scene.add(camera, fillLight, dome, stars, hole.g);

  // The work lamp: one wide spotlight that casts shadows, so nothing behind rock
  // is lit. A cookie keeps the old look: a bright core beam inside dimmer
  // floods. The three intro stages (left, right, core) fade in as its brightness.
  const cookie = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.3, '#fff');
    grad.addColorStop(0.46, '#3c3c3c');
    grad.addColorStop(0.8, '#161616');
    grad.addColorStop(1, '#000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const workLamp = new THREE.SpotLight(theme.lamp, 0, reach + 8, 0.75, 0.35, 1.4);
  workLamp.map = cookie;
  workLamp.castShadow = true;
  workLamp.shadow.mapSize.set(512, 512);
  workLamp.shadow.bias = -0.0015;
  workLamp.shadow.camera.near = 0.2;
  scene.add(workLamp, workLamp.target);
  // Extra lamps in the order the upgrade adds them (next/lamps.js), each
  // lighting its direction; no shadows and no cookie (texture units are
  // scarce), and always present so turning one on never recompiles a shader.
  const sideLamps = lampDirections.map(() => {
    const lamp = new THREE.SpotLight(theme.lamp, 0, baseReach + 6, lampAngle, 0.45, 1.4);
    scene.add(lamp, lamp.target);
    return lamp;
  });
  const lavaLight = new THREE.PointLight(theme.lava, 0, 4, 2);
  scene.add(lavaLight);
  const heatLight = new THREE.PointLight(theme.heat, 0, 4, 1.6);
  scene.add(heatLight);
  // Light thrown back from a weapon's aim and hit: the stones around the
  // target show in its red glow (present from the start, so no recompile).
  const aimLight = new THREE.PointLight(0xff6048, 0, 3, 2);
  scene.add(aimLight);

  // Terrain: one instanced mesh per stone variant, only cells that face open air.
  const stoneMaterial = new THREE.MeshStandardMaterial({roughness: 0.93, metalness: 0.02, flatShading: true});
  // Fine colour grain on every stone, from its world position: cheap detail without textures.
  stoneMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStoneWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 stoneAt = vec4(transformed, 1.0);\n#ifdef USE_BATCHING\nstoneAt = batchingMatrix * stoneAt;\n#endif\n#ifdef USE_INSTANCING\nstoneAt = instanceMatrix * stoneAt;\n#endif\nvStoneWorld = (modelMatrix * stoneAt).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStoneWorld;
      float stoneHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
      // The stone colour carries a glow level for rare veins in its red
      // channel (veinColor): level × 2 added to a red that never reaches 2.
      .replace('#include <color_fragment>', `
      #ifdef USE_COLOR
        float stoneGlow = floor(vColor.r / 2.0) / 3.0;
        diffuseColor.rgb *= vec3(mod(vColor.r, 2.0), vColor.g, vColor.b);
      #else
        float stoneGlow = 0.0;
      #endif
      vec3 grain = floor(vStoneWorld * 9.0);
      diffuseColor.rgb *= 0.86 + 0.28 * stoneHash(grain) + 0.06 * stoneHash(floor(vStoneWorld * 2.5));`)
      // Rare veins light themselves a little, in their own colour, with a
      // fine sparkle from the grain: readable in the dark, never a lamp.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += stoneGlow * diffuseColor.rgb * (0.28 + 0.9 * step(0.86, stoneHash(floor(vStoneWorld * 14.0))));`);
  };
  const terrain = createTerrain(renderer, scene, stoneMaterial);
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  let built = {version: -1, cell: '', at: -Infinity, world: null, minerals: null};
  // Shadows re-render when the lamps move or the terrain changes, and otherwise
  // every third frame for moving debris and drills.
  renderer.shadowMap.autoUpdate = false;
  let shadowDirty = true, shadowFrame = 0;
  const lastLamp = new THREE.Vector3(Infinity, 0, 0), lastAim = new THREE.Vector3();
  // ?perf shows draw calls, triangles, programs and timings.
  const perf = new URLSearchParams(location.search).has('perf') ? (() => {
    const box = Object.assign(document.createElement('pre'), {className: 'perf'});
    document.body.append(box);
    return {box, frames: 0, render: 0, rebuild: 0, rebuilds: 0, since: performance.now()};
  })() : null;
  function shade(x, y, z) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rebuild(world, around, minerals, options = [1], machine = around) {
    terrain.begin();
    const cells = exposedCells(world, around, drawnReach, true);
    // Large blocks are drawn once, as one stone k times the size, in the
    // colour of their anchor cell; their other cells are skipped.
    // Each group is judged once per rebuild: whole (drawn big, once) or not.
    // A scaled chunk's base block that is not part of a whole large one is
    // drawn the same way, at its own size.
    const groups = new Map(), drawn = new Set();
    const big = (x, y, z) => {
      const f = blockFrame(world.seed, [x, y, z], options);
      for (const [k, anchor] of [[f.k, f.anchor], [f.base, f.baseAnchor]]) {
        if (k <= 1) continue;
        const key = k + ':' + anchor.join();
        if (!groups.has(key)) groups.set(key, cube(anchor, k).every(c => world.solid(...c)));
        if (!groups.get(key)) continue;
        if (drawn.has(key)) return {done: true};
        drawn.add(key);
        return {k, cells: [anchor]};
      }
      return null;
    };
    for (let i = 0; i < cells.length; i += 3) {
      let x = cells[i], y = cells[i + 1], z = cells[i + 2];
      const block = big(x, y, z);
      if (block?.done) continue;
      const k = block?.k ?? 1;
      if (block) [x, y, z] = block.cells[0];
      matrix.makeScale(k, k, k).setPosition(x + k / 2, y + k / 2, z + k / 2);
      // Exposed faces show the block's base mineral once a drill is mounted.
      // Molten rock glows orange whether or not a drill reads minerals.
      // Run-out lava darkens to red-brown as it cools, then sets as grey basalt.
      const heat = world.lavaHeat?.(x, y, z);
      if (heat != null) {
        const g = 0.85 + 0.3 * shade(x, y, z);
        if (heat === 'basalt') color.setRGB(0.42 * g, 0.4 * g, 0.4 * g);
        // The exchanger's water (docs/dig-exchanger.md §5).
        else if (heat === 'water') color.setRGB(0.2 * g, 0.45 * g, 0.85 * g);
        else color.setRGB(veinColor((0.7 + 1.2 * heat) * g, heat > 0.5 ? 3 : heat > 0.15 ? 2 : 1), (0.15 + 0.4 * heat) * g, 0.06 + 0.06 * heat);
        terrain.add(stoneVariant(x, y, z), matrix, color);
        continue;
      }
      const found = minerals ? world.mineralAt(x, y, z) : null;
      const tint = found ? mineralTint(found.base) : [1, 1, 1];
      // Ore set from water and lava: its mineral under a dark basalt mottle.
      const g = (0.82 + 0.36 * shade(x, y, z)) * (found?.ore ? 0.55 + 0.25 * shade(x + 7, y, z) : 1);
      color.setRGB(theme.stone[0] * g * 1.12 * tint[0], theme.stone[1] * g * 1.01 * tint[1], theme.stone[2] * g * 0.86 * tint[2]);
      // In a pure vein every block is the same mineral; its glow is halved so the whole chunk does not blaze.
      const glow = found ? Math.max(veinGlow[found.base] ?? 0, veinGlow[found.companion] ?? 0) : 0;
      // Shelves: up close, every fourth layer of a pure vein is a darker, smooth seam (docs/dig-pure-chunks.md §7).
      const seam = found?.pure && Math.hypot(x + 0.5 - machine[0], y + 0.5 - machine[1], z + 0.5 - machine[2]) <= seamReach &&
        isSeam(world.pureAt([x, y, z]), [x, y, z]);
      if (seam) color.multiplyScalar(0.92);
      if (found) color.r = veinColor(color.r, found.pure ? Math.floor(glow / 2) : glow);
      terrain.add(seam ? 0 : stoneVariant(x, y, z), matrix, color);
    }
    terrain.end();
    shadowDirty = true;
  }

  // The block being drilled is outlined; the edge brightens as the cut nears
  // its end. Slightly larger than the block so it never fights its faces.
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)),
    new THREE.LineBasicMaterial({color: 0xffc46b, transparent: true, fog: false, depthTest: false}));
  // A faint glow inside the edges that grows with the cut.
  outline.add(new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02),
    new THREE.MeshBasicMaterial({color: 0xffb35a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})));
  outline.visible = false;
  outline.renderOrder = 2;
  scene.add(outline);
  const strokeOutlines = [];
  // Weapon lock-on: the same outline in red, one per aim.
  const aimOutlines = [0, 1].map(() => {
    const o = outline.clone();
    o.material = outline.material.clone();
    o.material.color.set(0xff5a4a);
    o.children[0].material = outline.children[0].material.clone();
    o.children[0].material.color.set(0xff3a2a);
    scene.add(o);
    return o;
  });

  // A resonant vein (docs/dig-resonance.md): a gold outline that shows
  // through the rock and pulses, with a light of its own.
  const ringOutline = outline.clone();
  ringOutline.material = outline.material.clone();
  ringOutline.material.color.set(0xffd76a);
  ringOutline.material.depthTest = false;
  ringOutline.children[0].material = outline.children[0].material.clone();
  ringOutline.children[0].material.color.set(0xffc23a);
  ringOutline.children[0].material.depthTest = false;
  ringOutline.renderOrder = 3;
  scene.add(ringOutline);
  const ringLight = new THREE.PointLight(0xffc860, 0, 4, 2);
  scene.add(ringLight);

  // Planted life (docs/dig-life-visible.md): a stem, leaves and a glowing tip
  // over the cell it was planted in, sized by its growth. Shapes are fixed by
  // the seed id; withered once harvested.
  const lifeStem = new THREE.CylinderGeometry(0.03, 0.05, 1, 6);
  const lifeLeaf = new THREE.SphereGeometry(1, 8, 6);
  const lifeTip = new THREE.SphereGeometry(0.08, 10, 8);
  const lives = new Map();
  function lifeOf(id) {
    let g = lives.get(id);
    if (g) return g;
    g = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({color: 0x5fae5a, roughness: 0.7});
    const stem = new THREE.Mesh(lifeStem, green);
    stem.position.y = 0.5;
    g.add(stem);
    const leaves = 3 + Math.floor(roll(0, id + ':leaves') * 3);
    for (let i = 0; i < leaves; i++) {
      const leaf = new THREE.Mesh(lifeLeaf, green);
      const turn = (i / leaves + roll(0, id + ':turn' + i) * 0.2) * Math.PI * 2;
      leaf.scale.set(0.16, 0.03, 0.07);
      leaf.position.set(Math.cos(turn) * 0.14, 0.25 + 0.55 * i / leaves, Math.sin(turn) * 0.14);
      leaf.rotation.set(0, -turn, 0.4);
      g.add(leaf);
    }
    const tip = new THREE.Mesh(lifeTip, new THREE.MeshStandardMaterial({color: 0xbfffa0, emissive: 0x7dff6a, emissiveIntensity: 0.6}));
    tip.position.y = 1.04;
    g.add(tip);
    g.userData = {green, tip, light: new THREE.PointLight(0x9dff7a, 0, 3, 2), lean: (roll(0, id + ':lean') - 0.5) * 0.3};
    g.userData.light.position.y = 1.1;
    g.add(g.userData.light);
    g.rotation.z = g.userData.lean;
    scene.add(g);
    lives.set(id, g);
    return g;
  }
  function showLives(list, now) {
    const seen = new Set();
    for (const p of list ?? []) {
      const g = lifeOf(p.id), {green, tip, light} = g.userData;
      seen.add(p.id);
      g.visible = true;
      g.position.set(p.pos[0] + 0.5, p.pos[1], p.pos[2] + 0.5);
      g.scale.setScalar(0.2 + 0.8 * p.growth);
      green.color.set(p.harvested ? 0x8a7d5a : 0x5fae5a);
      tip.visible = !p.harvested;
      const pulse = p.growth >= 1 && !p.harvested ? 0.5 + 0.5 * Math.sin(now * 2 + g.userData.lean * 20) : 0;
      tip.material.emissiveIntensity = 0.3 + 0.9 * pulse;
      light.intensity = p.growth >= 1 && !p.harvested ? 0.3 + 0.4 * pulse : 0;
    }
    for (const [id, g] of lives) if (!seen.has(id)) g.visible = false;
  }

  // Portals: a shader surface on the opening and a coloured glow.
  const portalMaterial = new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, era: {value: 0}, fade: {value: 1}},
    side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; uniform float era; uniform float fade; varying vec2 vUv;
      void main() {
        vec2 e = vUv * 1.64;
        float dist = pow(max(abs(e.x), abs(e.y)), 2.0);
        float ridge = sin(e.x * (4.0 + era) + era) * 0.25 + 0.1 * sin(e.x * 9.0 + time * 0.6);
        float rim = exp(-8.0 * abs(dist - 2.48)) * 85.0;
        float value = (e.y > ridge ? 30.0 + e.y * 13.0 : 15.0 + 10.0 * sin(e.y * 15.0 + e.x * 3.0 + time)) + rim;
        vec3 tint = era < 0.5 ? vec3(0.75, 1.29, 1.36) : era < 1.5 ? vec3(1.42, 1.03, 0.73) : vec3(0.81, 1.1, 1.53);
        gl_FragColor = vec4(pow(value * tint / 255.0, vec3(2.2)), fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const eraTint = [[0.75 / 1.36, 1.29 / 1.36, 1], [1, 1.03 / 1.42, 0.73 / 1.42], [0.81 / 1.53, 1.1 / 1.53, 1]];
  const portalMeshes = new Map();
  const portalGlow = [new THREE.PointLight(0x9adfd0, 0, 10, 1.5), new THREE.PointLight(0x9adfd0, 0, 10, 1.5)];
  scene.add(...portalGlow);
  // The hull's cut through the nearest portal face it overlaps, if any.
  function showCrossing(world, center, radius) {
    const cut = portalCrossing(world.portals(), center, radius, p => world.portalRadius ? world.portalRadius(p) : p.radius);
    crossing.visible = !!cut;
    if (!cut) return;
    crossing.position.set(...cut.at);
    crossing.quaternion.setFromUnitVectors(zAxis, new THREE.Vector3(...cut.normal));
    crossing.scale.setScalar(cut.r);
    crossRing.material.opacity = 0.5 + 0.4 * cut.depth;
  }
  function showPortals(world, center) {
    const list = world.portals();
    const live = new Set(list);
    for (const [portal, mesh] of portalMeshes) if (!live.has(portal)) { scene.remove(mesh); portalMeshes.delete(portal); }
    for (const portal of list) {
      if (portalMeshes.has(portal)) continue;
      // Each portal has its own fade but shares the clock and era.
      const material = portalMaterial.clone();
      material.uniforms.time = portalMaterial.uniforms.time;
      material.uniforms.era = portalMaterial.uniforms.era;
      material.uniforms.fade = {value: 1};
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(portal.radius * 2, portal.radius * 2), material);
      mesh.position.set(...portal.point);
      // The plane's x and y lie along the opening's sides, its normal the way through.
      const {n, u, v} = portalFrame(portal);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(...v), new THREE.Vector3(...n)));
      scene.add(mesh);
      portalMeshes.set(portal, mesh);
    }
    const near = list.map(p => [p, Math.hypot(...p.point.map((v, i) => v - center[i]))]).sort((a, b) => a[1] - b[1]);
    // Portals past the drawn terrain are hidden; the sensor marker shows where they are.
    for (const [p, distance] of near) {
      const mesh = portalMeshes.get(p);
      mesh.visible = distance <= reach - 1;
      // Portals grow with the machine so it always fits through.
      const scale = world.portalRadius ? world.portalRadius(p) / p.radius : 1;
      mesh.scale.setScalar(scale);
    }
    portalGlow.forEach((light, i) => {
      const p = near[i];
      light.intensity = p && p[1] < Math.min(12, reach - 1) ? 2.4 * Math.min(1, p[0].radius) : 0;
      if (p) light.position.set(...p[0].point);
      // The glow takes the colour the portal surface shows in this era.
      light.color.setRGB(...eraTint[Math.floor(performance.now() / 3000) % 3]);
    });
  }

  // The machine and its drills (outside view), and small moving things.
  // The sphere body is a clear glass shell (docs/dig-sphere-mounts.md §5): almost
  // invisible face-on, a cool tint and fake reflection thickening toward the
  // edge, two window highlights and a faint inner wall on the far side. No
  // white outline. Lit in view space, so the highlights stay put as it turns.
  const glassMaterial = side => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, fog: false,
    uniforms: {back: {value: side === THREE.BackSide ? 1 : 0}},
    vertexShader: `
      varying vec3 vNormal; varying vec3 vView;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float back;
      varying vec3 vNormal; varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormal), v = normalize(vView);
        if (back > 0.5) n = -n;
        float facing = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 4.0);
        vec3 r = reflect(-v, n);
        // A dim room seen in the glass: lighter above, darker below.
        vec3 env = mix(vec3(0.03, 0.05, 0.06), vec3(0.30, 0.55, 0.64), smoothstep(-0.3, 0.9, r.y));
        // Bent light near the edge: a thin cyan-to-amber band, like refraction.
        float band = smoothstep(0.08, 0.22, facing) * (1.0 - smoothstep(0.22, 0.42, facing));
        vec3 tint = mix(vec3(0.35, 0.75, 0.85), vec3(0.95, 0.75, 0.45), 0.5 + 0.5 * n.y);
        vec3 keyDir = normalize(vec3(-0.45, 0.6, 0.66));
        float key = pow(max(dot(r, keyDir), 0.0), 260.0);
        float window = pow(max(dot(r, keyDir), 0.0), 18.0) * 0.22;
        float soft = pow(max(dot(r, normalize(vec3(0.55, -0.35, 0.76))), 0.0), 40.0);
        vec3 colour = env * fresnel + tint * band * 0.32 + vec3(1.0, 0.98, 0.94) * (key * 2.4 + window + soft * 0.35);
        float alpha = clamp(fresnel * 0.5 + band * 0.12 + key + window * 0.6 + soft * 0.3, 0.0, 1.0);
        if (back > 0.5) { colour *= 0.45; alpha *= 0.4; }
        gl_FragColor = vec4(colour, alpha);
      }`});
  const glassGeometry = new THREE.SphereGeometry(1, 64, 32);
  const rim = new THREE.Group();
  const glassBack = new THREE.Mesh(glassGeometry, glassMaterial(THREE.BackSide));
  const glassFront = new THREE.Mesh(glassGeometry, glassMaterial(THREE.FrontSide));
  glassBack.renderOrder = 8;
  glassFront.renderOrder = 9;
  rim.add(glassBack, glassFront);
  // Small lamp heads on their mounts (the light itself is still the lamp upgrade).
  const lampHeadGeometry = new THREE.CylinderGeometry(0.09, 0.13, 0.14, 10).rotateX(Math.PI / 2).translate(0, 0, 0.07);
  const lampHeadMaterial = new THREE.MeshStandardMaterial({color: 0x7d8580, metalness: 0.6, roughness: 0.4, emissive: theme.lamp, emissiveIntensity: 0.6});
  const lampHeads = [];
  // A thruster is a flared nozzle glowing inside; a chain mount a ring.
  const nozzleGeometry = new THREE.CylinderGeometry(0.15, 0.08, 0.2, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.1);
  const nozzleMaterial = new THREE.MeshStandardMaterial({color: 0x5d625f, metalness: 0.7, roughness: 0.35, emissive: 0xff7a2a, emissiveIntensity: 0.35, side: THREE.DoubleSide});
  const chainGeometry = new THREE.TorusGeometry(0.1, 0.03, 6, 16);
  const chainMaterial = new THREE.MeshStandardMaterial({color: 0xa9aea8, metalness: 0.8, roughness: 0.3});
  // The exhaust: a cone along +z from its base, faded additive orange.
  const plumeGeometry = new THREE.ConeGeometry(0.12, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const plumeMaterial = new THREE.MeshBasicMaterial({color: 0xff8a3a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false});
  const plumes = [];
  const headLook = {mount_lamp: {geometry: lampHeadGeometry, material: lampHeadMaterial},
    thruster: {geometry: nozzleGeometry, material: nozzleMaterial}, anchor_chain: {geometry: chainGeometry, material: chainMaterial}};
  // Open at the back and drawn on both sides: from the cockpit the drill is
  // seen from behind, along its axis, and its flat-shaded facets show it turn
  // instead of a flat disc hiding the rock ahead.
  const drillGeometry = new THREE.ConeGeometry(0.24, 0.55, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.275);
  const drillMaterial = new THREE.MeshStandardMaterial({color: theme.drill, metalness: 0.7, roughness: 0.34, emissive: 0x2a2d2a, depthTest: false, side: THREE.DoubleSide, flatShading: true});
  // A faint studio reflection on the machine's metal only; the scene and the rock
  // get none. Made the first time the machine is seen from outside, not at load.
  let machineEnv = null;
  function reflectMachine() {
    machineEnv = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    for (const m of [drillMaterial, brokenMaterial, lampHeadMaterial, nozzleMaterial, chainMaterial]) {
      m.envMap = machineEnv;
      m.envMapIntensity = 0.08;
      m.needsUpdate = true;
    }
  }
  const brokenMaterial = new THREE.MeshStandardMaterial({color: 0x4a3b33, metalness: 0.5, roughness: 0.7, depthTest: false, side: THREE.DoubleSide, flatShading: true});
  const drills = [];
  // Microgravity: a see-through arrow around the machine (off the centre of
  // the view), pointing the field's real direction; drawn over everything, faintly.
  const microArrow = new THREE.Group();
  const arrowLook = new THREE.MeshBasicMaterial({color: 0x8fded7, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, toneMapped: false});
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12).translate(0, 0.25, 0), arrowLook);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 16).translate(0, 0.61, 0), arrowLook);
  microArrow.add(shaft, head);
  microArrow.renderOrder = 20;
  shaft.renderOrder = head.renderOrder = 20;
  microArrow.visible = false;
  scene.add(microArrow);
  const yAxis = new THREE.Vector3(0, 1, 0), fieldDir = new THREE.Vector3();
  // Where the hull crosses a portal's face: the circle the sphere cuts in that
  // plane, drawn as a ring and a faint disc so the part already through shows.
  const crossing = new THREE.Group();
  const crossRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 64),
    new THREE.MeshBasicMaterial({color: 0x9fe8ff, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false}));
  const crossDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({color: 0x9fe8ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false}));
  crossing.add(crossDisc, crossRing);
  crossing.renderOrder = crossRing.renderOrder = crossDisc.renderOrder = 15;
  crossing.visible = false;
  scene.add(crossing);
  const axisNormals = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], zAxis = new THREE.Vector3(0, 0, 1);
  // Flares: two lights and glowing balls, present from the start (no recompile).
  const flareLights = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffe2b0, 0, 16, 1.6);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({color: 0xfff1d0, transparent: true, toneMapped: false}));
    ball.visible = false;
    scene.add(light, ball);
    return {light, ball};
  });
  scene.add(rim);
  // Remote devices on the hull (next/turret.js): a laser turret or missile pod
  // on top, a bomb hatch at the back. Built per kind on first sight, in
  // hull-radius units. Each has a pivot that turns to the aim, an arm that
  // unfolds while mounting, a barrel that recoils, and a glow that blinks
  // while mounting, brightens while aiming and flashes on a shot.
  const weaponMetal = new THREE.MeshStandardMaterial({color: 0x8a948f, metalness: 0.8, roughness: 0.32, emissive: 0x262a28});
  const glowOf = colour => new THREE.MeshBasicMaterial({color: colour, transparent: true, toneMapped: false});
  const additive = colour => new THREE.MeshBasicMaterial({color: colour, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
  const turrets = {};
  function makeTurret(kind) {
    const root = new THREE.Group(), arm = new THREE.Group(), barrel = new THREE.Group(), tip = new THREE.Object3D();
    const glow = glowOf(kind === 'time_bomb' ? 0xff7050 : kind === 'micro_missile' ? 0xffa860 : 0xffe08a);
    const part = (geometry, material, at = [0, 0, 0], parent = barrel) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(...at);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    part(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 14), weaponMetal, [0, 0.04, 0], root);
    if (kind === 'mining_laser') {
      part(new THREE.SphereGeometry(0.1, 12, 8), weaponMetal, [0, 0, 0], arm);
      part(new THREE.CylinderGeometry(0.032, 0.042, 0.46, 10).rotateX(Math.PI / 2), weaponMetal, [0, 0, 0.23]);
      part(new THREE.TorusGeometry(0.04, 0.012, 6, 14), glow, [0, 0, 0.46]);
      tip.position.set(0, 0, 0.48);
    } else if (kind === 'micro_missile') {
      part(new THREE.BoxGeometry(0.26, 0.16, 0.3), weaponMetal, [0, 0, 0.08]);
      for (const [x, y] of [[-0.06, -0.035], [0.06, -0.035], [-0.06, 0.035], [0.06, 0.035]])
        part(new THREE.CircleGeometry(0.03, 10), glow, [x, y, 0.231]);
      tip.position.set(0, 0, 0.26);
    } else {
      part(new THREE.BoxGeometry(0.28, 0.12, 0.22), weaponMetal, [0, 0, 0]);
      part(new THREE.PlaneGeometry(0.18, 0.12).rotateY(Math.PI), glow, [0, 0, -0.111]);
      tip.position.set(0, 0, -0.14);
    }
    barrel.add(tip);
    arm.add(barrel);
    arm.position.y = 0.1;
    root.add(arm);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), additive(0xfff0c0));
    tip.add(muzzle);
    root.visible = false;
    scene.add(root);
    return {root, arm, barrel, tip, glow, muzzle, kind};
  }
  const beam3d = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), additive(0xffe08a));
  const beamCore = new THREE.Mesh(beam3d.geometry, additive(0xffffff));
  const missiles = [0, 1, 2].map(() => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8).rotateX(Math.PI / 2), weaponMetal);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), additive(0xffa050));
    flame.position.z = -0.13;
    flame.material.opacity = 0.9;
    g.add(body, flame);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const bombMeshes = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), weaponMetal));
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glowOf(0xff5040));
    light.position.y = 0.11;
    g.add(light);
    g.visible = false;
    scene.add(g);
    return g;
  });
  scene.add(beam3d, beamCore);
  const missileFrom = new Map();
  const muzzleAt = {weapon: null, dropper: null};
  const aimDummy = new THREE.Object3D();
  const pool = (geometry, material, size) => {
    const mesh = new THREE.InstancedMesh(geometry, material, size);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const debris = pool(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({color: theme.debris, roughness: 0.9, flatShading: true}), 96);
  const crates = pool(new THREE.BoxGeometry(0.5, 0.3, 0.32), new THREE.MeshStandardMaterial({roughness: 0.7}), 64);
  const rings = pool(new THREE.TorusGeometry(0.22, 0.04, 6, 18), new THREE.MeshStandardMaterial({color: theme.items[0], metalness: 0.6, roughness: 0.3}), 64);
  // Drops lying in the dark glow faintly in their own colour, so pieces left
  // beyond the collector's reach can be found and fetched.
  const dropMaterial = new THREE.MeshStandardMaterial({roughness: 0.5, flatShading: true});
  dropMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n      totalEmissiveRadiance += diffuseColor.rgb * 0.55;');
  };
  const pieces = pool(new THREE.OctahedronGeometry(0.11, 0), dropMaterial, 256);
  const drones = pool(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({color: theme.drone, metalness: 0.7, roughness: 0.3, emissive: theme.signal, emissiveIntensity: 0}), 8);
  // Cargo wagons: sealed steel spheres on the machine's path at 90% of the hull,
  // warming in colour as they fill.
  // They trail behind the lamps, so they glow faintly in their own colour.
  const wagonMaterial = new THREE.MeshStandardMaterial({metalness: 0.55, roughness: 0.4});
  wagonMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n      totalEmissiveRadiance += diffuseColor.rgb * 0.35;');
  };
  const wagons = pool(new THREE.SphereGeometry(1, 24, 14), wagonMaterial, 16);
  const hazard = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 10), new THREE.MeshStandardMaterial({emissiveIntensity: 1.6}));
  const contactGlow = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({color: 0xffb46a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  scene.add(hazard, contactGlow);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(64 * 3), 3));
  // Round, small motes that only show where the lamps reach.
  const moteSprite = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d'), grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 16);
    return new THREE.CanvasTexture(c);
  })();
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({color: theme.dust, size: 0.03, map: moteSprite,
    transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending}));
  dust.frustumCulled = false;
  scene.add(dust);
  const updateDust = createDust();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), scale = new THREE.Vector3();

  let lastTime = 0, w = 0, h = 0;
  // Quality: the chosen setting (auto or a tier) and the tier in use.
  const quality = {choice: 'auto', tier: 'medium', slow: [], since: 0, frames: 0, time: 0, last: 0};
  let composer = null, bloom = null;
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return;
    // Rendered at a modest internal resolution: sharp enough, cheap on phones.
    // A floor keeps 1x screens from dropping to half resolution.
    const t = tiers[quality.tier];
    const ratio = Math.max(t.floor, Math.min(window.devicePixelRatio || 1, 2) * t.scale);
    renderer.setPixelRatio(ratio);
    renderer.setSize(cw, ch, false);
    if (composer) {
      composer.setPixelRatio(ratio);
      composer.setSize(cw, ch);
    }
    w = overlay.width = Math.round(cw * ratio);
    h = overlay.height = Math.round(ch * ratio);
    camera.aspect = cw / ch;
  }
  // HDR bloom, made on first use: the scene renders to a half-float target,
  // only light brighter than white blooms (lamp hotspots, lava, portals, the
  // cut), then the output pass tone-maps as the plain renderer would.
  function makeComposer() {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 1);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  function applyTier(tier) {
    const t = tiers[tier], before = tiers[quality.tier];
    quality.tier = tier;
    if (t.bloom && !composer) makeComposer();
    if (t.shadows !== workLamp.castShadow || t.map !== workLamp.shadow.mapSize.x) {
      workLamp.castShadow = t.shadows;
      workLamp.shadow.mapSize.set(t.map, t.map);
      workLamp.shadow.map?.dispose();
      workLamp.shadow.map = null;
      // Shadow use is part of each shader program.
      if (t.shadows !== before.shadows) scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      shadowDirty = true;
    }
    resize();
    Object.assign(quality, {since: 0, frames: 0, time: 0});
  }
  function setQuality(choice) {
    quality.choice = tiers[choice] ? choice : 'auto';
    quality.slow = [];
    applyTier(quality.choice === 'auto' ? 'medium' : quality.choice);
  }
  // Auto quality measures real frame gaps; long gaps (a hidden tab) don't count.
  function measure() {
    const t = performance.now(), gap = (t - quality.last) / 1000;
    quality.last = t;
    if (quality.choice !== 'auto' || !(gap > 0) || gap > 0.25) return;
    quality.since += gap;
    if (quality.since < autoRule.settle) return;
    quality.frames++;
    quality.time += gap;
    if (quality.time < autoRule.window) return;
    const fps = quality.frames / quality.time;
    const tier = nextAutoTier(quality.tier, fps, quality.slow);
    if (tier !== quality.tier) {
      if (tierOrder.indexOf(tier) < tierOrder.indexOf(quality.tier)) quality.slow.push(quality.tier);
      applyTier(tier);
    } else Object.assign(quality, {frames: 0, time: 0});
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  // A lost WebGL context is let go of and, once restored, everything is rebuilt.
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { built.version = -1; shadowDirty = true; });
  // Compile every material once, after the page has loaded and gone idle, so
  // the hull, drills and hazard don't stall the frame they first appear in
  // and loading itself stays quick.
  const warm = () => {
    const hidden = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    renderer.compile(scene, camera);
    for (const o of hidden) o.visible = false;
  };
  (window.requestIdleCallback ?? (f => setTimeout(f, 1500)))(warm, {timeout: 4000});
  // Motion state carried between frames: the camera's pulled-in distance and
  // the drills' orbit and spin, so nothing jumps when targets change.
  const motion = {world: null, back: 0, outside: false, orbit: 0, orbitSpeed: 0.25, spin: 0, spinSpeed: 0, gather: 0, thrust: 0};
  const damp = (from, to, lambda, dt) => THREE.MathUtils.damp(from, to, lambda, dt);
  render.setQuality = setQuality;
  // Where the camera stands now (behind the machine from outside), for screen guides.
  render.eye = () => camera.position.toArray();
  // A world point in normalised screen coordinates, z past 1 when behind.
  const projected = new THREE.Vector3();
  render.project = p => {
    if (view.mode === 'perspective') return projected.set(...p).project(camera).toArray();
    const at = project(p);
    return at ? [at[0] / w * 2 - 1, 1 - at[1] / h * 2, 0.5] : [0, 0, 2];
  };
  // The view in use and its focal length in CSS pixels, for screen guides.
  render.view = () => ({mode: view.mode, focal: Math.min(canvas.clientWidth, canvas.clientHeight) / 2 / Math.tan(Math.min(view.alpha, perspectiveLimit))});
  render.quality = () => ({choice: quality.choice, tier: quality.tier});
  return render;
  function render(s, now) {
    measure();
    // Counted per frame, across every pass of the bloom chain.
    renderer.info.reset();
    const {world, pos: center, yaw, pitch, light, working, chains = [], drones: flying = [], contact, minerals, focus, body} = s;
    const dt = Math.min(0.1, Math.max(0, s.dt ?? 1 / 60));
    const d = forward(yaw, pitch), right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    // The same third-person camera as the 2D view: straight behind, pulled in front of rock.
    // The camera distance eases: quickly in when rock comes between, slowly back
    // out. Cockpit and outside views switch at two thresholds so they don't flicker.
    let pos = center;
    if (motion.world !== world) Object.assign(motion, {world, back: 0, outside: false});
    const lens = s.lens ?? {alpha: alpha0, monitors: false};
    // The nine monitors look out of the hull's centre: the camera comes in.
    const monitors = !!lens.monitors;
    if (body && body.distance > 0) {
      const wall = world.trace(center, ...d.map(n => -n), body.distance + 0.2);
      // A portal behind the machine stops the camera like a wall: it comes in
      // front of the portal instead of seeing the machine through it.
      const portalStop = portalBehind(world.portals(), center, d, body.distance + 0.2, p => world.portalRadius ? world.portalRadius(p) : p.radius);
      const stop = Math.min(wall ? wall.t : Infinity, portalStop);
      // Never so far that the drawn terrain ends before the machine.
      const target = monitors ? 0 : Math.max(0, Math.min(body.distance, maxDrawn - 8, Number.isFinite(stop) ? stop - 0.2 : body.distance));
      motion.back = target < motion.back ? damp(motion.back, target, 25, dt) : damp(motion.back, target, 4, dt);
      motion.outside = motion.outside ? motion.back > body.radius * 1.05 : motion.back > body.radius * 1.3;
    } else motion.outside = false;
    if (monitors) motion.outside = false;
    const outside = motion.outside;
    if (outside) pos = center.map((n, i) => n - d[i] * motion.back);
    // A portal's pull widens the view (up to 8°), eased so it swells and
    // settles rather than jumps. Reduced motion keeps the lens fixed.
    motion.pull = damp(motion.pull ?? 0, s.reduced ? 0 : Math.max(0, Math.min(1, s.portalPull ?? 0)), 3, dt);
    // Zooming out widens the lens (docs/dig-360-view.md): the plain camera up
    // to 60° off the centre of the short side, then the cube through the lens.
    const alpha = Math.min(Math.PI, lens.alpha + pullFov / 2 * Math.PI / 180 * motion.pull);
    view.mode = monitors ? 'monitors' : alpha > perspectiveLimit ? 'lens' : 'perspective';
    view.alpha = alpha;
    view.k = lensK(alpha);
    const f = Math.min(w, h) / 2 / Math.tan(Math.min(alpha, perspectiveLimit));
    camera.fov = 2 * Math.atan(h / 2 / f) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(...pos);
    camera.up.set(...up);
    camera.lookAt(pos[0] + d[0], pos[1] + d[1], pos[2] + d[2]);
    // The microgravity arrow around the machine, not in the middle of the
    // view: 2.2 m ahead, moved out from the line of sight toward the side the
    // field pulls (straight ahead or back: below), on a ring about 0.6 of the
    // way to the short screen edge; it slides gently along the pull.
    const mf = s.micro;
    microArrow.visible = !!mf;
    if (mf) {
      fieldDir.set(...mf.dir).normalize();
      microArrow.quaternion.setFromUnitVectors(yAxis, fieldDir);
      const size = 0.8 + 0.6 * Math.min(1, mf.strength), slide = s.reduced ? 0 : 0.08 * Math.sin(now * 3);
      microArrow.scale.setScalar(size);
      const along = d.reduce((t, v, i) => t + v * fieldDir.getComponent(i), 0);
      let side = d.map((v, i) => fieldDir.getComponent(i) - v * along);
      const n = Math.hypot(...side);
      side = n > 0.2 ? side.map(v => v / n) : up.map(v => -v);
      const ring = 2.2 * Math.tan(camera.fov / 2 * Math.PI / 180) * Math.min(1, camera.aspect) * 0.6;
      microArrow.position.set(...pos.map((v, i) => v + d[i] * 2.2 + side[i] * ring - fieldDir.getComponent(i) * (0.36 * size - slide)));
      arrowLook.opacity = (mf.forming ? 0.5 : 0.38) * (s.reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 3));
    }
    // Hits shake the view: rotation grows with trauma squared, up to about 1.5°.
    // Reduced motion keeps the camera still.
    if (s.trauma > 0 && !s.reduced) {
      const a = 0.026 * s.trauma * s.trauma;
      camera.rotateX(a * Math.sin(now * 37));
      camera.rotateY(a * Math.sin(now * 29 + 1.3));
      camera.rotateZ(a * 0.5 * Math.sin(now * 23 + 2.1));
    }

    // Terrain, rebuilt when cells open, the camera crosses a cell, or the world changes.
    const cell = pos.map(Math.floor).join();
    // Lamps widen what is drawn; the fog thins to match.
    const wantReach = Math.max(baseReach, Math.min(maxReach, s.viewReach ?? baseReach));
    reach = wantReach;
    // Zoomed out, the drawn sphere grows by the camera's distance, so its
    // edge stays past the machine.
    const wantDrawn = drawnRadius(reach, outside ? motion.back : 0);
    if (wantDrawn !== drawnReach) {
      drawnReach = wantDrawn;
      built.cell = '';
    }
    // The fog thins to match, so the edge fades the same at any zoom; the
    // brightness upgrade thins it further.
    // With dust hidden in the settings, the fog is pushed past everything drawn.
    const fog = s.dust === false ? {near: 1e9, far: 1e9 + 1} : dustFog(drawnReach, glowLight(s.glow).fog);
    scene.fog.near = fog.near;
    scene.fog.far = fog.far;
    // Inside a pure vein the dust takes a little (15%) of the mineral's colour.
    let want = s.pure ? fogBase.clone().lerp(fogTint.setRGB(...mineralTint(s.pure).map(v => v * 0.25)), 0.15) : fogBase;
    // Above a planet's ground the sky shows; underground the dark returns.
    const open = s.sky && pos[1] > -1 ? Math.min(1, (pos[1] + 1) / 2) : 0;
    if (s.sky) {
      skyTint.set(skyColors[s.sky] ?? 0x202430);
      // The strange world's sky drifts slowly through its hues.
      if (s.sky === 'strange_world') skyTint.offsetHSL((now / 60) % 1, 0, 0);
    }
    // Repainted when the planet changes, and every half second for the drifting sky.
    if (s.sky && (domeSky !== s.sky || (s.sky === 'strange_world' && now - domeAt > 0.5))) {
      paintDome();
      domeSky = s.sky;
      domeAt = now;
    }
    if (open) want = want.clone().lerp(skyTint, 0.3 * open);
    stars.visible = dome.visible = !!s.sky;
    const fade = 1 - Math.exp(-3 * dt);
    stars.material.opacity += ((open ? 0.85 * open : 0) - stars.material.opacity) * fade;
    dome.material.opacity += (open - dome.material.opacity) * fade;
    stars.position.copy(camera.position);
    dome.position.copy(camera.position);
    // The black hole grows as the machine goes inward; the dust darkens toward it.
    hole.g.visible = !!s.hole;
    if (s.hole) {
      const dir = [0, 0, 0];
      dir[s.hole.axis] = s.hole.sign;
      const size = 3 + 1.2 * s.hole.depth;
      hole.g.position.set(camera.position.x + dir[0] * 44, camera.position.y + dir[1] * 44, camera.position.z + dir[2] * 44);
      hole.disc.lookAt(camera.position);
      hole.lens.lookAt(camera.position);
      hole.g.scale.setScalar(size);
      hole.ring.material.uniforms.time.value = s.reduced ? 0 : now;
      hole.ring.material.uniforms.glow.value = 0.55 + 0.07 * s.hole.depth;
      hole.lens.material.opacity = 0.35 + 0.08 * s.hole.depth;
      want = want.clone().multiplyScalar(Math.max(0.35, 1 - 0.1 * s.hole.depth));
    }
    scene.fog.color.lerp(want, 1 - Math.exp(-2 * dt));
    if ((built.world !== world || built.version !== world.version || built.cell !== cell || built.minerals !== minerals) && now - built.at >= rebuildGap) {
      const t0 = performance.now();
      rebuild(world, pos, minerals, s.blockOptions, center);
      if (perf) { perf.rebuild = Math.max(perf.rebuild, performance.now() - t0); perf.rebuilds++; }
      built = {version: world.version, cell, at: now, world, minerals};
    }

    // The lamp rides on the machine and follows the view; a focusing lamp narrows it and reaches further.
    workLamp.position.set(center[0] + up[0] * 0.3, center[1] + up[1] * 0.3, center[2] + up[2] * 0.3);
    workLamp.target.position.set(...center.map((n, i) => n + d[i] * 4));
    // Brightness upgrade: brighter, further lamps, thinner dust and a fill light.
    const glow = glowLight(s.glow);
    fillLight.intensity = glow.fill * (light[0] * 0.5 + light[2] * 0.5);
    workLamp.intensity = (light[0] * 0.25 + light[1] * 0.25 + light[2] * 0.5) * (focus ? 70 : 42) * glow.intensity;
    workLamp.angle = focus ? 0.5 : 0.75;
    workLamp.distance = (focus ? reach + 14 : reach + 8) + glow.distance;
    // Fitted lamps shine out of their mounts, turning with the orbit, so the
    // lit directions sweep around the machine (docs/dig-sphere-mounts.md §6-4).
    // Cones overlap near the hull, so each lamp dims as more are added
    // (1/√n): the space stays dark beyond them instead of washing out.
    const lampDirs = mountDirections(body?.mounts ?? mountCount(body?.scale ?? 1));
    const lampSlots = (s.pieces ?? []).filter(p => p.kind === 'mount_lamp' && p.slot < lampDirs.length).map(p => p.slot);
    const fixed = lampWorld(maxLamps, right, up, d);
    const sides = fixed.map((v, i) => i < lampSlots.length ? toWorld(orbitAbout(lampDirs[lampSlots[i]], motion.orbit), right, up, d) : v);
    const lit = Math.min(maxLamps, s.sideLamps ?? 0);
    const each = 26 / Math.sqrt(Math.max(1, lit));
    sideLamps.forEach((lamp, i) => {
      lamp.position.copy(workLamp.position);
      lamp.target.position.set(...center.map((n, k) => n + sides[i][k] * 4));
      lamp.intensity = i < lit ? (light[0] * 0.5 + light[2] * 0.5) * each * glow.intensity : 0;
      lamp.distance = reach + 6 + glow.distance;
      lamp.angle = lampSlots.length ? sweepAngle(lit) : lampAngle;
    });

    const m = s.mining;
    outline.visible = false;
    if (m) {
      const pulse = s.reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 9);
      outline.material.opacity = (0.6 + 0.4 * m.progress) * pulse;
      outline.material.color.setHSL(0.1 - 0.07 * m.progress, 1, 0.6 + 0.15 * m.progress);
      outline.children[0].material.opacity = 0.05 + 0.18 * m.progress;
    }
    // One outline per block the stroke takes; they share the main one's material.
    while (strokeOutlines.length < (m?.targets.length ?? 0)) {
      const o = new THREE.LineSegments(outline.geometry, outline.material);
      o.add(new THREE.Mesh(outline.children[0].geometry, outline.children[0].material));
      o.renderOrder = 2;
      scene.add(o);
      strokeOutlines.push(o);
    }
    strokeOutlines.forEach((o, i) => {
      const t = m?.targets[i];
      o.visible = !!t;
      if (!t) return;
      o.scale.setScalar(t.size);
      o.position.set(...t.corner.map(v => v + t.size / 2));
    });
    // The aim glows brighter as the shot nears; a laser hit flares for its beam.
    const aim = s.aims?.[0], hit = (s.strikes ?? []).find(st => st.kind === 'mining_laser');
    if (aim) {
      aimLight.position.set(...aim.corner.map(v => v + aim.size / 2));
      aimLight.intensity = 0.25 + 0.9 * aim.progress;
      aimLight.distance = 1.8 + aim.size;
    } else if (hit) {
      aimLight.position.set(...hit.to);
      aimLight.intensity = 1.4;
      aimLight.distance = 2.6;
    } else aimLight.intensity = 0;
    aimOutlines.forEach((o, i) => {
      const a = s.aims?.[i];
      o.visible = !!a;
      if (!a) return;
      o.scale.setScalar(a.size);
      o.position.set(...a.corner.map(v => v + a.size / 2));
      o.material.opacity = 0.5 + 0.5 * a.progress;
      o.children[0].material.opacity = 0.06 + 0.2 * a.progress;
    });
    ringOutline.visible = !!s.resonance;
    if (s.resonance) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 6);
      ringOutline.position.set(...s.resonance.map(v => v + 0.5));
      ringOutline.scale.setScalar(1.05 + 0.1 * pulse);
      ringOutline.material.opacity = 0.6 + 0.4 * pulse;
      ringOutline.children[0].material.opacity = 0.15 + 0.2 * pulse;
      ringLight.position.copy(ringOutline.position);
    }
    ringLight.intensity = s.resonance ? 0.8 + 0.6 * Math.sin(now * 6) : 0;
    showLives(s.lives, now);
    showPortals(world, center);
    showCrossing(world, center, s.body?.radius ?? 0);
    portalMaterial.uniforms.time.value = now;
    portalMaterial.uniforms.era.value = Math.floor(now / 3) % 3;

    // Contact heat glows and lights the cut.
    // Each cut gives a short pulse of heat light; the drills kick forward with it.
    const cutPulse = Math.exp(-(s.sinceCut ?? Infinity) * 14);
    // In the dark opening the cut glows but barely lights the rock round it,
    // so the lamps coming on one by one still read (light[0] is 1 once lit).
    heatLight.intensity = contact ? (4 * contact.heat + 2.5 * cutPulse) * (0.15 + 0.85 * light[0]) : 0;
    contactGlow.visible = !!contact;
    if (contact) {
      heatLight.position.set(...contact.point);
      contactGlow.position.set(...contact.point);
      contactGlow.scale.setScalar(0.07 + 0.27 * contact.heat);
      contactGlow.material.opacity = 0.35 + 0.65 * contact.heat;
    }

    // Machine and drills from outside; drills orbit off the centre and spin while cutting.
    rim.visible = outside;
    if ((outside || (body?.drills ?? 0) > 0) && !machineEnv) reflectMachine();
    if (outside) {
      rim.position.set(...center);
      rim.scale.setScalar(body.radius);
    }
    // Orbit and spin speeds ease toward their targets and the angles accumulate.
    motion.orbitSpeed = damp(motion.orbitSpeed, working ? 1.2 : 0.25, 4, dt);
    // The drill turns slowly even at rest, fast while cutting.
    motion.spinSpeed = damp(motion.spinSpeed, working ? 19 : s.reduced ? 0 : 3, 6, dt);
    motion.orbit = (motion.orbit + motion.orbitSpeed * dt) % (Math.PI * 2);
    motion.spin = (motion.spin + motion.spinSpeed * dt) % (Math.PI * 2);
    // Drills gather ahead while cutting and spread again after; thrusters
    // burn while the machine moves.
    motion.gather = damp(motion.gather, working && !s.reduced ? 1 : 0, 3, dt);
    motion.thrust = damp(motion.thrust, Math.min(1, s.speed ?? 0), 5, dt);
    // At most twelve drill cones are drawn; the cut counts every drill.
    const drawn = Math.min(12, body?.drills ?? 0);
    while (drills.length < drawn) {
      const m = new THREE.Mesh(drillGeometry, drillMaterial);
      m.castShadow = true;
      scene.add(m);
      drills.push(m);
    }
    // Mount points on the sphere (next/mounts.js), turned with the orbit.
    // Every piece sits on its saved mount; the base drill takes the free
    // mount nearest the front. Chains alone stay fixed to the heading.
    const dirs = mountDirections(body?.mounts ?? mountCount(body?.scale ?? 1));
    const mountAt = (k, still, shape) => {
      const local = still ? dirs[Math.min(k, dirs.length - 1)] : orbitAbout(dirs[Math.min(k, dirs.length - 1)], motion.orbit);
      return toWorld(shape ? shape(local) : local, right, up, d);
    };
    const weaponMounts = {};
    // The dropper swings back for a moment as it lets a bomb go.
    for (const wp of s.weapons ?? []) weaponMounts[wp.slot] = mountAt(wp.slot, false,
      wp.kind === 'time_bomb' && !s.reduced ? v => gatherBack(v, dropSwing(wp.since)) : null);
    const onMounts = (s.pieces ?? []).filter(p => p.slot < dirs.length);
    const taken = new Set([...(s.weapons ?? []).map(wp => wp.slot), ...onMounts.map(p => p.slot)]);
    const drillSlots = [dirs.findIndex((_, i) => !taken.has(i)), ...onMounts.filter(p => p.kind === 'mount_drill').map(p => p.slot)].filter(i => i >= 0);
    drills.forEach((m, k) => {
      // The same 3D drills from the cockpit as from outside (no 2D drill any more).
      m.visible = k < drawn;
      if (!m.visible) return;
      if (outside && k >= drillSlots.length) { m.visible = false; return; }
      if (outside) {
        // On its mount, pointing out of the sphere; it pushes out while cutting.
        const out = mountAt(drillSlots[k], false, v => gatherForward(v, motion.gather * 0.85));
        const kick = s.reduced ? 0 : 0.07 * body.size * cutPulse;
        const base = center.map((n, i) => n + out[i] * (body.radius * 0.92 + kick));
        m.position.set(...base);
        m.lookAt(base[0] + out[0], base[1] + out[1], base[2] + out[2]);
        m.rotateZ(motion.spin);
        m.scale.setScalar(body.size);
        m.material = s.mounted ? drillMaterial : brokenMaterial;
        m.renderOrder = 10;
        return;
      }
      const angle = (k / drawn) * Math.PI * 2 + 0.6 + motion.orbit;
      // From the cockpit the drills turn at the centre of the screen, on the
      // line of sight: one drill sits on it, more ring tightly round it.
      const ring = drawn > 1 ? body.radius * (outside ? 0.62 : 0.16) : 0;
      const kick = s.reduced ? 0 : 0.07 * body.size * cutPulse;
      const drop = 0;
      // The base sits inside the hull so the tip just reaches its surface.
      const base = center.map((n, i) => n + d[i] * (body.radius * 0.45 + kick) - up[i] * drop + (right[i] * Math.cos(angle) + up[i] * Math.sin(angle)) * ring);
      m.position.set(...base);
      m.lookAt(base[0] + d[0], base[1] + d[1], base[2] + d[2]);
      m.rotateZ(motion.spin);
      m.scale.setScalar(body.size * (outside ? 1 : 0.28));
      m.material = s.mounted ? drillMaterial : brokenMaterial;
      // The drills press into the rock they cut, which would hide them: they
      // are drawn over it, inside the see-through hull, in every view.
      m.renderOrder = 10;
    });
    // Lamp heads, thruster nozzles and chain mounts on their mounts, facing out.
    const heads = outside ? onMounts.filter(p => headLook[p.kind]) : [];
    while (lampHeads.length < heads.length) {
      const m = new THREE.Mesh(lampHeadGeometry, lampHeadMaterial);
      scene.add(m);
      lampHeads.push(m);
    }
    lampHeads.forEach((m, k) => {
      const p = heads[k];
      m.visible = !!p;
      if (!p) return;
      const look = headLook[p.kind];
      m.geometry = look.geometry;
      m.material = look.material;
      const out = mountAt(p.slot, p.kind === 'anchor_chain');
      const base = center.map((n, i) => n + out[i] * body.radius * 0.95);
      m.position.set(...base);
      m.lookAt(base[0] + out[0], base[1] + out[1], base[2] + out[2]);
      m.scale.setScalar(body.radius * 0.6);
    });
    // Thruster exhaust: a short additive flame out of each nozzle, streaming
    // back against the heading, longer the faster the machine goes.
    const nozzles = heads.filter(p => p.kind === 'thruster');
    while (plumes.length < nozzles.length) {
      const m = new THREE.Mesh(plumeGeometry, plumeMaterial);
      m.renderOrder = 11;
      scene.add(m);
      plumes.push(m);
    }
    plumes.forEach((m, k) => {
      const p = nozzles[k];
      m.visible = !!p && motion.thrust > 0.05;
      if (!m.visible) return;
      const out = mountAt(p.slot);
      const base = center.map((n, i) => n + out[i] * body.radius * 1.02);
      const flicker = s.reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 37 + k * 2.1);
      m.position.set(...base);
      m.lookAt(base[0] - d[0], base[1] - d[1], base[2] - d[2]);
      m.scale.set(body.radius * 0.45, body.radius * 0.45, body.radius * (0.2 + 0.4 * motion.thrust) * flicker);
    });
    showWeapons(s, center, d, up, right, outside, dt, now, weaponMounts);
    // Flares fly an arc for their flight time, then hang, flicker and fade.
    flareLights.forEach(({light, ball}, i) => {
      const f = s.flares?.at(-1 - i);
      ball.visible = !!f;
      if (!f) { light.intensity = 0; return; }
      const fly = Math.min(1, f.age / 0.6), life = Math.max(0, f.age - 0.6);
      const p = missilePoint(f.from, f.to, fly, up, 0.6);
      const fade = Math.max(0, Math.min(1, (8 - life) / 2));
      const flicker = s.reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 23 + i * 2) * Math.sin(now * 7.1 + i);
      light.position.set(...p);
      ball.position.set(...p);
      light.intensity = (fly < 1 ? 2 : 6) * fade * flicker;
      light.distance = 16;
      ball.material.opacity = fade;
      ball.scale.setScalar(fly < 1 ? 0.7 : 1 + 0.15 * flicker);
    });

    // Hazard, debris, warehouse goods, flung pieces and drones.
    const hz = world.hazard;
    hazard.visible = !!(hz?.kind && !hz.spent);
    if (hazard.visible) {
      hazard.position.set(...hz.point);
      hazard.scale.set(1, hz.kind === 'lava' ? 0.45 : 0.85, 1);
      hazard.material.color.set(hz.kind === 'lava' ? theme.lava : theme.unstable);
      hazard.material.emissive.set(hz.kind === 'lava' ? theme.lava : theme.unstable);
    }
    // Lava lights its surroundings with a short, flickering glow.
    const lava = hazard.visible && hz.kind === 'lava';
    lavaLight.intensity = lava ? 3 * (0.8 + 0.2 * Math.sin(now * 13) * Math.sin(now * 7.3)) : 0;
    if (lava) lavaLight.position.set(...hz.point);
    let n = 0;
    for (const part of world.fragments()) {
      if (n >= 96) break;
      e.set(part.mass, part.mass * 1.7, 0);
      matrix.compose(v3.set(...part.point), q.setFromEuler(e), scale.setScalar(0.6 + part.mass * 0.25));
      debris.setMatrixAt(n++, matrix);
    }
    debris.count = n;
    debris.instanceMatrix.needsUpdate = true;
    let nc = 0, nr = 0;
    for (const {chunk, item} of world.warehouseItems()) {
      const type = identify(item, chunk);
      e.set(0, now * 0.35 + item.id, 0);
      matrix.compose(v3.set(...item.point), q.setFromEuler(e), scale.setScalar(1));
      if (type === 0 && nr < 64 && !item.stored) rings.setMatrixAt(nr++, matrix);
      else if (nc < 64) {
        crates.setMatrixAt(nc, matrix);
        // A single-substance store's goods share one colour: pale for items, cyan for capsules.
        crates.setColorAt(nc++, item.stored ? color.set(chunk.store?.type === 'capsules' ? 0x7fe0ff : 0xd8d2c4) : color.set(theme.items[type]));
      }
    }
    crates.count = nc;
    rings.count = nr;
    crates.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
    if (crates.instanceColor) crates.instanceColor.needsUpdate = true;
    let np = 0;
    const reducedPieces = !!s.reduced;
    for (const {item} of world.ejected()) {
      if (np >= 256) break;
      const tint = item.mineral ? mineralTint(item.mineral) : [1.2, 1.1, 1.4];
      // A slow turn catches the light; reduced motion keeps them still.
      e.set(0, reducedPieces ? 0 : now * 1.2 + np, 0);
      matrix.compose(v3.set(...item.point), q.setFromEuler(e), scale.setScalar(1));
      pieces.setMatrixAt(np, matrix);
      pieces.setColorAt(np++, color.setRGB(0.6 * tint[0], 0.6 * tint[1], 0.6 * tint[2]));
    }
    pieces.count = np;
    pieces.instanceMatrix.needsUpdate = true;
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    drones.count = Math.min(8, flying.length);
    flying.slice(0, 8).forEach((dr, k) => {
      e.set(0, now * 3, 0);
      matrix.compose(v3.set(...dr.point), q.setFromEuler(e), scale.setScalar(1));
      drones.setMatrixAt(k, matrix);
    });
    drones.material.emissiveIntensity = flying.some(dr => dr.blink) ? 1.2 : 0.1;
    drones.instanceMatrix.needsUpdate = true;
    const cars = (s.wagons ?? []).slice(0, 16);
    wagons.count = cars.length;
    cars.forEach((car, k) => {
      matrix.compose(v3.set(...car.point), q.identity(), scale.setScalar(car.radius));
      wagons.setMatrixAt(k, matrix);
      const f = Math.max(0, Math.min(1, car.fill ?? 0)), h = car.heat ?? 0;
      wagons.setColorAt(k, color.setRGB(0.55 + 0.15 * f + 0.4 * h, 0.6 - 0.05 * f - 0.3 * h, 0.58 - 0.2 * f - 0.4 * h));
    });
    wagons.instanceMatrix.needsUpdate = true;
    if (wagons.instanceColor) wagons.instanceColor.needsUpdate = true;

    // Dust drifts in the lamps.
    const motes = updateDust(world, center, Math.min(0.1, now - lastTime));
    lastTime = now;
    const attr = dustGeometry.attributes.position;
    motes.forEach((m, k) => attr.setXYZ(k, ...(m.life > 0 && m.p ? m.p : [0, -9999, 0])));
    attr.needsUpdate = true;
    dust.material.opacity = 0.45 * light[0];
    dust.visible = s.dust !== false;

    const core = workLamp;
    if (core.position.distanceToSquared(lastLamp) > 1e-6 || core.target.position.distanceToSquared(lastAim) > 1e-6) {
      shadowDirty = true;
      lastLamp.copy(core.position);
      lastAim.copy(core.target.position);
    }
    renderer.shadowMap.needsUpdate = shadowDirty || ++shadowFrame % 3 === 0;
    shadowDirty = false;
    const t0 = performance.now();
    if (view.mode !== 'perspective') renderAround();
    else if (tiers[quality.tier].bloom) composer.render(dt);
    else renderer.render(scene, camera);
    drawOverlay(s, now, pos, outside, d, chains, up);
    if (perf) {
      perf.render += performance.now() - t0;
      perf.frames++;
      const span = performance.now() - perf.since;
      if (span > 500) {
        const info = renderer.info;
        perf.box.textContent = 'fps ' + (perf.frames * 1000 / span).toFixed(0) + ' · render ' + (perf.render / perf.frames).toFixed(1) + 'ms\n' +
          'calls ' + info.render.calls + ' · tris ' + info.render.triangles + ' · programs ' + info.programs.length + '\n' +
          'rebuild max ' + perf.rebuild.toFixed(1) + 'ms ×' + perf.rebuilds + ' · ratio ' + renderer.getPixelRatio().toFixed(2) +
          '\nquality ' + quality.choice + ' · ' + quality.tier + ' · terrain ' + terrain.kind + ' ' + terrain.count();
        Object.assign(perf, {frames: 0, render: 0, rebuild: 0, rebuilds: 0, since: performance.now()});
      }
    }
  };

  // Remote devices: mounting, turning to the aim, recoil and flash; the laser
  // beam, missiles in flight and dropped bombs.
  function showWeapons(s, center, d, up, right, outside, dt, now, mounts = {}) {
    // One turret per mount and kind; a turret whose mount emptied hides.
    const fitted = new Map((s.weapons ?? []).filter(wp => wp.kind !== 'flare').map(wp => [wp.slot + ':' + wp.kind, wp]));
    muzzleAt.weapon = muzzleAt.dropper = null;
    const radius = s.body?.radius ?? 0;
    for (const key of new Set([...Object.keys(turrets), ...fitted.keys()])) {
      const wp = fitted.get(key), kind = key.split(':')[1];
      if (wp && !turrets[key]) turrets[key] = makeTurret(kind);
      const t = turrets[key];
      if (!t) continue;
      t.root.visible = !!wp && outside && radius > 0;
      if (!t.root.visible) continue;
      const pose = mountPose(wp.mount);
      const back = kind === 'time_bomb';
      // Weapons on the upper right shoulder, where the camera behind sees them;
      // the hatch low on the back left. It rises out of the hull while mounting.
      const out = (back ? [d, up, right].map((v, k) => v.map(n => n * [-0.75, -0.45, -0.45][k]))
        : [up, right, d].map((v, k) => v.map(n => n * [0.72, 0.62, -0.3][k]))).reduce((a, b) => a.map((n, i) => n + b[i]));
      const len = Math.hypot(...out), dir = mounts[wp.slot] ?? out.map(n => n / len);
      const sink = (1 - pose.rise) * 0.5;
      t.root.position.set(...center.map((n, i) => n + dir[i] * radius * (0.95 - sink)));
      t.root.scale.setScalar(radius * 1.5 * (0.4 + 0.6 * pose.rise));
      // Weapons turn to the aim, or face ahead; the hatch faces back. Mounting spins it in.
      const target = wp.target ?? center.map((n, i) => n + d[i] * 10);
      aimDummy.position.copy(t.root.position);
      aimDummy.up.set(...up);
      aimDummy.lookAt(...(back ? center.map((n, i) => n - d[i] * 10) : target));
      if (!pose.ready && !s.reduced) aimDummy.rotateY((1 - pose.rise) * Math.PI * 1.5);
      if (back) aimDummy.rotateY(Math.PI);
      t.root.quaternion.slerp(aimDummy.quaternion, 1 - Math.exp(-(pose.ready ? 10 : 30) * dt));
      t.arm.rotation.x = back ? 0 : -(1 - pose.unfold) * Math.PI / 2;
      const kick = s.reduced ? 0 : recoil(wp.since);
      t.barrel.position.z = -(back ? -0.03 : 0.08) * kick;
      // Glow: blinking while mounting, dark when broken, rising with the aim.
      t.glow.opacity = wp.broken ? 0.12 : !pose.ready ? (pose.blink ? 1 : 0.25) : 0.55 + 0.45 * (wp.aim ?? 0);
      const fl = flash(wp.since);
      t.muzzle.material.opacity = fl;
      t.muzzle.scale.setScalar(0.6 + 1.6 * fl);
      t.root.updateMatrixWorld();
      const at = new THREE.Vector3();
      t.tip.getWorldPosition(at);
      muzzleAt[back ? 'dropper' : 'weapon'] = [at.x, at.y, at.z];
    }
    // The laser's beam, from the muzzle when seen from outside.
    const hit = (s.strikes ?? []).find(st => st.kind === 'mining_laser');
    const life = hit ? Math.max(0, Math.min(1, (s.age - hit.start) / Math.max(0.01, hit.until - hit.start))) : 1;
    const from = hit && (outside && muzzleAt.weapon ? muzzleAt.weapon : hit.from);
    beam3d.visible = beamCore.visible = !!hit && outside;
    if (beam3d.visible) {
      const length = Math.hypot(...hit.to.map((v, i) => v - from[i]));
      for (const [mesh, width, peak] of [[beam3d, 0.05, 0.8], [beamCore, 0.016, 1]]) {
        mesh.position.set(...from);
        mesh.lookAt(...hit.to);
        mesh.scale.set(width * (1 - 0.5 * life), width * (1 - 0.5 * life), length);
        mesh.material.opacity = peak * (1 - life);
      }
    }
    // Missiles fly an arc from the pod (or the machine) to their target.
    const alive = new Set();
    missiles.forEach((m, i) => {
      const f = s.flights?.[i];
      m.visible = !!f;
      if (!f) return;
      alive.add(f.id);
      if (!missileFrom.has(f.id)) missileFrom.set(f.id, (outside && muzzleAt.weapon) || center.slice());
      const start = missileFrom.get(f.id), lift = 0.25 * Math.hypot(...f.to.map((v, k) => v - start[k]));
      const p = missilePoint(start, f.to, f.t, up, lift), ahead = missilePoint(start, f.to, f.t + 0.05, up, lift);
      m.position.set(...p);
      m.lookAt(...ahead);
      m.scale.setScalar(Math.max(1, radius * 1.6));
      m.children[1].scale.setScalar(s.reduced ? 1 : 0.8 + 0.4 * Math.sin(now * 60));
    });
    for (const id of missileFrom.keys()) if (!alive.has(id)) missileFrom.delete(id);
    // Bombs fall from the hatch and blink faster as the fuse runs out.
    bombMeshes.forEach((g, i) => {
      const b = s.bombs?.[i];
      g.visible = !!b;
      if (!b) return;
      const hatch = muzzleAt.dropper ?? b.point;
      g.position.set(...bombPoint(hatch, b.point, b.since ?? Infinity));
      g.scale.setScalar(Math.max(0.6, s.body?.size ?? 1));
      const blink = s.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(now * (6 + 10 / Math.max(0.3, b.left)));
      g.children[1].material.opacity = 0.3 + 0.7 * blink;
    });
  }

  // The 360° views: the faces that can be seen, about one texel a pixel, then
  // the lens or monitor pass. No bloom here: six faces cost enough on phones.
  function renderAround() {
    camera.updateMatrixWorld();
    cubeRig.position.copy(camera.position);
    cubeRig.quaternion.copy(camera.quaternion);
    cubeRig.updateMatrixWorld(true);
    const short = Math.min(w, h), tier = quality.tier;
    const monitors = view.mode === 'monitors';
    const target = cubeOf(monitors ? faceSize(short / 3, tier) : faceSize(lensPixelsPer90(view.alpha, short), tier));
    const need = monitors ? [true, true, true, true, true, true] : facesNeeded(cornerAngle(view.alpha, w, h));
    for (let i = 0; i < 6; i++) {
      if (!need[i]) continue;
      renderer.setRenderTarget(target, i);
      renderer.render(scene, cubeCams[i]);
    }
    renderer.setRenderTarget(null);
    const u = lensPass.uniforms;
    u.cube.value = target.texture;
    u.size.value.set(w, h);
    u.alpha.value = view.alpha;
    u.k.value = view.k;
    u.monitors.value = monitors ? 1 : 0;
    u.bezel.value = Math.max(1, Math.round(renderer.getPixelRatio() * 1.5));
    u.dust.value.copy(scene.fog.color);
    renderer.render(lensScene, lensCamera);
  }
  // A world point on screen in buffer pixels, or null when it is not shown:
  // through the camera, the wide lens, or the front monitor.
  function project(point) {
    if (view.mode === 'perspective') {
      v3.set(...point).project(camera);
      if (v3.z > 1 || v3.z < -1) return null;
      return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h];
    }
    v3.set(...point).applyMatrix4(camera.matrixWorldInverse);
    if (view.mode === 'lens') {
      const len = v3.length();
      if (len < 1e-6) return null;
      const theta = Math.acos(Math.max(-1, Math.min(1, -v3.z / len))), r = lensRadius(theta, view.alpha);
      if (!Number.isFinite(r)) return null;
      const side = Math.hypot(v3.x, v3.y) || 1, half = Math.min(w, h) / 2;
      return [w / 2 + v3.x / side * r * half, h / 2 - v3.y / side * r * half];
    }
    // The front monitor: the middle pane, its short side 90°.
    if (v3.z > -1e-3) return null;
    const cw = w / 3, ch = h / 3, aspect = cw / ch;
    const sx = v3.x / -v3.z / (aspect >= 1 ? aspect : 1), sy = v3.y / -v3.z / (aspect >= 1 ? 1 : 1 / aspect);
    if (Math.abs(sx) > 1 || Math.abs(sy) > 1) return null;
    return [cw + (sx + 1) / 2 * cw, ch + (1 - sy) / 2 * ch];
  }
  function line(x, y, a, b, colour, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // On the monitors the 2D layer belongs to the front pane: clipped to it.
  function drawOverlay(...args) {
    ctx.clearRect(0, 0, w, h);
    if (view.mode !== 'monitors') return drawLayer(...args);
    ctx.save();
    ctx.beginPath();
    ctx.rect(w / 3, h / 3, w / 3, h / 3);
    ctx.clip();
    drawLayer(...args);
    ctx.restore();
  }
  function drawLayer(s, now, pos, outside, d, chains, up) {
    const {contact, light, working, anchors} = s;
    // The pull also tints the edges of the view in the portal's colour.
    const pull = s.reduced ? Math.max(0, Math.min(1, s.portalPull ?? 0)) : motion.pull;
    if (pull > 0.02) {
      const c = portalGlow[0].color, rgb = [c.r, c.g, c.b].map(v => Math.round(Math.min(1, v) * 255)).join(',');
      const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.55);
      edge.addColorStop(0, 'rgba(' + rgb + ',0)');
      edge.addColorStop(1, 'rgba(' + rgb + ',' + (0.38 * pull).toFixed(3) + ')');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
    }
    const f = Math.min(w, h) * 0.82;
    // Remote devices: a laser beam, a missile's trail and flash, a bomb's
    // blast; pending bombs pulse where they were left.
    const scale = Math.min(w, h) / 400;
    for (const st of s.strikes ?? []) {
      const to = project(st.to);
      if (!to) continue;
      const from = project(st.from) ?? [w / 2, h * 0.82];
      if (st.kind === 'mining_laser') { if (!outside) line(from[0], from[1], to[0], to[1], '#ffe08a', 3 * scale); }
      else {
        ctx.beginPath();
        ctx.arc(to[0], to[1], (st.kind === 'time_bomb' ? 46 : 30) * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,170,90,0.35)';
        ctx.fill();
      }
    }
    // A fading smoke trail behind each missile.
    for (const f of s.flights ?? []) {
      const start = missileFrom.get(f.id);
      if (!start) continue;
      const lift = 0.25 * Math.hypot(...f.to.map((v, k) => v - start[k]));
      let prev = null;
      for (let k = 0; k <= 6; k++) {
        const t = f.t - 0.3 * (1 - k / 6);
        if (t < 0) continue;
        const at = project(missilePoint(start, f.to, t, up, lift));
        if (at && prev) line(prev[0], prev[1], at[0], at[1], 'rgba(220,200,180,' + (0.08 + 0.4 * k / 6).toFixed(2) + ')', (1 + 2 * k / 6) * scale);
        prev = at;
      }
    }
    for (const b of s.bombs ?? []) {
      const at = project(b.point);
      if (!at) continue;
      const pulse = s.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(now * (6 + 10 / Math.max(0.3, b.left)));
      ctx.beginPath();
      ctx.arc(at[0], at[1], 7 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,120,80,' + (0.4 + 0.5 * pulse).toFixed(2) + ')';
      ctx.lineWidth = 2 * scale;
      ctx.stroke();
    }
    if (contact && light[0] > 0) {
      const at = project(contact.point);
      if (at) {
        const [x, y] = at, heat = contact.heat;
        const distance = Math.hypot(...contact.point.map((v, i) => v - pos[i]));
        const size = f * (0.045 + 0.14 * heat) / Math.max(0.25, distance);
        if (!outside) {
          line(w * 0.71, h, x, y, 'rgba(253,106,52,0.28)', 3);
          line(w * 0.71, h, x, y, '#ffce87', 0.85);
        }
        for (let i = 0; i < 6; i++) {
          const life = (now * 2.8 + i / 6) % 1, angle = i * 2.4;
          const sx = x + Math.cos(angle) * life * size * 1.8, sy = y + Math.sin(angle) * life * size * 1.8;
          line(sx, sy, sx + Math.cos(angle) * size * 0.15, sy + Math.sin(angle) * size * 0.15, 'rgba(255,211,139,' + ((1 - life) * heat) + ')');
        }
      }
    }
    if (s.fracture && s.age - s.fracture.at < 0.5) {
      const life = (s.age - s.fracture.at) * 2;
      for (let i = 0; i < 12; i++) {
        const at = project(s.fracture.point.map((v, j) => v + Math.sin(i * 2.4 + j * 7.1) * life * 0.32));
        if (!at) continue;
        ctx.fillStyle = 'rgba(166,139,104,' + (1 - life) + ')';
        ctx.fillRect(...at, i % 3 + 1, i % 2 + 1);
      }
    }
    for (const c of chains) {
      if (c.reach <= 0) continue;
      const tip = project(c.from.map((v, i) => v + (c.to[i] - v) * c.reach));
      const start = outside ? project(c.from) : [w * (c.side > 0 ? 0.82 : 0.18), h];
      if (!tip || !start) continue;
      ctx.setLineDash([2, 1]);
      line(...start, ...tip, '#a9aa9c', 1.6);
      ctx.setLineDash([]);
      ctx.fillStyle = c.reach >= 1 ? '#d4d1bb' : '#7d7d72';
      ctx.beginPath();
      ctx.arc(...tip, c.reach >= 1 ? 2.2 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Event effects (next/fx.js). From inside, the hull is the point just
    // below and ahead of the camera, where picked-up pieces fly to.
    const c = portalGlow[0].color;
    drawFx(ctx, s.fx ?? [], s.age, project, Math.max(2, Math.round(2 * scale)), {
      w, h, cx: w / 2, cy: h / 2, reduced: s.reduced,
      hull: outside ? pos : pos.map((v, i) => v + d[i] * 0.9 - up[i] * 0.3),
      portal: [c.r, c.g, c.b].map(v => Math.min(1, v) * 255),
    });
  }
}

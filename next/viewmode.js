// The 360° view (docs/dig-360-view.md): zoom out widens the lens instead of
// pulling the camera back; past the widest lens the screen splits into nine
// monitors. Pure maths here; view3d.js draws, game.js feeds the gestures.

const deg = Math.PI / 180;
// The default lens: the short side of the screen spans 2 × alpha0, the same
// focal length (0.82 × the short side) the game has always used.
export const alpha0 = Math.atan(0.5 / 0.82);
// Widest lens: the inscribed circle of the short side holds the whole sphere.
export const alphaMax = Math.PI;
// Zoom: below 1 the lens narrows (telephoto); 1 → zoomMax widens the
// lens on a log scale; zooming out further at zoomMax opens the monitors.
export const zoomMax = 6;
// Up to this half-angle the plain perspective camera is used; past it the
// view is drawn from six cube faces through the lens shader.
export const perspectiveLimit = 60 * deg;
// How far past zoomMax a gesture must push (as a factor) to open the monitors.
export const monitorPush = 1.3;

export const clampZoom = (z, floor) => Math.min(zoomMax, Math.max(floor, z));

// Half the angle the short side of the screen spans, for a zoom.
// Below 1 the lens narrows: magnified 1 / zoom at the centre.
export function viewAngle(zoom) {
  if (!(zoom >= 1)) return Math.atan(Math.tan(alpha0) * Math.max(0.01, zoom));
  const t = Math.min(1, Math.log(zoom) / Math.log(zoomMax));
  return alpha0 + (alphaMax - alpha0) * t;
}
// How wide the lens is, 0 at the default and 1 at the full sphere.
export const wideness = zoom => Math.max(0, viewAngle(zoom) - alpha0) / (alphaMax - alpha0);

// The lens: r = tan(θ / k) / tan(α / k), r in units of half the short side.
// k = 1 is the ordinary perspective; it grows past 75° so that α / k stays
// below 90° and the full sphere fits. The view only bends, never jumps.
export const lensK = alpha => Math.max(1, alpha / (75 * deg));
export function lensRadius(theta, alpha) {
  const k = lensK(alpha);
  if (theta / k >= Math.PI / 2 - 1e-4) return Infinity;
  return Math.tan(theta / k) / Math.tan(alpha / k);
}
export function lensAngle(r, alpha) {
  const k = lensK(alpha);
  return k * Math.atan(r * Math.tan(alpha / k));
}
// The widest angle anywhere on a w × h screen (at its corners), at most π.
export const cornerAngle = (alpha, w, h) => Math.min(Math.PI, lensAngle(Math.hypot(w, h) / Math.min(w, h), alpha));

// Cube faces in three.js order (+x, −x, +y, −y, +z, −z), in the camera's own
// frame: −z ahead, +y up, +x right. A face is drawn only when some of it can
// be seen: its nearest direction (54.7° off its centre, at a corner) lies
// inside the widest angle on screen.
const faceAxes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const faceCorner = Math.acos(1 / Math.sqrt(3));
export function facesNeeded(widest) {
  return faceAxes.map(([, , z]) => Math.acos(-z) - faceCorner < widest);
}

// Face resolution: about one texel per screen pixel, in steps, capped by tier.
export const faceSteps = [128, 256, 512, 1024];
export const faceCap = {low: 256, medium: 512, high: 1024};
export function faceSize(pixelsPer90, tier = 'medium') {
  const cap = faceCap[tier] ?? 512;
  return faceSteps.find(s => s >= Math.min(cap, pixelsPer90 * 0.9)) ?? cap;
}
// Pixels a 90° face covers on screen, where the lens magnifies most (its
// centre), for a short side of `short` pixels.
export const lensPixelsPer90 = (alpha, short) => short / 2 / (lensK(alpha) * Math.tan(alpha / lensK(alpha))) * Math.PI / 2;

// The nine monitors, row by row. Six look out of the hull's centre; the
// three corners left over show the system log, the machine's gauges, and
// storage with the menu button. The cross follows a cube's net: up above
// the front, down below, left and right beside it; back takes the top right
// corner like a rear-view mirror.
export const panes = [
  {id: 'chat', label: '시스템'}, {id: 'up', label: '상', dir: [0, 1, 0], up: [0, 0, 1]}, {id: 'back', label: '후', dir: [0, 0, 1], up: [0, 1, 0]},
  {id: 'left', label: '좌', dir: [-1, 0, 0], up: [0, 1, 0]}, {id: 'front', label: '전', dir: [0, 0, -1], up: [0, 1, 0]}, {id: 'right', label: '우', dir: [1, 0, 0], up: [0, 1, 0]},
  {id: 'monitor', label: '기체'}, {id: 'down', label: '하', dir: [0, -1, 0], up: [0, 0, -1]}, {id: 'storage', label: '보관함'},
];
export const cameraPanes = panes.filter(p => p.dir);

// A pane's view: the direction a pixel (sx, sy in −1…1, y up) looks, in the
// camera frame. The short side of the pane spans 90°.
export function paneRay(pane, sx, sy, aspect) {
  const d = pane.dir, u = pane.up;
  const r = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const kx = aspect >= 1 ? aspect : 1, ky = aspect >= 1 ? 1 : 1 / aspect;
  const v = d.map((n, i) => n + r[i] * sx * kx + u[i] * sy * ky);
  const len = Math.hypot(...v);
  return v.map(n => n / len);
}

// The view mode the gestures leave: 'normal' (lens up to its widest) or
// 'monitors'. Zooming out at the widest lens builds up a push; enough of it
// opens the monitors. Any zoom in from the monitors comes back to the widest lens.
export function zoomTo(state, value, floor) {
  if (state.monitors) {
    if (value < state.zoom) return {zoom: zoomMax, monitors: false, push: 1};
    return state;
  }
  if (value > zoomMax && state.zoom >= zoomMax - 1e-6) {
    const push = (state.push ?? 1) * value / zoomMax;
    if (push >= monitorPush) return {zoom: zoomMax, monitors: true, push: 1};
    return {zoom: zoomMax, monitors: false, push};
  }
  return {zoom: clampZoom(value, floor), monitors: false, push: 1};
}
// The view switch: default → 360° → nine monitors → default.
export const viewModes = ['default', 'wide', 'monitors'];
export const viewLabels = {default: '기본', wide: '360°', monitors: '9분할'};
export const modeOf = state => state.monitors ? 'monitors' : state.zoom >= zoomMax - 1e-6 ? 'wide' : 'default';
export function nextMode(state) {
  const next = viewModes[(viewModes.indexOf(modeOf(state)) + 1) % viewModes.length];
  return next === 'monitors' ? {zoom: zoomMax, monitors: true, push: 1}
    : next === 'wide' ? {zoom: zoomMax, monitors: false, push: 1} : {zoom: 1, monitors: false, push: 1};
}

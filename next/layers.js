import { findById } from './finds.js';
// Earth's layers as portal destinations (docs/dig-world-expansion.md §3-2).
// The heap of the accident is the default; research tunes the portal to the
// real Earth beneath it. Each layer has its own mineral table and wears the
// drill faster with its heat. Trial values.
//
// Planets of another universe (docs/dig-exoplanets.md) share the list, with
// `body: 'planet'` and their environment (`lava: false`: no lava, open space instead): `gravity` (downward, stage 2),
// `thrust` and `grip` (how fast the hull takes up its drive; lower slides
// more), `pure` (pure vein chance factor), `micro` (microgravity chance).
const earth = {body: 'earth', thrust: 1, grip: 3, pure: 1, micro: 0.25, gravity: 0, lava: true};
export const layers = {
  dump: {...earth, label: '더미', topic: null, heat: 1, depth: null},
  crust: {...earth, label: '지각', topic: 'portal_tuning', heat: 1, depth: [5, 35]},
  mantle: {...earth, label: '맨틀', topic: 'portal_tuning', heat: 1.5, depth: [35, 2890]},
  // The outer core flows: microgravity almost everywhere (§3-2 흐름).
  core: {...earth, label: '외핵', topic: 'portal_tuning_deep', heat: 3, depth: [2890, 5150], micro: 0.9},
  // The inner core presses: a body grown past `pressure` takes damage (§3-2 압력).
  inner_core: {...earth, label: '내핵', topic: 'portal_tuning_deep', heat: 3, depth: [5150, 6371], pure: 3, pressure: 3},
  iron_world: {...earth, body: 'planet', label: '철 행성', topic: 'portal_tuning_far', heat: 1, depth: null, gravity: 0.6, thrust: 0.75, pure: 2},
  carbon_world: {...earth, body: 'planet', label: '탄소 행성', topic: 'portal_tuning_far', heat: 2, depth: null, gravity: 0.35},
  ice_moon: {...earth, body: 'planet', label: '얼음 위성', topic: 'portal_tuning_far', heat: 1, depth: null, gravity: 0.15, grip: 1.5, lava: false},
  strange_world: {...earth, body: 'planet', label: '미지 물질 행성', topic: 'portal_tuning_far', heat: 1, depth: null, micro: 0.75, unknowns: 4},
  // Where everything gathered (docs/dig-black-hole.md §2): no era, no lava;
  // research shows only after a recast.
  black_hole: {...earth, body: 'void', label: '블랙홀', topic: 'portal_tuning_void', heat: 2, depth: null, lava: false, recasts: 1},
};
export const layerIds = Object.keys(layers);
// Heat wears the drill; the heat-shield study halves the extra (docs/dig-world-expansion.md §3-2).
export const heatShield = 'heat_shield';
export const heatWear = s => {
  const h = layers[s?.layer]?.heat ?? 1;
  return s?.topics?.done?.includes(heatShield) ? 1 + (h - 1) / 2 : h;
};
// Hull damage a second (%) from the inner core's pressure on a body grown past the limit.
// Gentle like the black hole's tide: the body counts with its growth and
// hull upgrades, so the limit sits at ×3 and the damage grows with the square
// over it (×4 about 0.35%/s, ×6 about 1.35%/s), which auto-repair can answer.
export const pressureDamage = (id, scale) => {
  const limit = layers[id]?.pressure;
  return limit && scale > limit ? 0.05 * (scale * scale - limit * limit) : 0;
};
export const validLayer = id => typeof id === 'string' && Object.hasOwn(layers, id);
export const isPlanet = id => layers[id]?.body === 'planet';
// Planets and the black hole keep no era: always "now".
export const timeless = id => !!layers[id] && layers[id].body !== 'earth';
// Unknown materials registered in the find log.
export const unknownsSeen = s => (s?.findLog ?? []).filter(id => findById(id)?.category === 'unknown' && !findById(id).size).length;
// Layers the save may aim at: the heap, and those its research has opened.
// The strange world is found only after meeting enough of its makers' materials.
export const layerOpen = (s, id) => validLayer(id) && (!layers[id].topic || !!s?.topics?.done?.includes(layers[id].topic)) &&
  unknownsSeen(s) >= (layers[id].unknowns ?? 0) && (s?.recast?.count ?? 0) >= (layers[id].recasts ?? 0);
export const layerEnv = id => layers[id] ?? layers.dump;
// Depth shown on arrival, in km, fixed by the world seed.
export const layerDepth = (id, seed) => {
  const d = layers[id]?.depth;
  return d ? Math.round(d[0] + (d[1] - d[0]) * (((seed ?? 0) % 9973) / 9973)) : null;
};

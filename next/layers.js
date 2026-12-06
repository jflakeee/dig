// Earth's layers as portal destinations (docs/dig-world-expansion.md §3-2).
// The heap of the accident is the default; research tunes the portal to the
// real Earth beneath it. Each layer has its own mineral table and wears the
// drill faster with its heat. Trial values.
export const layers = {
  dump: {label: '더미', topic: null, heat: 1, depth: null},
  crust: {label: '지각', topic: 'portal_tuning', heat: 1, depth: [5, 35]},
  mantle: {label: '맨틀', topic: 'portal_tuning', heat: 1.5, depth: [35, 2890]},
  core: {label: '핵', topic: 'portal_tuning_deep', heat: 3, depth: [2890, 6371]},
};
export const layerIds = Object.keys(layers);
export const validLayer = id => typeof id === 'string' && Object.hasOwn(layers, id);
// Layers the save may aim at: the heap, and those its research has opened.
export const layerOpen = (s, id) => validLayer(id) && (!layers[id].topic || !!s?.topics?.done?.includes(layers[id].topic));
// Depth shown on arrival, in km, fixed by the world seed.
export const layerDepth = (id, seed) => {
  const d = layers[id]?.depth;
  return d ? Math.round(d[0] + (d[1] - d[0]) * (((seed ?? 0) % 9973) / 9973)) : null;
};

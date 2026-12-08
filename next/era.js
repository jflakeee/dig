// The portal's era dial (docs/dig-time-travel.md §2): the portal was a time
// machine all along. Earth destinations only; a planet is always "now".
// All numbers are trial values.
export const eras = {
  before: {label: '사고 전'},
  accident: {label: '사고 날'},
  now: {label: '지금'},
  after: {label: '정돈된 미래'},
};
export const eraIds = Object.keys(eras);
export const eraTopic = 'portal_tuning_era';
// The eras the dial offers (the accident day comes with its item rain, stage 2).
export const dialEras = ['before', 'now', 'after'];
export const validEra = e => eraIds.includes(e);
// Before the accident there is no heap yet: the heap's place is still crust.
export const tableLayer = (layer, era) => era === 'before' && layer === 'dump' ? 'crust' : layer;
// Before the accident everyday goods are rare (0.3×) but come whole: an
// intact original sells for twice as much.
export const goodsShare = era => era === 'before' ? 0.3 : 1;
export const intactEra = era => era === 'before';
// The sorted future: pure chunks ×3, warehouses 3% → 9% (taken from open space).
export const pureFactor = era => era === 'after' ? 3 : 1;
export const warehouseShare = era => era === 'after' ? 0.09 : 0.03;

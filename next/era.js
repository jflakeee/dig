// The portal's era dial (docs/dig-time-travel.md §2): the portal was a time
// machine all along. Earth destinations only; a planet is always "now".
// All numbers are trial values.
import { wearReward } from './challenges.js';
export const eras = {
  before: {label: '사고 전'},
  accident: {label: '사고 날'},
  now: {label: '지금'},
  after: {label: '정돈된 미래'},
};
export const eraIds = Object.keys(eras);
export const eraTopic = 'portal_tuning_era';
// The eras the dial offers.
export const dialEras = ['before', 'accident', 'now', 'after'];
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

// History (docs/dig-time-travel.md §4): the four causes of the accident, found
// only in the heap before it. Kept, each changes the present; destroying all
// four tries to stop the accident, and the world folds.
export const causes = {
  proto_coil: {effect: '더미의 생활물품·지구 물건 0.7배'},
  phase_board: {effect: '무작위 포탈 형성 대기 ×0.7'},
  lab_journal: {effect: '기억막 판독마다 조각 1개 추가'},
  spare_cell: {effect: '드릴 마모 0.8배'},
};
export const causeIds = Object.keys(causes);
export const causeChance = 1 / 400;
export const freshHistory = () => ({changes: [], destroyed: [], paradoxes: 0});
export const validHistory = h => !!h && typeof h === 'object' && Object.keys(h).length === 3 &&
  ['changes', 'destroyed'].every(k => Array.isArray(h[k]) && h[k].every(id => causeIds.includes(id)) && new Set(h[k]).size === h[k].length) &&
  !h.changes.some(id => h.destroyed.includes(id)) && Number.isSafeInteger(h.paradoxes) && h.paradoxes >= 0;
export const changed = (s, id) => !!s?.history?.changes?.includes(id);
export const historyTouched = s => !!s?.history && (s.history.changes.length > 0 || s.history.destroyed.length > 0 || s.history.paradoxes > 0);
export const collapseLine = '사고를 막았다. 그러자 포탈을 만든 나도, 그 포탈로 온 나도 없어야 했다. 세계가 접힌다.';
// The kept changes, as numbers.
export const goodsCut = (s, layer) => changed(s, 'proto_coil') && layer === 'dump' ? 0.7 : 1;
export const formScale = s => changed(s, 'phase_board') ? 0.7 : 1;
export const wearScale = s => (changed(s, 'spare_cell') ? 0.8 : 1) * wearReward(s);
// A film read before the accident gives one fragment more; the kept lab
// journal brings that bonus to every era.
export const filmBonus = s => s?.era === 'before' || changed(s, 'lab_journal') ? 1 : 0;

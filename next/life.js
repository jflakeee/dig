// Life creation (docs/dig-creation.md §3). All numbers are trial values.
export const seedElements = {C: 20, H: 20, O: 10, N: 5, P: 2, S: 2};
// Market seconds from planting to fully grown: play time, banked offline time
// and the black hole's dilation all count.
export const growSeconds = 1800;
export const lifeSeeds = 3;     // fully grown seeds for the ending
export const harvestYield = {coal: 5, limestone: 3};
export const maxSeeds = 40;
export const growth = (seed, time) => seed.plantedAt === null ? 0 : Math.max(0, Math.min(1, (time - seed.plantedAt) / growSeconds));
export const grownCount = s => (s?.seeds ?? []).filter(p => growth(p, s.marketTime ?? 0) >= 1).length;
export const stageLabel = g => g >= 1 ? '다 자람' : g >= 0.25 ? '자라는 중' : g > 0 ? '싹' : '심기 전';
// Where it was planted: the world's seed and the cell, so it shows when the
// machine is back in that world (docs/dig-life-visible.md); null before then
// and for seeds planted before v55.
export const validPlace = a => a === null || (!!a && typeof a === 'object' && Object.keys(a).length === 2 &&
  Number.isSafeInteger(a.world) && a.world >= 0 && Array.isArray(a.pos) && a.pos.length === 3 && a.pos.every(Number.isSafeInteger));
export const validSeeds = list => Array.isArray(list) && list.length <= maxSeeds && list.every(p => p && typeof p.id === 'string' && p.id.length <= 80 &&
  (p.plantedAt === null ? p.layer === null && p.harvested === false && p.at === null
    : Number.isFinite(p.plantedAt) && p.plantedAt >= 0 && typeof p.layer === 'string' && typeof p.harvested === 'boolean' && validPlace(p.at)) &&
  Object.keys(p).length === 5) && new Set(list.map(p => p.id)).size === list.length;
// Planted seeds that show in this world.
export const livesHere = (seeds, worldSeed, layer) => (seeds ?? []).filter(p => p.at && p.at.world === worldSeed && p.layer === layer);

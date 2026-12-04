// Crafting from collected minerals and the automatic hull repair.
// Recipes and repair amounts are trial values.
export const craftRecipes = {
  mining_laser: {quartz: 3, copper_ore: 2, graphite: 1},
  micro_missile: {iron: 4, coal: 3, pyrite: 1},
  time_bomb: {coal: 4, pyrite: 2, rock: 4},
  flare: {coal: 3, quartz: 2, pyrite: 1},
};
// The hull mends itself from cargo below this mark, cheapest material first.
export const hullRepairBelow = 95;
export const hullRepairs = [{cost: {rock: 2}, gain: 5}, {cost: {iron: 1}, gain: 10}];
export const owned = (s, id) => id === 'rock' ? s?.rocks ?? 0 : s?.minerals?.[id] ?? 0;
export const affords = (s, cost) => Object.entries(cost).every(([id, n]) => owned(s, id) >= n);
// The repair the cargo can pay for now, or null.
export const hullRepairFor = s => hullRepairs.find(r => affords(s, r.cost)) ?? null;

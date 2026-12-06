import { costScale } from './upgrades.js';
// Crafting from collected minerals and the automatic hull repair.
// Recipes and repair amounts are trial values.
export const craftRecipes = {
  mining_laser: {quartz: 3, copper_ore: 2, graphite: 1},
  micro_missile: {iron: 4, coal: 3, pyrite: 1},
  time_bomb: {coal: 4, pyrite: 2, rock: 4},
  flare: {coal: 3, quartz: 2, pyrite: 1},
  // The former drill and lamp upgrades, at their old base cost.
  mount_drill: {iron: 5, wolframite: 1, rock: 10},
  mount_lamp: {quartz: 2, copper_ore: 2, rock: 6},
  thruster: {iron: 4, coal: 4, graphite: 1},
  anchor_chain: {iron: 3, rock: 4},
};
// Drills and lamps cost more for each one already owned, as the upgrades
// did: the base times the count, and past ten drills 12% more each.
const growing = {mount_drill: false, mount_lamp: true};
export function craftCost(s, kind) {
  const base = craftRecipes[kind];
  if (!base || !(kind in growing)) return base;
  const owned = [...(s?.finds ?? []), ...(s?.mounts ?? [])].filter(p => p?.kind === kind).length;
  const scale = costScale(owned + 1, growing[kind]);
  return Object.fromEntries(Object.entries(base).map(([k, n]) => [k, Math.ceil(n * scale)]));
}
// The hull mends itself from cargo below this mark, cheapest material first.
export const hullRepairBelow = 95;
export const hullRepairs = [{cost: {rock: 2}, gain: 5}, {cost: {iron: 1}, gain: 10}];
// What the hold carries, and what can be spent: the hold and the sorting
// portal's store together (next/vault.js).
export const held = (s, id) => id === 'rock' ? s?.rocks ?? 0 : s?.minerals?.[id] ?? 0;
export const owned = (s, id) => held(s, id) + (s?.vault?.minerals?.[id] ?? 0);
export const affords = (s, cost) => Object.entries(cost).every(([id, n]) => owned(s, id) >= n);
// The repair the cargo can pay for now, or null.
export const hullRepairFor = s => hullRepairs.find(r => affords(s, r.cost)) ?? null;

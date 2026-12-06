// Recasting: an economic reset the player chooses (docs/dig-recast.md).
// Upgrades, minerals, credits and wagons go; the echo stays, a lasting cut
// boost from every block ever mined. Trial values.
import { upgradeCost, echoStep } from './upgrades.js';
import { wagonCost } from './train.js';
// 60,000: a player buying every upgrade at once reaches it at about 25
// game minutes (measured 2026-12-06), so most players near 30-45 (docs/dig-recast.md §3).
export const echoBlocks = 60000;
export const freshRecast = () => ({count: 0, echo: 0, mined: 0});
// Blocks mined over every cast, this one included.
export const minedTotal = s => (s?.recast?.mined ?? 0) + (s?.blocksMined ?? 0);
export const echoFor = mined => Math.floor(Math.sqrt(mined / echoBlocks));
export const echoTotal = s => echoFor(minedTotal(s));
export const echoGain = s => Math.max(0, echoTotal(s) - (s?.recast?.echo ?? 0));
// Blocks still to mine for the next echo beyond the total.
export const blocksToNextEcho = s => echoBlocks * (echoTotal(s) + 1) ** 2 - minedTotal(s);
export const echoBoostOf = echo => 1 + echoStep * echo;
// Starting kit after a recast with `echo` in total: the minerals for bore and
// body up to min(2·echo, 10) levels each, and one wagon.
export function recastKit(echo) {
  const kit = {}, add = cost => { for (const [k, n] of Object.entries(cost)) kit[k] = (kit[k] ?? 0) + n; };
  const levels = Math.min(2 * echo, 10);
  for (const id of ['bore', 'body'])
    for (let l = 0; l < levels; l++) add(upgradeCost({upgrades: {[id]: l}}, id));
  if (echo > 0) add(wagonCost);
  return kit;
}
export const validRecast = r => !!r && typeof r === 'object' && Object.keys(r).length === 3 &&
  ['count', 'echo', 'mined'].every(k => Number.isSafeInteger(r[k]) && r[k] >= 0);

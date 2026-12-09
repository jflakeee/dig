// Activity energy (docs/dig-4d-activity-energy-recovery-detail-20261125.md).
// A capped buffer for active work: heating, analysis, research, decomposing,
// building a portal. Driving, lights, sensors, the drill's advance and the
// emergency laser never draw on it, so an empty buffer never strands the
// machine. Breaking rock recovers it: drilling breaks blocks to dust
// (+0.5 a block), the laser breaks a block down whole (+2). Trial values.
import { picked, bigBattery } from './echo-tree.js';
export const energyCap = 100;
// The cap with the echo tree's big battery (docs/dig-echo-tree.md).
export const energyCapOf = s => picked(s, 'big_battery') ? bigBattery : energyCap;
export const energyCost = {'fire-ceramic': 10, research: 15, automate: 20, decompose: 5, 'build-portal': 50, maintain: 5};
// Blocks broken from afar (remote devices) and loose lumps crumbling give
// their dust too, like a drilled block.
export const energyGain = {drill: 0.5, laser: 2, strike: 0.5, crumble: 0.5};
// Automatic spending (remote devices, automations) leaves this much, so the
// buffer recovers and the player's own actions stay possible.
export const autoReserve = 20;
// The reserve is a per-device setting: 0, 20, 40 or 60.
export const reserveChoices = [0, 20, 40, 60];
export const spare = (energy, cost, reserve = autoReserve) => (energy ?? energyCap) - cost >= reserve;
// Gains past the cap are lost; the stored value stays a multiple of 0.5.
export const addEnergy = (s, n) => { s.energy = Math.min(energyCapOf(s), Math.round(((s.energy ?? energyCap) + n) * 2) / 2); };
export const validEnergy = (e, cap = energyCap) => Number.isFinite(e) && e >= 0 && e <= cap && Number.isInteger(e * 2);

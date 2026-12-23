// How many far chunks are kept (settings, world.js setKeep): steps of the
// chunks the screen can show at its widest, within the device's memory.
import { chunksShown, keptMax } from './world.js';

// 0 resets far chunks; 1, 2, 4 keep that many screens' worth.
export const keepSteps = [0, 1, 2, 4];
// Chunks one gigabyte of device memory may keep. A dug chunk's open cells
// take up to about half a megabyte in memory and 5.5 KB in the save, so 64
// a gigabyte stays well inside both.
export const chunksPerGigabyte = 64;
// The save (localStorage, about 5 MB) holds at most this many kept chunks.
export const keptSaveMax = 512;
// Memory assumed where the browser does not tell (navigator.deviceMemory is
// Chromium only, and rounded down to at most 8).
export const assumedGigabytes = 4;

// Chunks kept at `step` for a screen whose widest view spans `widest` (half
// the cells along each world axis) on a device with `gigabytes` of memory.
export function keptCapFor(step, widest, gigabytes) {
  if (!step) return 0;
  const screen = Array.isArray(widest) && widest.length === 3 ? chunksShown(widest) : 27;
  const memory = Math.floor((Number.isFinite(gigabytes) && gigabytes > 0 ? gigabytes : assumedGigabytes) * chunksPerGigabyte);
  return Math.max(1, Math.min(screen * step, memory, keptSaveMax, keptMax));
}

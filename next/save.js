import { maxCut } from './blocks.js';
import { yieldAt, pureStore, storedPiece } from './pure.js';
import { roll } from './roll.js';
import { cellOwner, keptMax, savedAir, seenYield } from './world.js';
import { mineralIds, variants, defaultVariant, rockVariantAt, mineralPiece } from './minerals.js';
import { elementSymbols } from './elements.js';
import { blockDiscovery, capsuleGuarantee, capsuleElement, specimenById, specimenUnits, specimenPiece, captureSeconds, capsuleForms } from './specimens.js';
import { findById, findPiece } from './finds.js';
import { sizeOf, baseOf, sized } from './tiers.js';
import { decompose, decompositionFee } from './composition.js';
import { marketCycle, sellQuote, marketStock, auctionEstimate, auctionOutcome, auctionSeconds, lotById, lotsFor, minimumBid, cycleSeconds as cycleSecondsOf, volumeFactor } from './trade.js';
import { slotOf, mountSeconds, working, fitted, freeMount, fitMounts } from './equipment.js';
import { devices } from './devices.js';
import { freshLayout, validLayout } from './layout.js';
import { studies, fragments } from './research.js';
import { selfParts, nextPart } from './self.js';
import { chooseEnding, endingCounters, counterFor, endingById, eternalDeaths } from './endings.js';
import { trainLength, capacity, load, wagonCost, wagonRoom, safeLength, wagonClearance, wagonLoad } from './train.js';
import { craftRecipes, craftCost, affords, hullRepairFor } from './craft.js';
import { upgrades, upgradeCost, validUpgrades, collectorRange, cellsPerStroke, upgradeLimit, exchangerBatch, linkSeconds, lossFloor, feeCut, fittedCount, drillCount, stageYield, stageOf, stageFor } from './upgrades.js';
import { maxLamps } from './lamps.js';
import { seedElements, harvestYield, growth, grownCount, lifeSeeds, validSeeds, maxSeeds } from './life.js';
import { freshUniverse, validUniverse, lawsOf, lawOffer, pickCount, universeSale, keptOk, universeLeft, laws, raiseMax } from './universe.js';
import { validDeepest, isVoid, voidDepth, timeScale, capsuleChance, horizon, singularity, validReached, bounceCondition } from './void.js';
import { layers, validLayer, layerOpen, isPlanet, timeless, heatWear } from './layers.js';
import { beyondKinds, inferBeyond, looseLumps, shellYield, surfaceFinds, oreYield, rainPiece, rainMax } from './beyond.js';
import { lavaCore } from './chunk-terrain.js';
import { yieldKey, downscale, upscale, downCell } from './rescale.js';
// A stage's cells are other cells than the last stage's: their work keys say so.
const stageTag = w => w?.stage ? '~' + w.stage : '';
import { validEra, eraTopic, dialEras, goodsShare, intactEra, tableLayer, causeIds, causeChance, freshHistory, validHistory, goodsCut, wearScale, filmBonus } from './era.js';
import { freshVault, validVault, routes, inVault, vaultFee } from './vault.js';
import { freshResonance, validResonance, resonanceSecondsOf, resonanceGap, resonanceNear, resonanceFar, lumpSize, lumpMineral, resonantNow } from './resonance.js';
import { freshRecast, validRecast, echoTotal, echoGain, recastKit } from './recast.js';
import { freshChallenge, validChallenge, challengeIds, banned, researchCost } from './challenges.js';
import { picked, treeOpen, validTree, trimTree, seedMoney, priceBonus, studyTime } from './echo-tree.js';
import { automations, fresh as freshAutomation, validAutomation, repairThresholds, defaultRepairBelow } from './automation.js';
import { winChance, maxPieces, baseValue, validMultiple, validGambleLog } from './gamble.js';
import { valueOf } from './trade.js';
import { fresh as freshInsight, validInsight, addTrace, traceKey, urgentRatio } from './insight.js';
import { portalCost, researchProgress } from './portal.js';
import { energyCap, energyCapOf, energyCost, energyGain, addEnergy, validEnergy } from './energy.js';
import { topics, freshTopics, validTopics, studied, ceramicRocks, maintainCost, maintainGain, topicShown, exchangerTopics } from './research.js';
export { ceramicRocks };
import { parts, partsOf, partsEach, partPiece, mechanical, shardsPerCeramic, plateHull, partsPerMaintain, validParts, partCount, takeParts } from './parts.js';
export const rocksPerCeramic = 3;
export const ceramicPerRepair = 1;
// A drill whose maximum has worn to 0 is rebuilt to 100% by repair, at this price.
export const rebuildCeramic = 3;
export const repairCost = s => (s?.drillMax ?? 100) <= 0 ? rebuildCeramic : ceramicPerRepair;
export const fabricationMs = 3000;
export const saveKey = 'dig-unified-v1';
export const saveVersion = 56;
const removedKinds = ['drill_head', 'aux_drill', 'focus_lamp', 'chain_winder', 'gravity_array', 'cargo_coupler', 'buffer_gripper', 'seal_cartridge'];
// migrations[n] turns a version-n save into version n + 1. Add one entry per
// schema change and bump saveVersion; readSave applies them in order.
export const migrations = {
  1: s => ({
    ...s,
    // Legacy saves only establish the quantities still on board.
    discoveries: Array.isArray(s.cargo) ? s.cargo.flatMap((count, item) => count > 0 ? [{item, count}] : []) : [],
  }),
  // Rocks stay in `rocks`; the other 15 catalog minerals start at zero.
  2: s => ({...s, minerals: {}, mineralLog: s.rocks > 0 || s.front ? ['rock'] : [], blocksMined: 0}),
  // Every existing piece counts as its mineral's first sub-species.
  3: s => ({...s, variants: {}}),
  // Element inventory by symbol and the order each element was first recovered.
  4: s => ({...s, elements: {}, elementLog: []}),
  // Specimen and capsule pieces, kinds first found, sensitive finds awaiting
  // capture and the run of capsules that held registered elements.
  5: s => ({...s, specimens: [], specimenLog: [], captures: [], capsuleMisses: 0}),
  // Equipment, unknown materials and everyday items, and the kinds first found.
  // `clockLog` keeps the minute each recovered desk clock stopped at.
  6: s => ({...s, finds: [], findLog: [], clockLog: []}),
  // Elements become grams (one former unit counts as one gram) and the
  // decomposer counts its runs, which fix each run's loss.
  7: s => ({...s, decomposeCount: 0}),
  // Drone trade: credits, a market seed and game-time market clock, auctions in escrow.
  8: s => ({...s, ...tradeStart()}),
  // Fitted equipment by slot.
  9: s => ({...s, equipment: {}}),
  // Analysed unknown kinds, the analysis in progress and read memory fragments.
  10: s => ({...s, research: [], researchJob: null, memoryLog: []}),
  // Parts of the machine's own body found so far, in order; each restores memory.
  11: s => ({...s, selfParts: []}),
  // How often the player researched, fitted equipment and repaired, and the
  // ending fixed from those counts once the last memory returns.
  12: s => ({...s, actions: {research: 0, equip: 0, repair: 0}, ending: null}),
  // Cargo wagons, the next wagon id and mineral pieces left behind for want of room.
  13: s => ({...s, wagons: [], wagonCount: 0, leftBehind: 0}),
  // Bids on lots other machines list; their credits stay reserved until the lot closes.
  14: s => ({...s, bids: []}),
  // Endings seen across runs, and how many times memory was let go for a new run.
  15: s => ({...s, endingsSeen: s.ending ? [s.ending] : [], cycles: 0}),
  16: s => ({...s, upgrades: {body: 0, wagon: 0, drills: 0, bore: 0}, automation: freshAutomation(), gambleCount: 0, gambleLog: []}),
  17: s => ({...s, insight: freshInsight(), portalBuilt: false}),
  18: s => ({...s, energy: energyCap}),
  19: s => ({...s, topics: freshTopics()}),
  20: s => ({...s, parts: {}}),
  21: s => ({...s, keep: []}),
  22: s => ({...s, drillMax: 100, repairCount: 0}),
  23: s => ({...s, upgrades: {...s.upgrades, collector: 0}}),
  24: s => ({...s, upgrades: {...s.upgrades, reach: 0}}),
  25: s => ({...s, upgrades: {...s.upgrades, lamps: 0}}),
  26: s => ({...s, drillLayout: freshLayout()}),
  // Equipment that was not fitted straight onto the machine left the game:
  // its pieces, logs and keep marks go, and open bids are released.
  27: s => {
    const gone = p => removedKinds.includes(p?.kind);
    return {...s, finds: s.finds.filter(p => !gone(p)), specimens: s.specimens.filter(p => !gone(p)),
      auctions: (s.auctions ?? []).filter(a => !gone(a.piece)), bids: [],
      equipment: Object.fromEntries(Object.entries(s.equipment ?? {}).filter(([, p]) => !gone(p))),
      findLog: s.findLog.filter(k => !removedKinds.includes(k)),
      keep: (s.keep ?? []).filter(k => !removedKinds.some(r => k.endsWith(':' + r)))};
  },  // The repair automation's threshold, chosen in the menu.
  28: s => ({...s, repairBelow: defaultRepairBelow}),
  // The lamps upgrade stops once every direction is lit.
  29: s => ({...s, upgrades: {...s.upgrades, lamps: Math.min(maxLamps, s.upgrades.lamps)}}),
  // Minerals sold in the current market cycle, for the volume price drop.
  30: s => ({...s, sold: {cycle: -1, counts: {}}}),
  // Single-substance chunks seen, for the discovery book: 'm:', 'f:' or 'c:' and the substance.
  31: s => ({...s, pureLog: []}),
  // The lamp brightness upgrade.
  32: s => ({...s, upgrades: {...s.upgrades, glow: 0}}),
  // Remote devices move from one slot per kind to the sphere's mounts
  // (docs/dig-sphere-mounts.md): weapon and flare from the front, the
  // dropper on the back mount.
  33: s => {
    const {equipment = {}, ...rest} = s, out = fitMounts({...rest, mounts: [], finds: [...s.finds]});
    for (const slot of ['weapon', 'flare', 'dropper']) {
      const p = equipment[slot];
      if (!p) continue;
      const at = freeMount(out.mounts, p.kind);
      if (at >= 0) out.mounts[at] = p;
      else { const {readyAt, ...kept} = p; out.finds.push(kept); }
    }
    return out;
  },
  // The drill and lamp upgrades become pieces on the mounts, and the two
  // automatic chains become two chain pieces (docs/dig-sphere-mounts.md §4):
  // the cut, the view and the hold stay as they were. No room: storage.
  34: s => {
    const {drills = 0, lamps = 0, ...kept} = s.upgrades;
    const out = fitMounts({...s, upgrades: kept, finds: [...s.finds], mounts: [...s.mounts]});
    const count = n => Number.isInteger(n) && n > 0 ? Math.min(n, 64) : 0;
    const made = [...Array(count(drills)).fill('mount_drill'), ...Array(count(lamps)).fill('mount_lamp'), ...(s.front ? ['anchor_chain', 'anchor_chain'] : [])];
    made.forEach((kind, i) => {
      const piece = {id: 'v35-' + i, kind, variant: 'standard', durability: 100};
      const at = freeMount(out.mounts, kind);
      if (at >= 0) out.mounts[at] = piece;
      else out.finds.push(piece);
    });
    return out;
  },
  // Recasting (docs/dig-recast.md): the echo and the blocks of earlier casts.
  35: s => ({...s, recast: freshRecast()}),
  // Resonant veins: the next window, the open one and how many were caught.
  36: s => ({...s, resonance: {...freshResonance(), nextAt: (s.marketTime ?? 0) + 90}}),
  // Portal destinations (docs/dig-world-expansion.md §3-2): the world so far is the heap.
  37: s => ({...s, layer: 'dump', portalTarget: 'dump'}),
  // The sorting portal's store (docs/dig-world-expansion.md §4).
  38: s => ({...s, vault: freshVault()}),
  // The terrain beyond a portal sets its pull (docs/dig-portal-gravity-lava.md §5):
  // older portals kept only a strength, so the terrain is read back from it.
  39: s => ({...s, arrivalBeyond: inferBeyond(s.arrivalStrength ?? 2.8),
    session: s.session?.world ? {...s.session, world: {...s.session.world, chunks: s.session.world.chunks.map(c =>
      Array.isArray(c?.faces) ? {...c, faces: c.faces.map(f => f && f.beyond === undefined ? {...f, beyond: inferBeyond(f.strength)} : f)} : c)}}
      : s.session}),
  // Planets of another universe join the destinations (docs/dig-exoplanets.md §8): values only.
  40: s => ({...s}),
  // The exchanger's aperture and link (docs/dig-exchanger.md §2).
  41: s => ({...s, upgrades: {...s.upgrades, exchanger_size: 0, exchanger_link: 0}, link: null}),
  // Water and lava kept through the exchanger (docs/dig-exchanger.md §4-5).
  42: s => ({...s, fluids: freshFluids()}),
  // Water cells and ore blocks on chunks (docs/dig-exchanger.md §5-6): values only.
  43: s => ({...s}),
  // The portal's era dial (docs/dig-time-travel.md §6): everything so far was "now".
  44: s => ({...s, era: 'now', portalEra: 'now'}),
  // The accident day's item rain counted on the arrival chunk (docs/dig-time-travel.md §3): values only.
  45: s => ({...s}),
  // Changed history (docs/dig-time-travel.md §4).
  46: s => ({...s, history: freshHistory()}),
  // The black hole joins the destinations, its session depth on the world (docs/dig-black-hole.md §6): values only.
  47: s => ({...s}),
  // Reaching the singularity (docs/dig-black-hole.md §5).
  48: s => ({...s, voidReached: 0}),
  // Deaths counted for eternal life (docs/dig-creation.md §2).
  49: s => ({...s, deaths: 0}),
  // Life seeds, made, planted and grown (docs/dig-creation.md §3).
  50: s => ({...s, seeds: []}),
  // New worlds made from the singularity (docs/dig-creation.md §4).
  51: s => ({...s, universe: freshUniverse()}),
  // The echo tree (docs/dig-echo-tree.md §5): no branch picked yet.
  52: s => ({...s, recast: {...s.recast, tree: []}}),
  // Constraint challenges (docs/dig-challenges.md §3): none run or done.
  53: s => ({...s, challenge: freshChallenge()}),
  // Planted life shows in its own world (docs/dig-life-visible.md §3).
  54: s => ({...s, seeds: (s.seeds ?? []).map(p => ({...p, at: null}))}),
  // Studies kept through new worlds with the universe currency (docs/dig-creation.md §4-4).
  55: s => ({...s, universe: {...s.universe, kept: [], raised: {}, rerolls: 0}}),
};
// Fluids held through the exchanger: units, each at most `fluidCap`.
export const fluidCap = 500;
export const freshFluids = () => ({water: 0, lava: 0});
const validFluids = f => !!f && typeof f === 'object' && Object.keys(f).length === 2 &&
  ['water', 'lava'].every(k => Number.isSafeInteger(f[k]) && f[k] >= 0 && f[k] <= fluidCap);
// A fitted exchanger swallows what the drills touch (docs/dig-exchanger.md §4).
export const swallowing = s => studied(s, 'exchanger_drill') && fittedCount(s, 'exchanger') > 0;
// On a planet the drone reaches the market of another universe: its own
// traders and quotes (docs/dig-exoplanets.md §6). Auctions keep the usual seed.
export const sellSeed = s => isPlanet(s?.layer) && s.transited
  ? (s.marketSeed ^ Math.floor(roll(s.marketSeed, 'market:' + s.layer) * 0x100000000)) >>> 0 : s.marketSeed;
export const reservedCredits = s => (s.bids ?? []).reduce((n, b) => n + b.amount, 0);
// A lot closes once the market clock passes the end of its cycle: a bid at or
// above the other bidders' ceiling wins and pays, otherwise the reserve is released.
function settleBids(s) {
  for (const bid of s.bids.filter(b => s.marketTime >= (lotById(s.marketSeed, b.lot)?.endsAt ?? 0))) {
    const lot = lotById(s.marketSeed, bid.lot);
    if (lot && bid.amount >= lot.rival) {
      s.credits -= bid.amount;
      addSpecimen(s, lot.piece);
      s.insight.trades++;
      logTrade(s, 'won:' + bid.lot + ':' + bid.amount);
    } else logTrade(s, 'outbid:' + bid.lot);
  }
  s.bids = s.bids.filter(b => s.marketTime < (lotById(s.marketSeed, b.lot)?.endsAt ?? 0));
}
// Flings a piece out of the machine into the chunk where it was mined, away
// from the hull and upward, at a speed fixed by the block. It stays in that
// chunk's saved state until collected or until the chunk collapses.
// Operations that break blocks from a distance (docs/dig-survivor-loop.md §2).
export const remoteTypes = new Set(['strike', 'crumble']);
// A piece left where it was mined: flung from a full machine, or simply
// dropped beyond the collector's reach (it settles in place).
function eject(session, where, id, what, fling = true) {
  const state = where && session?.world?.chunks?.find(c => c.x === where.chunk[0] && c.y === where.chunk[1] &&
    c.z === where.chunk[2] && (c.epoch ?? 0) === where.epoch);
  if (!state) return;
  const point = where.cell.map(v => v + 0.5);
  const away = point.map((v, i) => v - session.pos[i]);
  const length = Math.hypot(...away) || 1;
  const speed = fling ? away.map((v, i) => v / length * 1.6 + (roll(where.seed, id + ':eject' + i) - 0.5) * 0.8 + (i === 1 ? 0.8 : 0)) : [0, 0, 0];
  state.ejected ??= [];
  state.ejected.push({id, point, speed, cooldown: fling ? 0.8 : 0, ...what});
}
function validEjected(e) {
  return e && typeof e.id === 'string' && e.id.length <= 120 && vector(e.point) && vector(e.speed) &&
    (e.cooldown === undefined || (Number.isFinite(e.cooldown) && e.cooldown >= 0)) &&
    (e.count === undefined || (Number.isSafeInteger(e.count) && e.count > 1 && !e.piece)) &&
    (e.piece ? (validPiece(e.piece) || validFind(e.piece)) && e.mineral === undefined
      : variants[e.mineral]?.some(v => v[0] === e.variant));
}
// Losing wagons loses the cargo that no longer fits: rocks go first, then
// minerals in catalog order, each from its default sub-species first.
function dropWagons(s, lost) {
  if (!lost.length) return 0;
  s.wagons = s.wagons.filter(w => !lost.includes(w));
  return spendLoad(s, Math.max(0, load(s) - capacity(s)));
}
// The hold's pieces by kind and sub-species, rocks included.
function cargoCounts(s) {
  return Object.fromEntries(mineralIds.map(id => [id, {...variantCounts(s, id)}]));
}
// Most pieces a lost wagon scatters; the rest stay in the collapsed chunk.
export const scatterMax = 64;
// The pieces between two counts, one kind after another in turn so that a
// capped scatter still shows every kind that was lost.
function cargoLost(before, after) {
  const piles = [];
  for (const id of mineralIds)
    for (const [variant, n] of Object.entries(before[id] ?? {})) {
      const left = n - (after[id]?.[variant] ?? 0);
      if (left > 0) piles.push({mineral: id, variant, left});
    }
  const pieces = [];
  while (pieces.length < scatterMax && piles.some(p => p.left > 0))
    for (const p of piles) if (p.left > 0 && pieces.length < scatterMax) { p.left--; pieces.push({mineral: p.mineral, variant: p.variant}); }
  return pieces;
}
// Flings pieces out from `at` in every direction, into the loaded chunk
// holding it; nothing is flung when that chunk is not in the saved world.
// On a flat (2D) world they spread over the plane, `plane` being its axis.
function scatterCargo(session, at, tag, pieces, plane = null) {
  const key = at.map(v => Math.floor((Math.floor(v) + 15) / 32));
  const state = session?.world?.chunks?.find(c => c.x === key[0] && c.y === key[1] && c.z === key[2]);
  if (!state || !pieces.length) return;
  const seed = session.world.seed ?? 0;
  state.ejected ??= [];
  pieces.forEach((what, i) => {
    // An even spread over the sphere (or the plane's circle), jittered, at 2 to 3.5 cells a second.
    const z = plane === null ? 1 - 2 * (i + roll(seed, tag + i + ':z')) / pieces.length : 0;
    const turn = (plane === null ? i * 2.39996 : (i / pieces.length) * 2 * Math.PI) + roll(seed, tag + i + ':a');
    const r = Math.sqrt(Math.max(0, 1 - z * z)), pace = 2 + 1.5 * roll(seed, tag + i + ':p');
    const across = [r * Math.cos(turn) * pace, r * Math.sin(turn) * pace];
    const speed = plane === null ? [across[0], z * pace, across[1]] : [0, 1, 2].map(k => k === plane ? 0 : across.shift());
    state.ejected.push({id: tag + ':' + i, point: [...at], speed, cooldown: 0.8, ...what});
  });
}
// Takes `count` pieces off the load, rocks first, then minerals in list order.
function spendLoad(s, count) {
  let excess = count;
  const rocks = Math.min(excess, s.rocks);
  if (rocks) spendRocks(s, rocks);
  excess -= rocks;
  for (const id of mineralIds.filter(id => id !== 'rock')) {
    while (excess > 0 && (s.minerals[id] ?? 0) > 0) {
      const v = variants[id].map(e => e[0]).find(v => variantCounts(s, id)[v] > 0);
      spendVariant(s, id, v);
      excess--;
    }
  }
  return count - excess;
}
// An analysis finishes once the market clock passes its end; its kind is then known.
// An automation study finishes on the market clock and unlocks its switch, on.
// An offer this cycle that carries the trace of something I sold.
function noticeTraces(s) {
  if (s.insight.traceSeen || !s.insight.traces.length) return;
  const cycle = marketCycle(s.marketTime);
  const offered = [...marketStock(s.marketSeed, cycle, mineralIds).map(o => o.mineral ? {mineral: o.mineral} : o.item === 'ceramic' ? {ceramic: true} : {kind: o.item}),
    ...lotsFor(s.marketSeed, cycle).map(l => l.piece)];
  if (offered.some(t => s.insight.traces.includes(traceKey(t)))) s.insight.traceSeen = true;
}
// A research topic finishes on the market clock and unlocks its recipe or reading.
function finishTopic(s) {
  const job = s.topics.job;
  if (!job || s.marketTime < job.endsAt) return;
  s.topics.done.push(job.id);
  s.topics.job = null;
  // A new exchanger arrives as a piece of equipment (docs/dig-exchanger.md §3).
  if (exchangerTopics.includes(job.id)) s.finds.push({id: 'exchanger-' + job.id, kind: 'exchanger', variant: 'standard', durability: 100});
}
function finishAutomation(s) {
  const job = s.automation.job;
  if (!job || s.marketTime < job.endsAt) return;
  s.automation.unlocked.push(job.id);
  s.automation.job = null;
}
function finishResearch(s) {
  const job = s.researchJob;
  if (!job || s.marketTime < job.endsAt) return;
  if (!s.research.includes(job.kind)) s.research.push(job.kind);
  s.researchJob = null;
  logTrade(s, 'research:' + job.kind);
}
const tradeStart = () => ({credits: 0, marketSeed: Math.floor(Math.random() * 4294967296), marketTime: 0,
  marketClock: null, auctions: [], tradeLog: [], purchaseCount: 0});
// The market clock follows world time while playing; a new world or a jump
// back (another space, a reboot) restarts the reference without adding time.
function advanceMarket(s, world) {
  if (!world || !Number.isFinite(world.elapsed)) return;
  const prev = s.marketClock;
  if (prev && prev.seed === (world.seed ?? 0) && world.elapsed >= prev.elapsed)
    // Time outside runs faster from inside the black hole (docs/dig-black-hole.md §4).
    s.marketTime += Math.min(world.elapsed - prev.elapsed, 30) * (isVoid(world.layer) ? timeScale(world.layer) : lawsOf(s.universe).time);
  s.marketClock = {seed: world.seed ?? 0, elapsed: world.elapsed};
}
function logTrade(s, text) {
  s.tradeLog.unshift(text);
  s.tradeLog.length = Math.min(s.tradeLog.length, 20);
}
// Auctions settle once, when the market clock reaches their end.
function settleAuctions(s) {
  for (const a of s.auctions.filter(a => s.marketTime >= a.endsAt)) {
    const result = auctionOutcome(s.marketSeed, a.id, a.estimate);
    if (result.sold) {
      s.credits += result.net;
      addTrace(s, a.piece);
      s.insight.trades++;
      logTrade(s, 'sold:' + a.id + ':' + result.price + ':' + result.fee);
    } else {
      unlist(s, a);
      logTrade(s, 'unsold:' + a.id);
    }
  }
  s.auctions = s.auctions.filter(a => s.marketTime < a.endsAt);
}
// The piece or mineral a trade operation names, and how to take it away.
function tradeTarget(s, op) {
  if (op?.source === 'm' && variants[op.kind] && (variantCounts(s, op.kind)[op.variant] ?? 0) > 0)
    return {thing: {mineral: op.kind}, key: 'm:' + op.kind, take: () => spendVariant(s, op.kind, op.variant)};
  if (op?.source === 'c' && (s.ceramic ?? 0) > 0) return {thing: {ceramic: true}, key: 'c', take: () => s.ceramic--};
  if (op?.source === 'p' && (s.parts[op.kind] ?? 0) > 0) return {thing: {part: op.kind}, key: 'p:' + op.kind, take: () => takeParts(s, [op.kind], 1)};
  const list = op?.source === 's' ? s.specimens : op?.source === 'f' ? s.finds : null;
  const at = list ? list.findIndex(p => op.id ? p.id === op.id : p.kind === op.kind &&
    (p.kind === 'capsule' ? p.element === op.element : p.variant === op.variant)) : -1;
  if (at < 0) return null;
  const piece = list[at];
  // An exchanger is a part of the machine's own portal, a cause part of history: never traded.
  if (piece.kind === 'exchanger' || causeIds.includes(piece.kind)) return null;
  return {thing: piece, piece, origin: op.source === 's' ? 'specimens' : 'finds',
    key: op.source + ':' + piece.kind + ':' + (piece.element ?? piece.variant), take: () => list.splice(at, 1)};
}
// Selling every mineral in the hold that is not kept: how many pieces and
// for how many credits, at this cycle's offers.
export function sellAllQuote(s) {
  let count = 0, credits = 0;
  const counted = {};
  for (const id of Object.keys(variants)) {
    if (s.keep?.includes('m:' + id)) continue;
    for (const [variant, n] of Object.entries(variantCounts(s, id))) {
      const op = {source: 'm', kind: id, variant}, t = n > 0 && tradeTarget(s, op);
      const base = t && sellQuote(sellSeed(s), marketCycle(s.marketTime), t.thing, t.key);
      if (!base) continue;
      // Each unit at its own place in this cycle's volume (all sub-species of a mineral count together).
      const before = soldThisCycle(s, id) + (counted[id] ?? 0);
      for (let k = 1; k <= n; k++) credits += Math.max(1, Math.round(base * volumeFactor(before + k)));
      counted[id] = (counted[id] ?? 0) + n;
      count += n;
    }
  }
  return {count, credits};
}
// Minerals sold so far this cycle: a count from an earlier cycle is zero.
const validSold = v => !!v && Number.isSafeInteger(v.cycle) && v.cycle >= -1 && v.counts && typeof v.counts === 'object' &&
  Object.entries(v.counts).every(([id, n]) => variants[id] && Number.isSafeInteger(n) && n > 0) && Object.keys(v).length === 2;
export const soldThisCycle = (s, id) => s.sold?.cycle === marketCycle(s.marketTime) ? s.sold.counts[id] ?? 0 : 0;
function countSold(s, id, n) {
  const cycle = marketCycle(s.marketTime);
  if (s.sold.cycle !== cycle) s.sold = {cycle, counts: {}};
  s.sold.counts[id] = (s.sold.counts[id] ?? 0) + n;
}
// Price of the next unit; a mineral is cheaper the more of it went this cycle.
export function sellPrice(s, op) {
  const t = tradeTarget(s, op);
  const base = t && sellQuote(sellSeed(s), marketCycle(s.marketTime), t.thing, t.key);
  if (!base) return base;
  // Each new world adds to every sale (docs/dig-creation.md §4-3).
  // The echo tree's good price adds 10% more (docs/dig-echo-tree.md).
  const bonus = universeSale(s.universe) * (picked(s, 'good_price') ? priceBonus : 1);
  if (!t.thing.mineral) return bonus === 1 ? base : Math.max(1, Math.round(base * bonus));
  return Math.max(1, Math.round(base * volumeFactor(soldThisCycle(s, t.thing.mineral) + 1) * bonus));
}
// What decomposing the piece named by `operation` would yield, without
// changing the save: input grams, the share lost and element grams out.
// One piece decomposed: it leaves, and its element grams less the decomposer's
// loss arrive. False when there is no such piece.
// How much a repair wears the maximum durability: 0 to 3 points, fixed by the
// market seed and the repair count so a reload cannot redraw it. Trial value.
export const maxWear = 3;
function repairWear(s) {
  return Math.floor(roll(s.marketSeed, 'repair-wear:' + s.repairCount++) * (maxWear + 1));
}
// The exchanger link (docs/dig-exchanger.md §2): opened for as many seconds as
// the work needs (one batch a second), at most the upgrade's length and the
// energy held; each second costs 1 energy up front. While it holds, pieces
// pass without their own energy. False when no link can carry a piece.
// A link used up stays shut until its time is over.
const linkOpen = (s, now = Date.now()) => !!s.link && now < s.link.until;
export const linkReady = s => !!s?.front && (linkOpen(s) ? s.link.left > 0 : linkSeconds(s) > 0 && s.energy >= 1);
function linkPiece(s, pieces = 1) {
  if (!s.front) return false;
  const now = Date.now();
  if (linkOpen(s, now) && s.link.left <= 0) return false;
  if (!linkOpen(s, now)) {
    s.link = null;
    const seconds = Math.min(linkSeconds(s), Math.floor(s.energy), Math.ceil(Math.max(1, pieces) / exchangerBatch(s)));
    if (seconds < 1) return false;
    s.energy -= seconds;
    s.link = {until: now + seconds * 1000, left: seconds * exchangerBatch(s)};
  }
  s.link.left--;
  return true;
}
function decomposeOne(s, operation) {
  const result = s.front && decompositionPreview(s, operation);
  if (!result) return false;
  if (operation.part) takeParts(s, [operation.part], 1);
  else if (operation.find) s.finds.splice(s.finds.findIndex(q => q.kind === operation.find && q.variant === operation.variant), 1);
  else if (operation.kind) s.specimens.splice(s.specimens.findIndex(q => q.kind === operation.kind &&
    (q.kind === 'capsule' ? q.element === operation.element : q.variant === operation.variant)), 1);
  else spendVariant(s, operation.mineral, operation.variant);
  for (const [symbol, grams] of Object.entries(result.out)) {
    s.elements[symbol] = (s.elements[symbol] ?? 0) + grams;
    if (!s.elementLog.includes(symbol)) s.elementLog.push(symbol);
  }
  s.decomposeCount++;
  return true;
}
// What a find or specimen drops as at a stage: its kind of that size (tiers.js).
// Equipment and the causes of the accident stay as they are.
export const dropKind = (kind, stage) => (findById(kind) ? !['equipment', 'cause'].includes(findById(kind).category) : specimenById(kind))
  ? sized(kind, stage) : kind;
// The storage key of a kind: m:mineral, f:find kind, s:specimen kind, p:part.
export const keepKey = key => /^(m|f|s|p):[a-z0-9_]+$/.test(key) || /^(f|s):[a-z0-9_]+@[1-9]\d?$/.test(key) && sizeOf(key.slice(2)) > 0;
export const keyOf = {mineral: id => 'm:' + id, find: kind => 'f:' + kind, specimen: kind => 's:' + kind, part: id => 'p:' + id};
// What "decompose everything" would take, one operation a piece, kept kinds left out.
// Decomposing to cover a shortfall of element grams (`need`: symbol → grams
// wanted in total) before research, an automation study or the portal. Greedy:
// each step decomposes the distinct piece that covers most of what is still
// missing, the cheaper one when they tie. Kept kinds, unknown materials and
// alien finds are never used. At most `steps` decompositions (the energy left
// after the action). Returns {ops, short, gained}; `short` lists what stays
// missing (empty when the plan covers everything).
export const maxPlanSteps = 60;
function planCandidates(s) {
  const kept = new Set(s.keep ?? []), out = [];
  for (const [id, n] of Object.entries(s.parts ?? {})) if (n > 0 && !kept.has('p:' + id)) out.push({part: id});
  const seen = new Set();
  for (const p of s.finds) {
    const f = findById(p.kind);
    if (kept.has('f:' + p.kind) || ['unknown', 'alien'].includes(f?.category) || seen.has('f' + p.kind + p.variant)) continue;
    seen.add('f' + p.kind + p.variant);
    if (findPiece(p.kind, p.variant)) out.push({find: p.kind, variant: p.variant});
  }
  for (const p of s.specimens) {
    const k = p.kind === 'capsule' ? 'c' + p.element : 's' + p.kind + p.variant;
    if (kept.has('s:' + p.kind) || seen.has(k)) continue;
    seen.add(k);
    out.push(p.kind === 'capsule' ? {kind: 'capsule', element: p.element} : {kind: p.kind, variant: p.variant});
  }
  for (const id of mineralIds) if (!kept.has('m:' + id))
    for (const [v, n] of Object.entries(variantCounts(s, id))) if (n > 0) out.push({mineral: id, variant: v});
  return out;
}
const pieceValue = op => (op.mineral ? valueOf({mineral: op.mineral}) : op.find ? valueOf({kind: op.find, variant: op.variant})
  : op.kind ? valueOf({kind: op.kind, element: op.element, variant: op.variant}) : null)?.base ?? 10;
export function planDecompose(s, need, steps = maxPlanSteps) {
  const sim = structuredClone(s), ops = [];
  const missing = () => Object.entries(need).map(([e, g]) => [e, g - (sim.elements[e] ?? 0)]).filter(([, d]) => d > 1e-9);
  for (let short = missing(); short.length; short = missing()) {
    if (ops.length >= Math.min(steps, maxPlanSteps)) return {ops, short, gained: gainedOf(s, sim)};
    let best = null;
    for (const op of planCandidates(sim)) {
      const r = decompositionPreview(sim, op);
      if (!r) continue;
      const cover = short.reduce((n, [e, d]) => n + Math.min(r.out[e] ?? 0, d) / d, 0);
      if (cover <= 0) continue;
      const score = cover / (1 + pieceValue(op) / 100);
      if (!best || score > best.score) best = {op, score};
    }
    if (!best) return {ops, short, gained: gainedOf(s, sim)};
    decomposeOne(sim, best.op);
    ops.push(best.op);
  }
  return {ops, short: [], gained: gainedOf(s, sim)};
}
const gainedOf = (s, sim) => Object.fromEntries(Object.entries(sim.elements).map(([e, g]) => [e, g - (s.elements[e] ?? 0)]).filter(([, g]) => g > 1e-9));
export function decomposeQueue(s) {
  const kept = new Set(s.keep ?? []), ops = [];
  for (const [id, n] of Object.entries(s.parts ?? {})) if (!kept.has('p:' + id)) for (let i = 0; i < n; i++) ops.push({part: id});
  for (const p of s.finds) if (!kept.has('f:' + p.kind) && findPiece(p.kind, p.variant)) ops.push({find: p.kind, variant: p.variant});
  for (const p of s.specimens) if (!kept.has('s:' + p.kind))
    ops.push(p.kind === 'capsule' ? {kind: 'capsule', element: p.element} : {kind: p.kind, variant: p.variant});
  for (const id of mineralIds) if (!kept.has('m:' + id))
    for (const [v, n] of Object.entries(variantCounts(s, id))) for (let i = 0; i < n; i++) ops.push({mineral: id, variant: v});
  return ops;
}
export function decompositionPreview(s, operation) {
  let piece = null, key = null;
  if (operation?.part) {
    piece = (s.parts[operation.part] ?? 0) > 0 && partPiece(operation.part);
    key = 'part:' + operation.part;
  } else if (operation?.find) {
    const p = s.finds.find(q => q.kind === operation.find && q.variant === operation.variant);
    piece = p && findPiece(p.kind, p.variant);
    key = 'find:' + operation.find + ':' + operation.variant;
  } else if (operation?.kind) {
    const p = s.specimens.find(q => q.kind === operation.kind &&
      (q.kind === 'capsule' ? q.element === operation.element : q.variant === operation.variant));
    piece = p && specimenPiece(p.kind, p.variant, p.element);
    key = 'specimen:' + operation.kind + ':' + (operation.element ?? operation.variant);
  } else if (variants[operation?.mineral] && (variantCounts(s, operation.mineral)[operation.variant] ?? 0) > 0) {
    piece = mineralPiece(operation.mineral, operation.variant);
    key = 'mineral:' + operation.mineral + ':' + operation.variant;
  }
  if (!piece) return null;
  const fee = Math.max(lossFloor, decompositionFee(s.decomposeCount, key) - feeCut(s));
  const out = decompose(piece.grams, piece.fractions, fee);
  return {grams: piece.grams, fee, out, kept: Object.values(out).reduce((n, m) => n + m, 0)};
}
// Capture rules for a sensitive specimen or find: seconds allowed and the
// drill damage an expired find deals (a lost gas or mercury deals none).
// What securing a sensitive piece takes: alert, button, seconds and the
// drill damage when it is missed. Gas and mercury are simply lost.
export function captureRule(piece) {
  if (piece?.kind === 'capsule') return capsuleForms[piece.form] ?? null;
  const find = findById(piece?.kind)?.sensitive;
  if (find) return find;
  const label = specimenById(piece?.kind)?.sensitive;
  if (!label) return null;
  return {alert: label, button: piece.kind === 'mercury' ? '냉각 밀봉' : '기체 포집', seconds: captureSeconds, damage: 0};
}
// Sensitive finds wait in `captures`; only the first has a deadline in world
// seconds. A deadline reached before the capture input loses the find.
function expireCaptures(s, now) {
  const lost = [];
  while (s.captures.length) {
    const head = s.captures[0];
    head.expiresAt ??= now + head.seconds;
    if (now < head.expiresAt) break;
    lost.push(s.captures.shift());
    // An unstable find that is not secured in time bursts against the drill once.
    const damage = captureRule(head)?.damage ?? 0;
    if (damage && s.front) s.drillCondition = Math.max(0, (s.drillCondition ?? 100) - damage);
    if (s.captures[0]) s.captures[0].expiresAt = head.expiresAt + s.captures[0].seconds;
  }
  return lost;
}
// The discovery book's list of single-substance chunks seen.
function notePure(s, key) {
  if (!s.pureLog.includes(key) && s.pureLog.length < 300) s.pureLog.push(key);
}
function addSpecimen(s, piece) {
  if (findById(piece.kind)) {
    s.finds.push(piece);
    if (!s.findLog.includes(piece.kind)) s.findLog.push(piece.kind);
    if (baseOf(piece.kind) === 'desk_clock') s.clockLog.push(piece.stoppedAt);
    return;
  }
  s.specimens.push(piece);
  if (!s.specimenLog.includes(piece.kind)) s.specimenLog.push(piece.kind);
}
// Sub-species counts. `variants` holds only non-default sub-species, keyed
// "mineral:variant"; the rest of a mineral's total is its default sub-species.
const total = (s, id) => id === 'rock' ? s.rocks : s.minerals[id] ?? 0;
export function variantCounts(s, id) {
  const counts = Object.fromEntries(variants[id].map(([v]) => [v, s.variants?.[id + ':' + v] ?? 0]));
  counts[defaultVariant(id)] = total(s, id) - variants[id].slice(1).reduce((n, [v]) => n + counts[v], 0);
  return counts;
}
// `n` pieces: a block of a later stage holds 8 times as much a stage (upgrades.js stageYield).
function grant(s, id, variant, n = 1) {
  if (id === 'rock') s.rocks += n;
  else s.minerals[id] = (s.minerals[id] ?? 0) + n;
  if (variant && variant !== defaultVariant(id)) s.variants[id + ':' + variant] = (s.variants[id + ':' + variant] ?? 0) + n;
}
// Removes one piece of a given sub-species.
function spendVariant(s, id, variant) {
  if (variantCounts(s, id)[variant] < 1) throw Error('분해할 원료가 없습니다.');
  if (variant !== defaultVariant(id)) {
    const key = id + ':' + variant;
    if (--s.variants[key] === 0) delete s.variants[key];
  }
  if (id === 'rock') s.rocks--;
  else if (--s.minerals[id] === 0) delete s.minerals[id];
}
// Spends n of a mineral, default sub-species first, then in table order.
// The hold pays first; what it lacks comes from the sorting portal's store.
function spendMineral(s, id, n) {
  const fromHold = Math.min(n, total(s, id)), rest = n - fromHold;
  if (rest > inVault(s, id)) throw Error('재료가 부족합니다.');
  if (rest) {
    s.vault.minerals[id] -= rest;
    if (!s.vault.minerals[id]) delete s.vault.minerals[id];
  }
  if (id === 'rock') return spendRocks(s, fromHold);
  for (let i = 0; i < fromHold; i++) spendVariant(s, id, variants[id].map(e => e[0]).find(v => variantCounts(s, id)[v] > 0));
}
// A mined piece of a sorted kind goes to the store; every hundredth is the fee.
function sortAway(s, id, n = 1) {
  s.vault.moved++;
  if (s.vault.moved % vaultFee) s.vault.minerals[id] = (s.vault.minerals[id] ?? 0) + n;
}
// Spends rocks from the default sub-species first, then in table order.
function spendRocks(s, n) {
  let left = n - Math.min(n, variantCounts(s, 'rock')[defaultVariant('rock')]);
  for (const [v] of variants.rock.slice(1)) {
    const key = 'rock:' + v, take = Math.min(left, s.variants[key] ?? 0);
    if (take) s.variants[key] -= take;
    if (s.variants[key] === 0) delete s.variants[key];
    left -= take;
  }
  s.rocks -= n;
}
const fresh = () => ({
  version: saveVersion,
  revision: 0,
  rocks: 0,
  drills: [],
  front: null,
  transited: false,
  trips: 0,
  craftReadyAt: null,
  link: null,
  ceramic: 0,
  drillCondition: 100,
  drillMax: 100,
  repairCount: 0,
  cargo: [0,0,0],
  discoveries: [],
  minerals: {},
  mineralLog: [],
  blocksMined: 0,
  variants: {},
  elements: {},
  elementLog: [],
  specimens: [],
  specimenLog: [],
  captures: [],
  capsuleMisses: 0,
  finds: [],
  findLog: [],
  clockLog: [],
  decomposeCount: 0,
  ...tradeStart(),
  mounts: [],
  research: [],
  researchJob: null,
  memoryLog: [],
  selfParts: [],
  actions: {research: 0, equip: 0, repair: 0},
  ending: null,
  wagons: [],
  wagonCount: 0,
  leftBehind: 0,
  bids: [],
  endingsSeen: [],
  upgrades: {body: 0, wagon: 0, bore: 0, collector: 0, reach: 0, glow: 0, exchanger_size: 0, exchanger_link: 0},
  drillLayout: freshLayout(),
  repairBelow: defaultRepairBelow,
  sold: {cycle: -1, counts: {}},
  pureLog: [],
  automation: freshAutomation(),
  gambleCount: 0,
  gambleLog: [],
  insight: freshInsight(),
  portalBuilt: false,
  energy: energyCap,
  topics: freshTopics(),
  parts: {},
  keep: [],
  cycles: 0,
  recast: freshRecast(),
  challenge: freshChallenge(),
  resonance: freshResonance(),
  layer: 'dump',
  portalTarget: 'dump',
  era: 'now',
  voidReached: 0,
  deaths: 0,
  seeds: [],
  universe: freshUniverse(),
  portalEra: 'now',
  history: freshHistory(),
  vault: freshVault(),
  fluids: freshFluids(),
  session: null,
  arrivalRadius: 1.64,
  arrivalStrength: 2.8,
  arrivalBeyond: 'rock',
});
const unreadable = '저장 기록을 읽을 수 없습니다. 원본을 보존했습니다.';
const vector = (v, valid = Number.isFinite) => Array.isArray(v) && v.length === 3 && v.every(n => valid(n));
function validDiscoveries(entries) {
  return Array.isArray(entries) && entries.length <= 3 &&
    entries.every(entry => entry && [0,1,2].includes(entry.item) &&
      Number.isSafeInteger(entry.count) && entry.count > 0) &&
    new Set(entries.map(entry => entry.item)).size === entries.length;
}
function validMinerals(s) {
  return s.minerals && typeof s.minerals === 'object' && !Array.isArray(s.minerals) &&
    Object.entries(s.minerals).every(([id, n]) => id !== 'rock' && mineralIds.includes(id) && Number.isSafeInteger(n) && n >= 0) &&
    Array.isArray(s.mineralLog) && s.mineralLog.every(id => mineralIds.includes(id)) &&
    new Set(s.mineralLog).size === s.mineralLog.length &&
    Number.isSafeInteger(s.blocksMined) && s.blocksMined >= 0 &&
    // The stage (upgrades.js stageOf): its world is the session's.
    (s.stage === undefined || (Number.isSafeInteger(s.stage) && s.stage >= 0 && s.stage <= 40)) &&
    (s.session == null || (s.session.world?.stage ?? 0) === stageOf(s)) &&
    s.variants && typeof s.variants === 'object' && !Array.isArray(s.variants) &&
    Object.entries(s.variants).every(([key, n]) => {
      const [id, v] = key.split(':');
      return variants[id]?.slice(1).some(entry => entry[0] === v) && Number.isSafeInteger(n) && n > 0;
    }) &&
    mineralIds.every(id => variantCounts(s, id)[defaultVariant(id)] >= 0) &&
    s.elements && typeof s.elements === 'object' && !Array.isArray(s.elements) &&
    Object.entries(s.elements).every(([symbol, n]) => s.elementLog.includes(symbol) && Number.isFinite(n) && n > 0) &&
    Number.isSafeInteger(s.decomposeCount) && s.decomposeCount >= 0 &&
    Number.isSafeInteger(s.credits) && s.credits >= 0 &&
    Number.isSafeInteger(s.marketSeed) && s.marketSeed >= 0 && s.marketSeed <= 0xffffffff &&
    Number.isFinite(s.marketTime) && s.marketTime >= 0 &&
    (s.marketClock === null || (Number.isFinite(s.marketClock?.seed) && Number.isFinite(s.marketClock.elapsed))) &&
    Array.isArray(s.auctions) && s.auctions.every(a => a && typeof a.id === 'string' && a.piece?.id === a.id &&
      ['specimens', 'finds', 'minerals'].includes(a.origin) && (a.origin === 'specimens' ? validPiece(a.piece) :
        a.origin === 'minerals' ? validBundle(a.piece) : validFind(a.piece)) &&
      Number.isSafeInteger(a.estimate) && a.estimate > 0 && Number.isFinite(a.endsAt)) &&
    Array.isArray(s.tradeLog) && s.tradeLog.length <= 20 && s.tradeLog.every(t => typeof t === 'string') &&
    Number.isSafeInteger(s.purchaseCount) && s.purchaseCount >= 0 &&
    Array.isArray(s.mounts) && s.mounts.length <= 64 && s.mounts.every(p => p === null || (validFind(p) && slotOf(p.kind))) &&
    Array.isArray(s.research) && s.research.every(k => studies[k]) && new Set(s.research).size === s.research.length &&
    (s.researchJob === null || (studies[s.researchJob?.kind] && !s.research.includes(s.researchJob.kind) &&
      Number.isFinite(s.researchJob.endsAt))) &&
    Array.isArray(s.memoryLog) && s.memoryLog.every((n, i) => n === i) && s.memoryLog.length <= fragments.length &&
    Array.isArray(s.selfParts) && s.selfParts.every(id => selfParts.some(p => p.id === id)) && new Set(s.selfParts).size === s.selfParts.length &&
    s.actions && endingCounters.every(k => Number.isSafeInteger(s.actions[k]) && s.actions[k] >= 0) &&
    Object.keys(s.actions).length === endingCounters.length &&
    (s.ending === null || (endingById(s.ending) && s.selfParts.length === selfParts.length)) &&
    Array.isArray(s.wagons) && s.wagons.every(w => typeof w === 'string' && /^wagon-\d+$/.test(w)) &&
    new Set(s.wagons).size === s.wagons.length &&
    Number.isSafeInteger(s.wagonCount) && s.wagonCount >= s.wagons.length &&
    Number.isSafeInteger(s.leftBehind) && s.leftBehind >= 0 &&
    Array.isArray(s.bids) && s.bids.every(b => b && /^c\d+-\d+$/.test(b.lot) && Number.isSafeInteger(b.amount) && b.amount > 0) &&
    new Set(s.bids.map(b => b.lot)).size === s.bids.length && reservedCredits(s) <= s.credits &&
    validUpgrades(s.upgrades) && validRecast(s.recast) && validChallenge(s.challenge) && validResonance(s.resonance) && validLayer(s.layer) && validReached(s.voidReached) && Number.isSafeInteger(s.deaths) && s.deaths >= 0 && validSeeds(s.seeds) && validUniverse(s.universe) && layerOpen(s, s.portalTarget) && validEra(s.era) && validEra(s.portalEra) && validHistory(s.history) && validVault(s.vault) && validFluids(s.fluids) && s.recast.echo <= echoTotal(s) && validLayout(s.drillLayout) && validAutomation(s.automation) && repairThresholds.includes(s.repairBelow) && validSold(s.sold) && Array.isArray(s.pureLog) && s.pureLog.length <= 300 && s.pureLog.every(k => typeof k === 'string' && /^[mfc]:\w{1,40}$/.test(k)) && new Set(s.pureLog).size === s.pureLog.length &&
    Number.isSafeInteger(s.gambleCount) && s.gambleCount >= 0 && validGambleLog(s.gambleLog) && validInsight(s.insight) && typeof s.portalBuilt === 'boolean' && validEnergy(s.energy, energyCapOf(s)) && validTopics(s.topics) && validParts(s.parts) &&
    Array.isArray(s.keep) && s.keep.length <= 200 && s.keep.every(k => typeof k === 'string' && k.length <= 60) && new Set(s.keep).size === s.keep.length &&
    Array.isArray(s.endingsSeen) && s.endingsSeen.every(id => endingById(id)) && new Set(s.endingsSeen).size === s.endingsSeen.length &&
    (s.ending === null || s.endingsSeen.includes(s.ending)) && Number.isSafeInteger(s.cycles) && s.cycles >= 0 &&
    Array.isArray(s.elementLog) && s.elementLog.every(symbol => elementSymbols.includes(symbol)) &&
    new Set(s.elementLog).size === s.elementLog.length &&
    Array.isArray(s.specimens) && s.specimens.every(validPiece) &&
    Array.isArray(s.finds) && s.finds.every(validFind) &&
    Array.isArray(s.findLog) && s.findLog.every(kind => findById(kind)) && new Set(s.findLog).size === s.findLog.length &&
    Array.isArray(s.clockLog) && s.clockLog.every(m => Number.isInteger(m) && m >= 0 && m < 720) &&
    Array.isArray(s.captures) && s.captures.every((c, i) => (validPiece(c) || validFind(c)) && captureRule(c) &&
      Number.isFinite(c.seconds) && c.seconds > 0 && (c.expiresAt === null || (i === 0 && Number.isFinite(c.expiresAt)))) &&
    new Set([...s.specimens, ...s.finds, ...s.captures, ...(s.auctions ?? []).map(a => a.piece),
      ...fitted(s).map(f => f.piece)].map(p => p.id)).size ===
      s.specimens.length + s.finds.length + s.captures.length + (s.auctions?.length ?? 0) + fitted(s).length &&
    Array.isArray(s.specimenLog) && s.specimenLog.every(kind => kind === 'capsule' || specimenById(kind)) &&
    new Set(s.specimenLog).size === s.specimenLog.length &&
    Number.isSafeInteger(s.capsuleMisses) && s.capsuleMisses >= 0;
}
// Ten or more pieces of one mineral sub-species listed together.
const validBundle = p => typeof p?.id === 'string' && p.id.length <= 80 && !!variants[p.mineral] &&
  variants[p.mineral].some(([v]) => v === p.variant) && Number.isSafeInteger(p.count) && p.count >= 1 && p.count <= 1000 &&
  Object.keys(p).length === 4;
// Returns a listed piece to where it came from.
function unlist(s, a) {
  if (a.origin === 'minerals') {
    for (let i = 0; i < a.piece.count; i++) grant(s, a.piece.mineral, a.piece.variant);
  } else (a.origin === 'specimens' ? s.specimens : s.finds).push(a.piece);
}
// What a stake would pledge: free credits first, then minerals at base value,
// the most plentiful sub-species first. Null when the save cannot cover it.
export function pledge(s, stake) {
  const credits = Math.min(stake, Math.max(0, s.credits - reservedCredits(s)));
  let left = stake - credits;
  const minerals = [];
  const stock = mineralIds.flatMap(id => Object.entries(variantCounts(s, id)).filter(([, n]) => n > 0)
    .map(([v, n]) => [id, v, n, valueOf({mineral: id}).base])).sort((a, b) => b[2] - a[2]);
  for (const [id, v, n, value] of stock) {
    if (left <= 0) break;
    const take = Math.min(n, Math.ceil(left / value));
    minerals.push([id, v, take]);
    left -= take * value;
  }
  return left > 0 ? null : {credits, minerals};
}
function validFind(p) {
  const f = p && findById(p.kind);
  return !!f && typeof p.id === 'string' && p.id.length <= 80 && f.variants.some(v => v.variant === p.variant) &&
    (f.category !== 'equipment' || (Number.isInteger(p.durability) && p.durability >= 0 && p.durability <= 100)) &&
    (p.maxDurability === undefined || (Number.isInteger(p.maxDurability) && p.maxDurability >= 0 && p.maxDurability <= 100)) &&
    (p.readyAt === undefined || (Number.isFinite(p.readyAt) && p.readyAt >= 0)) &&
    (p.intact === undefined || (p.intact === true && ['household', 'artifact'].includes(f.category))) &&
    (baseOf(p.kind) !== 'desk_clock' || (Number.isInteger(p.stoppedAt) && p.stoppedAt >= 0 && p.stoppedAt < 720));
}
function validPiece(p) {
  return p && typeof p.id === 'string' && p.id.length <= 80 &&
    (p.kind === 'capsule' ? specimenUnits('capsule', null, p.element) !== null && (p.form === undefined || !!capsuleForms[p.form])
      : specimenUnits(p.kind, p.variant) !== null);
}
export function validSession(s) {
  const w = s?.world;
  return (s?.hull === undefined || (Number.isFinite(s.hull) && s.hull > 0 && s.hull <= 100)) && vector(s?.pos) && vector(s.velocity) && (s.drift === undefined || vector(s.drift)) && Number.isFinite(s.yaw) && Number.isFinite(s.pitch) &&
    typeof s.sensor === 'boolean' && Number.isInteger(s.entered) && s.entered >= -1 &&
    Number.isFinite(w?.elapsed) && w.elapsed >= 0 && vector(w.center, Number.isSafeInteger) &&
    (w.stage === undefined || (Number.isSafeInteger(w.stage) && w.stage >= 0 && w.stage <= 40)) &&
    (w.cargoTime === undefined || (Number.isFinite(w.cargoTime) && w.cargoTime >= 0 && w.cargoTime < 0.05)) &&
    (w.seed === undefined || (Number.isSafeInteger(w.seed) && w.seed >= 0 && w.seed <= 0xffffffff)) &&
    (w.generations === undefined || (Array.isArray(w.generations) && w.generations.every(g =>
      Array.isArray(g) && g.length === 2 && /^-?\d+,-?\d+,-?\d+$/.test(g[0]) && Number.isSafeInteger(g[1]) && g[1] > 0))) &&
    typeof w.hasMouth === 'boolean' && (w.deepest === undefined || validDeepest(w.deepest)) && Array.isArray(w.chunks) && w.chunks.every(validChunk) &&
    // Chunks kept beyond the loaded window (world.js setKeep).
    (w.kept === undefined || (Array.isArray(w.kept) && w.kept.length <= keptMax && w.kept.every(validChunk)));
}
function validChunk(c) {
  return c && vector([c.x,c.y,c.z], Number.isSafeInteger) &&
      (c.epoch === undefined || (Number.isSafeInteger(c.epoch) && c.epoch >= 0)) &&
      (c.hazard == null || (vector(c.hazard.point) && [null,'lava','volatile'].includes(c.hazard.kind) &&
        Number.isFinite(c.hazard.seed) && typeof c.hazard.spent === 'boolean' &&
        (c.hazard.fuse === null || (Number.isFinite(c.hazard.fuse) && c.hazard.fuse >= 0)))) &&
      (c.debris === undefined || (c.debris && Number.isSafeInteger(c.debris.tick) && c.debris.tick >= 0 &&
        Number.isFinite(c.debris.time) && c.debris.time >= 0 && c.debris.time < 0.05 &&
        (c.debris.pour === undefined || (Number.isSafeInteger(c.debris.pour?.left) && c.debris.pour.left >= 0 &&
          Number.isFinite(c.debris.pour.wait) && Number.isFinite(c.debris.pour.speed) && c.debris.pour.speed > 0)) &&
        Array.isArray(c.debris.parts) && c.debris.parts.every(p => p && vector(p.point) && vector(p.speed) &&
        Number.isFinite(p.mass) && p.mass > 0))) &&
      (c.starterRocks === undefined || typeof c.starterRocks === 'boolean') &&
      (c.surface === undefined || (c.surface === true && c.y === 0)) &&
      (c.rained === undefined || (Number.isInteger(c.rained) && c.rained > 0 && c.rained <= rainMax && !c.x && !c.y && !c.z)) &&
      (c.scale === undefined || (Number.isFinite(c.scale) && c.scale > 0 && c.scale <= 100)) &&
      // A scaled chunk (world.js makeGrain): its grain, the aligned lowest
      // chunk it grows from, and the chunk that rolled it, all within it.
      // Minerals read from the cells a stage back (rescale.js yieldKey).
      (c.prior === undefined || (Array.isArray(c.prior) && c.prior.length === 8 && c.prior.every(e => Number.isSafeInteger(e) && e >= -1))) &&
      (c.grain === undefined ? c.macro === undefined && c.lead === undefined : Number.isSafeInteger(c.grain) && c.grain > 1 && c.grain <= 64 &&
        vector(c.macro, Number.isSafeInteger) && vector(c.lead, Number.isSafeInteger) &&
        (c.base === undefined || ['rock','cave','empty','warehouse','loose','lava'].includes(c.base)) &&
        [c.x, c.y, c.z].every((n, i) => c.macro[i] % c.grain === 0 && n >= c.macro[i] && n < c.macro[i] + c.grain &&
          c.lead[i] >= c.macro[i] && c.lead[i] < c.macro[i] + c.grain)) &&
      (c.ejected === undefined || (Array.isArray(c.ejected) && c.ejected.every(validEjected))) &&
      // Kinds the 2D map rolled when it first saw a block (world.js seenYield).
      (c.seen === undefined || (c.seen && typeof c.seen === 'object' && !Array.isArray(c.seen) &&
        Object.entries(c.seen).every(([k, v]) => /^\d+$/.test(k) && Number(k) < 32768 && Array.isArray(v) && v.length === 4 &&
          v.every(x => x === null || typeof x === 'string')))) &&
      // Run-out lava and the basalt it cools into (docs/dig-portal-gravity-lava.md §4).
      (c.lava === undefined || (Array.isArray(c.lava) && c.lava.length <= 2048 && c.lava.every(e =>
        Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < 32768 && Number.isFinite(e[1])))) &&
      (c.basalt === undefined || (Array.isArray(c.basalt) && c.basalt.length <= 2048 && c.basalt.every(n =>
        Number.isInteger(n) && n >= 0 && n < 32768))) &&
      // Water from the exchanger and the ore it sets with lava (docs/dig-exchanger.md §5-6).
      (c.water === undefined || (Array.isArray(c.water) && c.water.length <= 2048 && c.water.every(e =>
        Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < 32768 && Number.isFinite(e[1])))) &&
      (c.ore === undefined || (Array.isArray(c.ore) && c.ore.length <= 512 && new Set(c.ore).size === c.ore.length && c.ore.every(n =>
        Number.isInteger(n) && n >= 0 && n < 32768))) &&
      (c.kind === undefined || (['rock','cave','empty','warehouse','loose','lava','sky'].includes(c.kind) &&
        Number.isSafeInteger(c.seed) && c.seed >= 0 && c.seed <= 0xffffffff)) &&
      // A single-substance store floats up to 40 goods of its one kind (next/pure.js).
      (c.store === undefined || (c.kind === 'warehouse' && c.store && ['stock', 'capsules'].includes(c.store.type) &&
        Number.isInteger(c.store.count) && c.store.count >= 1 && c.store.count <= 40)) &&
      (c.kind !== 'warehouse' || (Array.isArray(c.items) && c.items.length <= (c.store?.count ?? 9) && c.items.every(item =>
        item && Number.isInteger(item.id) && item.id >= 0 && item.id < (c.store?.count ?? 9) && vector(item.point) &&
        (item.stored === undefined || (item.stored === true && !!c.store)) &&
        (item.speed === undefined || vector(item.speed)) &&
        (item.cooldown === undefined || (Number.isFinite(item.cooldown) && item.cooldown >= 0)) &&
        (item.type === null || [0,1,2].includes(item.type))))) &&
      (Array.isArray(c.air) ? c.air.every(n => Number.isInteger(n) && n >= 0 && n < 32768)
        : typeof c.air === 'string' && /^[A-Za-z0-9+/]{5462}==$/.test(c.air)) &&
      Array.isArray(c.remaining) && c.remaining.length === 6 && c.remaining.every(n => Number.isInteger(n) && n >= 0 && n <= 1024) &&
      Array.isArray(c.faces) && c.faces.length <= 6 && c.faces.every(f =>
        f && vector(f.chunk, Number.isSafeInteger) && vector(f.point) && [0,1,2].includes(f.axis) &&
        [-1,1].includes(f.sign) && (f.span === undefined || (Number.isSafeInteger(f.span) && f.span > 1 && f.span <= 64)) && (f.normal === undefined || (vector(f.normal) && Math.abs(Math.hypot(...f.normal) - 1) < 1e-6)) && f.exit === false && Number.isFinite(f.ready) && Number.isFinite(f.cleared) &&
        (f.cause === undefined || ['initial','mined','debris','random'].includes(f.cause)) &&
        Number.isFinite(f.radius) && f.radius > 0 && Number.isFinite(f.strength) && f.strength >= 0 &&
        beyondKinds.includes(f.beyond));
}
// Runs the migrations up to the current version; throws when one is missing.
function migrate(s) {
  if (Number.isSafeInteger(s?.version) && s.version > saveVersion)
    throw Error('더 새로운 버전에서 만든 저장입니다. 원본을 보존했습니다.');
  while (Number.isSafeInteger(s?.version) && s.version >= 1 && s.version < saveVersion) {
    if (!migrations[s.version]) throw Error(unreadable);
    s = {...migrations[s.version](s), version: s.version + 1};
  }
  return refile(s);
}
// A sized find whose id holds a digit (krs5_window@1) was once not known as a
// find and went to the specimens: it goes back to the finds.
function refile(s) {
  // A new game once kept the stage it was reset from: its machine and the
  // world it was making shrank to 1/2ⁿ. Not yet through a portal, it starts
  // that world again at the first stage.
  if (s && typeof s === 'object' && !s.transited && (() => { try { return stageOf(s) > stageFor(s); } catch { return false; } })()) s = {...s, stage: 0, session: null};
  if (Array.isArray(s?.auctions) && s.auctions.some(a => a?.origin === 'specimens' && findById(a.piece?.kind)))
    s = {...s, auctions: s.auctions.map(a => a?.origin === 'specimens' && findById(a.piece?.kind) ? {...a, origin: 'finds'} : a)};
  if (!Array.isArray(s?.specimens) || !Array.isArray(s.finds) || !s.specimens.some(p => findById(p?.kind))) return s;
  const moved = s.specimens.filter(p => findById(p?.kind));
  const kinds = new Set(moved.map(p => p.kind));
  return {...s, specimens: s.specimens.filter(p => !findById(p?.kind)), finds: [...s.finds, ...moved],
    specimenLog: Array.isArray(s.specimenLog) ? s.specimenLog.filter(k => !kinds.has(k)) : s.specimenLog,
    findLog: Array.isArray(s.findLog) ? [...s.findLog, ...[...kinds].filter(k => !s.findLog.includes(k))] : s.findLog};
}
// Whether a migrated save holds together.
function invalid(s) {
  return (
    !s ||
    s.version !== saveVersion ||
    !Number.isSafeInteger(s.revision) ||
    s.revision < 0 ||
    !Number.isSafeInteger(s.rocks) ||
    s.rocks < 0 ||
    !validDiscoveries(s.discoveries) ||
    !validMinerals(s) ||
    (s.cargo !== undefined && !vector(s.cargo, n => Number.isSafeInteger(n) && n >= 0)) ||
    (s.drillCondition !== undefined && !(Number.isInteger(s.drillCondition) && s.drillCondition >= 0 && s.drillCondition <= 100)) ||
    !(Number.isInteger(s.drillMax) && s.drillMax >= 0 && s.drillMax <= 100 && (s.drillCondition ?? 100) <= s.drillMax) ||
    !(Number.isSafeInteger(s.repairCount) && s.repairCount >= 0) ||
    (s.link != null && !(s.link && typeof s.link === 'object' && Object.keys(s.link).length === 2 &&
      Number.isSafeInteger(s.link.until) && s.link.until > 0 && Number.isSafeInteger(s.link.left) && s.link.left >= 0)) ||
    (s.craftReadyAt != null && (!Number.isSafeInteger(s.craftReadyAt) || s.craftReadyAt <= 0 || s.front || s.rocks < 3)) ||
    (s.ceramic !== undefined && !(Number.isSafeInteger(s.ceramic) && s.ceramic >= 0)) ||
    (s.session != null && !validSession(s.session)) ||
    !Array.isArray(s.drills) ||
    !(
      (s.drills.length === 0 && s.front === null) ||
      (s.drills.length === 1 &&
        s.front === 'drill-1' &&
        s.drills[0] === s.front)
    ) ||
    (s.arrivalStrength !== undefined && !(Number.isFinite(s.arrivalStrength) && s.arrivalStrength >= 0)) ||
    !beyondKinds.includes(s.arrivalBeyond) ||
    (s.arrivalRadius !== undefined && !(Number.isFinite(s.arrivalRadius) && s.arrivalRadius > 0 && s.arrivalRadius <= 16)) ||
    (s.trips !== undefined && (!Number.isSafeInteger(s.trips) || s.trips < 0)) ||
    typeof s.transited !== 'boolean' ||
    (s.transited && !s.front)
  );
}
export function readSave() {
  const raw = localStorage.getItem(saveKey);
  if (raw === null) return fresh();
  let s;
  try {
    s = JSON.parse(raw);
  } catch {
    throw Error(unreadable);
  }
  s = migrate(s);
  if (invalid(s)) throw Error(unreadable);
  return s;
}
// Share codes (docs/PROJECT_MEMORY.md, 공유 복원): progress another person can
// play from -- inventory, research, records, wagons -- without the world in
// play, which is rebuilt. Not secret, only made unreadable at a glance:
// JSON, deflated where the browser can, base64url, with a version prefix.
const sharePrefix = 'DIG1';
// btoa takes a binary string; built in pieces so a large save does not overflow the call stack.
const toBase64 = bytes => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export async function shareCode(s) {
  const progress = {...s, session: null, transited: false, revision: 0};
  const bytes = new TextEncoder().encode(JSON.stringify(progress));
  const packed = typeof CompressionStream === 'function';
  const body = packed ? await pipe(bytes, new CompressionStream('deflate-raw')) : bytes;
  return sharePrefix + '.' + (packed ? 'z' : 'r') + '.' + toBase64(body);
}
// The save a code holds, checked like any save; throws when it cannot be read.
export async function readShareCode(code) {
  const bad = Error('공유 코드를 읽을 수 없습니다.');
  const [prefix, kind, data] = String(code ?? '').trim().split('.');
  if (prefix !== sharePrefix || !['z', 'r'].includes(kind) || !data) throw bad;
  let s;
  try {
    const bytes = fromBase64(data);
    const plain = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
    s = migrate(JSON.parse(new TextDecoder().decode(plain)));
  } catch { throw bad; }
  if (!s || invalid(s)) throw bad;
  return {...s, session: null, transited: false};
}
// Replaces this browser's progress with a code's (the caller backs it up first).
export function restoreShare(s) {
  const current = (() => { try { return JSON.parse(localStorage.getItem(saveKey))?.revision ?? 0; } catch { return 0; } })();
  localStorage.setItem(saveKey, JSON.stringify({...s, revision: current + 1}));
}
// An unreadable save: which single part, put back to its starting value,
// makes the rest load again. The world in play is tried first (it is the
// largest and is rebuilt on the spot), then every other part. Returns
// {key, repaired} or null when no single part explains it.
export const partNames = {session: '현재 세계(위치·지형)', voidReached: '특이점 기록', deaths: '재기동 기록', seeds: '생명 씨앗', universe: '신세계 기록', arrivalBeyond: '도착 지형', upgrades: '강화', mounts: '장착 장비', finds: '보관 물품',
  specimens: '시료', captures: '포집 대기', auctions: '경매', bids: '입찰', sold: '이번 주기 판매 기록', pureLog: '단일 물질 도감',
  automation: '자동화', topics: '연구 주제', parts: '부품', keep: '보관 표시', elements: '원소', minerals: '광물',
  variants: '광물 세부종', recast: '재주조 기록', resonance: '공명 광맥', layer: '현재 지층', portalTarget: '포탈 목적지', vault: '분류 포탈 창고', wagons: '화물칸', drillLayout: '드릴 배치', insight: '깨달음 기록', energy: '에너지'};
export function diagnoseSave() {
  const raw = localStorage.getItem(saveKey);
  if (raw === null) return null;
  let s;
  try { s = migrate(JSON.parse(raw)); } catch { return null; }
  if (!s || typeof s !== 'object' || !invalid(s)) return null;
  const base = fresh();
  const keys = ['session', ...Object.keys(base).filter(k => k !== 'session' && k !== 'revision' && k !== 'version')];
  for (const key of keys) {
    const repaired = {...s, [key]: structuredClone(base[key])};
    if (key === 'session') repaired.transited = false;
    try { if (!invalid(repaired)) return {key, name: partNames[key] ?? key, repaired}; } catch { /* keep looking */ }
  }
  return null;
}
// Starts over: the unreadable record is kept under the backup key, then removed.
export function discardSave() {
  try { localStorage.setItem(saveKey + '-backup', localStorage.getItem(saveKey)); } catch { /* no room for a copy */ }
  localStorage.removeItem(saveKey);
}
// Applies a diagnosis after keeping the original under a backup key.
export function repairSave(found) {
  try { localStorage.setItem(saveKey + '-backup', localStorage.getItem(saveKey)); } catch { /* no room for a copy */ }
  localStorage.setItem(saveKey, JSON.stringify(found.repaired));
}
export async function commit(revision, operation, session) {
  if (!navigator.locks)
    throw Error('안전한 저장을 위해 HTTPS 브라우저에서 다시 열어 주세요.');
  return navigator.locks.request(saveKey, () => {
    const s = readSave();
    if (s.revision !== revision)
      throw Error('다른 탭에서 진행이 바뀌었습니다. 다시 열어 주세요.');
    // Several drills cut several cells in one stroke; each cell is still paid once.
    // A remote device's shot fires once (energy, wear) and then breaks its cells.
    const cells = ['drill', 'strike', 'crumble'].includes(operation?.type) && operation.cells;
    if (cells !== undefined && cells !== false && (!Array.isArray(cells) || !cells.length || cells.length > maxCut))
      throw Error('채굴 기록이 바뀌었습니다.');
    const ops = !cells ? [operation] : operation.type === 'strike'
      ? [{type: 'fire-device', device: operation.device, mount: operation.mount}, ...cells.map(cell => ({type: 'strike', cell}))]
      // A stroke wears the drill once, however many cells it takes.
      : cells.map((cell, i) => i ? {type: operation.type, cell, rest: true} : {type: operation.type, cell});
    let changed = false;
    for (const op of ops) {
      if (op.type === 'drill' && s.drillCondition === 0) break;
      changed = step(s, op, session) || changed;
    }
    if (!changed) return s;
    // The body may have grown: the mounts follow it.
    fitMounts(s);
    // Turning back at the singularity shows where the machine was, then leaves it.
    if (session && !['bounce', 'new-world'].includes(operation?.type ?? operation)) s.session = session;
    s.revision++;
    localStorage.setItem(saveKey, JSON.stringify(s));
    return s;
  });
}
// Applies one operation to the save; false when it changes nothing.
function step(s, operation, session) {
    const type = operation?.type ?? operation;
    let found = null, swallowed = null;
    // A running challenge refuses its banned work (docs/dig-challenges.md §1).
    const ban = banned(s, counterFor(type, operation), type, operation);
    if (ban) throw Error(ban);
    // Active work draws on the energy buffer; a failed operation throws and the save is untouched.
    // A held exchanger link carries a decomposition instead of its energy.
    const cost = type === 'decompose' && decompositionPreview(s, operation) && linkPiece(s) ? 0 : energyCost[type] ?? 0;
    if (cost && s.front) {
      if (s.energy < cost) throw Error('에너지 부족 · 필요 ' + cost + ' (보유 ' + s.energy + ')');
      s.energy -= cost;
    }
    if (['collect', 'drill', 'laser', 'strike', 'crumble'].includes(type)) {
      // The work key is the cell's chunk, generation and index. A cell already
      // excavated in the committed world returns the committed result unpaid.
      if (!vector(operation?.cell, Number.isSafeInteger) || !session) throw Error('채굴 기록이 바뀌었습니다.');
      const {chunk, index} = cellOwner(...operation.cell);
      const find = w => w?.chunks.find(c => c.x === chunk[0] && c.y === chunk[1] && c.z === chunk[2]);
      const next = find(session.world);
      if (!next || !savedAir(next, index)) throw Error('채굴 기록이 바뀌었습니다.');
      const prior = find(s.session?.world);
      // An ore block the committed world holds and the new one no longer does pays its mineral.
      const ore = !!prior && (prior.epoch ?? 0) === (next.epoch ?? 0) && !!prior.ore?.includes(index) && !next.ore?.includes(index);
      if (!ore && prior && (prior.epoch ?? 0) === (next.epoch ?? 0) && savedAir(prior, index)) return false;
      // Before the first drill the laser only gathers ordinary rock.
      const seed = session.world.seed, epoch = next.epoch ?? 0;
      // A chunk carried down a stage reads its old cells' minerals (rescale.js yieldKey).
      const from = yieldKey(next, index);
      found = !Number.isSafeInteger(seed) ? {base: 'rock', companion: null}
        : s.front ? yieldAt(seed, from.at, from.epoch, from.index, s.trips ?? 0, s.layer, s.era, lawsOf(s.universe))
        : {base: 'rock', baseVariant: rockVariantAt(seed, from.at, from.epoch, from.index), companion: null};
      // A block the 2D map has seen keeps the kind rolled then; the committed
      // world's roll wins over a newer one (world.js seenYield).
      const seen = s.front && Number.isSafeInteger(seed) &&
        ((prior && (prior.epoch ?? 0) === epoch && seenYield(prior, index)) || seenYield(next, index));
      if (seen) found = seen;
      // A fitted exchanger swallows a drilled block whole: one drill's share of
      // the cut, picked per cell by the seed (docs/dig-exchanger.md §4).
      if (type === 'drill' && s.front && swallowing(s) &&
        roll(seed ?? 0, chunk.join(',') + ':' + epoch + ':cell' + index + ':swallow') < fittedCount(s, 'exchanger') / drillCount(s)) swallowed = 'block';
      // A lava chunk's molten core cannot be drilled; its basalt shell pays heat minerals half again.
      if (ore) {
        found = Number.isSafeInteger(seed) ? oreYield(seed, s.layer, chunk, index) : {base: 'rock', companion: null};
        found.id = chunk.join(',') + ':' + epoch + ':' + index + '@' + (seed ?? 0) + stageTag(session.world) + ':ore' + s.blocksMined;
        found.where = {chunk, epoch, cell: operation.cell, seed: seed ?? 0};
      } else if (next.kind === 'lava' && lavaCore(next, ...operation.cell)) {
        // Only the exchanger takes the molten core: a unit of lava, nothing mined.
        if (type !== 'drill' || !s.front || !swallowing(s)) throw Error('용암은 채굴할 수 없습니다.');
        s.fluids.lava = Math.min(fluidCap, s.fluids.lava + 1);
        found = null;
        swallowed = 'lava';
      } else {
        if (next.kind === 'lava') found = shellYield(found, roll(seed ?? 0, chunk.join(',') + ':' + epoch + ':cell' + index + ':heat'));
        // The block's work key doubles as the id of whatever it uncovers.
        // A pure vein holds only its mineral: no extra discoveries.
        if (s.front && Number.isSafeInteger(seed) && !found.pure)
          found.discovery = blockDiscovery(seed, chunk.join(',') + ':' + epoch + ':cell' + index, undefined,
            {unknown: s.layer === 'strange_world' ? 3 : 1, alien: next.surface ? 3 : 1, goods: goodsShare(s.era) * goodsCut(s, s.layer), intact: intactEra(s.era)});
        // Before the accident the heap still holds its causes, about one block
        // in 400; a kind already in history or held never comes again (§4).
        if (s.front && Number.isSafeInteger(seed) && !found.pure && s.era === 'before' && s.layer === 'dump' &&
          roll(seed, chunk.join(',') + ':' + epoch + ':cell' + index + ':cause') < causeChance) {
          const open = causeIds.filter(id => !s.history.changes.includes(id) && !s.history.destroyed.includes(id) && !s.finds.some(p => p.kind === id));
          if (open.length) found.discovery = {find: {kind: open[Math.floor(roll(seed, chunk.join(',') + ':' + epoch + ':cell' + index + ':cause-kind') * open.length)], variant: 'standard'}};
        }
        // Toward the singularity a block may hold an element capsule not yet registered (§4).
        if (s.front && Number.isSafeInteger(seed) && !found.pure && isVoid(s.layer) &&
          roll(seed, chunk.join(',') + ':' + epoch + ':cell' + index + ':void-capsule') < capsuleChance(voidDepth(seed, chunk)))
          found.discovery = {kind: 'capsule', sample: roll(seed, chunk.join(',') + ':' + epoch + ':cell' + index + ':void-sample'), rare: true};
        found.id = chunk.join(',') + ':' + epoch + ':' + index + '@' + (seed ?? 0) + stageTag(session.world);
        found.where = {chunk, epoch, cell: operation.cell, seed: seed ?? 0};
      }
    }
    switch (type) {
      case 'blast':
        if (!session || !Number.isInteger(operation.wear) || operation.wear < 0) throw Error('폭발 저장 오류');
        s.drillCondition = Math.max(0,(s.drillCondition ?? 100)-operation.wear);
        break;
      case 'checkpoint':
        break;
      case 'pickup': {
        if (!s.front || !session || ![0,1,2].includes(operation.item)) throw Error('회수할 수 없습니다.');
        s.cargo ??= [0,0,0];
        const entry = s.discoveries.find(entry => entry.item === operation.item);
        if (entry?.count === Number.MAX_SAFE_INTEGER || s.cargo[operation.item] === Number.MAX_SAFE_INTEGER)
          throw Error('회수 기록 한도에 도달했습니다.');
        s.cargo[operation.item]++;
        if (entry) entry.count++;
        else s.discoveries.push({item:operation.item, count:1});
        break;
      }
      case 'fire-ceramic':
        if (!s.front || s.rocks < ceramicRocks(s)) throw Error('가열할 암석이 부족합니다.');
        spendRocks(s, ceramicRocks(s));
        s.ceramic = (s.ceramic ?? 0) + 1;
        break;
      case 'repair':
        // Each repair wears the drill's maximum down by 0-3%; it mends only to the new maximum.
        // A drill worn to the end is rebuilt whole for rebuildCeramic.
        if (!s.front || (s.drillCondition ?? 100) >= s.drillMax && s.drillMax > 0 || (s.ceramic ?? 0) < repairCost(s))
          throw Error('수리 조건을 다시 확인해 주세요.');
        s.ceramic -= repairCost(s);
        s.drillMax = s.drillMax <= 0 ? 100 : Math.max(0, s.drillMax - repairWear(s));
        s.drillCondition = s.drillMax;
        break;
      case 'craft-equipment': {
        // Equipment made from collected minerals goes to storage at full durability.
        const cost = craftCost(s, operation?.kind);
        if (!s.front || !cost) throw Error('제작할 수 없는 장비입니다.');
        if (!affords(s, cost)) throw Error('제작 재료가 부족합니다.');
        for (const [id, n] of Object.entries(cost)) spendMineral(s, id, n);
        s.finds.push({id: 'craft-' + s.revision, kind: operation.kind, variant: 'standard', durability: 100});
        break;
      }
      case 'upgrade': {
        // One level of an upgrade, paid with minerals at the level's price.
        const cost = upgrades[operation?.id] && upgradeCost(s, operation.id);
        if (s.front && upgrades[operation?.id] && upgradeLimit(s, operation.id)) throw Error('교환기 입구는 기체 지름보다 클 수 없습니다.');
        if (!s.front || !cost) throw Error('더 강화할 수 없습니다.');
        if (!affords(s, cost)) throw Error('강화 재료가 부족합니다.');
        for (const [id, n] of Object.entries(cost)) spendMineral(s, id, n);
        s.upgrades[operation.id]++;
        break;
      }
      case 'repair-hull': {
        // The hull mends from cargo; the save sets the repaired hull.
        const repair = hullRepairFor(s);
        if (!s.front || !session || !repair || (session.hull ?? 100) >= 100) throw Error('기체를 수리할 수 없습니다.');
        for (const [id, n] of Object.entries(repair.cost)) spendMineral(s, id, n);
        session.hull = Math.min(100, (session.hull ?? 100) + repair.gain);
        break;
      }
      case 'drill':
        if (!s.front || s.drillCondition === 0) throw Error('드릴을 사용할 수 없습니다.');
        // Hot layers wear the drill faster (next/layers.js).
        // What the exchanger swallows wears no drill.
        if (!operation.rest && !swallowed && Math.random() < 0.05 * heatWear(s) * wearScale(s)) s.drillCondition = Math.max(0,(s.drillCondition ?? 100)-2);
        break;
      case 'fire-device': {
        // The fitted, mounted device spends its energy and one point of durability.
        const spec = devices[operation?.device];
        // The mount that fired, or (older tabs) the first working one of the kind.
        const at = Number.isInteger(operation.mount) ? operation.mount
          : fitted(s).find(f => f.piece.kind === operation?.device && working(s, f.at))?.at;
        const piece = spec && working(s, at);
        if (!s.front || !piece || piece.kind !== operation.device) throw Error('원격 장치가 준비되지 않았습니다.');
        if (s.energy < spec.energy) throw Error('에너지 부족 · 필요 ' + spec.energy + ' (보유 ' + s.energy + ')');
        s.energy -= spec.energy;
        piece.durability = Math.max(0, piece.durability - 1);
        break;
      }
      case 'strike':
      case 'crumble':
        // A loose lump breaks apart (docs/dig-genre-mechanics.md §3); like a
        // remote strike, what falls beyond the collector's reach stays there.
        if (!s.front) throw Error('채굴 기록이 바뀌었습니다.');
        break;
      case 'set-layout': {
        // A direction other than front needs its study; so does a shape other than line.
        const layout = {dir: operation?.dir, shape: operation?.shape};
        if (!s.front || !validLayout(layout)) throw Error('드릴 배치를 바꿀 수 없습니다.');
        if (layout.dir !== 'front' && !studied(s, 'drill_direction')) throw Error('드릴 배치 방향 연구가 필요합니다.');
        if (layout.shape !== 'line' && !studied(s, 'drill_shape')) throw Error('드릴 배치 구조 연구가 필요합니다.');
        s.drillLayout = layout;
        break;
      }
      case 'laser':
        if (!s.front || s.drillCondition !== 0 || (s.ceramic ?? 0) >= ceramicPerRepair || s.rocks >= ceramicRocks(s)) throw Error('긴급 채굴 조건이 바뀌었습니다.');
        break;
      case 'collect':
        if (s.front || s.rocks >= 3) throw Error('채굴 기록이 바뀌었습니다.');
        break;
      case 'begin-craft':
        if (s.front || s.rocks < 3 || s.craftReadyAt) throw Error('제작 기록이 바뀌었습니다.');
        s.craftReadyAt = Date.now()+fabricationMs;
        break;
      case 'craft':
        if (s.front || s.rocks < 3 || !s.craftReadyAt || Date.now() < s.craftReadyAt)
          throw Error('제작 조건을 다시 확인해 주세요.');
        spendRocks(s, 3);
        s.craftReadyAt = null;
        s.front = 'drill-1';
        s.drills.push(s.front);
        break;
      case 'transit':
        // The new world's first chunk is the terrain the portal reached.
        // A request without it (an older page) reads it from the strength.
        const beyond = operation.beyond ?? inferBeyond(operation.strength);
        if (!s.front || !beyondKinds.includes(beyond)) throw Error('이동 기록이 바뀌었습니다.');
        // Past the event horizon no portal leads back (docs/dig-black-hole.md §4).
        if (isVoid(s.layer) && (s.session?.world?.deepest ?? 0) >= horizon) throw Error('사건의 지평선 안에서는 포탈을 지날 수 없습니다.');
        // Wagons do not fit through a small portal and stay in the departing chunk.
        if (!((operation.opening ?? operation.radius) >= wagonClearance)) dropWagons(s, [...s.wagons]);
        s.arrivalStrength = operation.strength;
        s.arrivalRadius = operation.radius;
        s.arrivalBeyond = beyond;
        s.trips = (s.trips ?? Number(s.transited)) + 1;
        // The portal opens where it was tuned; untuned it reaches the heap.
        s.layer = s.portalTarget;
        // Earth destinations open on the tuned era; a planet or the black hole is always now.
        s.era = timeless(s.layer) ? 'now' : s.portalEra;
        s.transited = true;
        s.session = null;
        break;
      case 'make-seed': {
        // Elements and one alien find make a life seed (docs/dig-creation.md §3-1).
        const at = s.finds.findIndex(p => p.id === operation?.find && findById(p.kind)?.category === 'alien');
        if (at < 0) throw Error('외계 생명 발견물이 필요합니다.');
        for (const [e, g] of Object.entries(seedElements)) if ((s.elements[e] ?? 0) < g) throw Error('생명 씨앗에 필요한 원소가 부족합니다.');
        if (s.seeds.length >= maxSeeds) throw Error('씨앗을 더 둘 곳이 없습니다.');
        for (const [e, g] of Object.entries(seedElements)) {
          s.elements[e] -= g;
          if (s.elements[e] <= 1e-12) delete s.elements[e];
        }
        const [piece] = s.finds.splice(at, 1);
        s.seeds.push({id: 'seed:' + piece.id, plantedAt: null, layer: null, harvested: false, at: null});
        break;
      }
      case 'plant-seed': {
        // Planted where life can take: a warehouse chunk or a planet's ground (§3-2).
        const seed = s.seeds.find(p => p.id === operation?.id && p.plantedAt === null);
        if (!seed) throw Error('심을 씨앗이 없습니다.');
        const at = session?.world?.center;
        const chunk = vector(at, Number.isSafeInteger) && session.world.chunks.find(c => c.x === at[0] && c.y === at[1] && c.z === at[2]);
        if (!chunk || !(chunk.kind === 'warehouse' || chunk.surface)) throw Error('창고 청크나 행성 지표에서만 심을 수 있습니다.');
        seed.plantedAt = s.marketTime;
        seed.layer = s.layer;
        const cell = Array.isArray(session.pos) && session.pos.map(Math.floor);
        seed.at = Number.isSafeInteger(session.world.seed) && cell?.every(Number.isSafeInteger) ? {world: session.world.seed, pos: cell} : null;
        break;
      }
      case 'harvest-seed': {
        const seed = s.seeds.find(p => p.id === operation?.id);
        if (!seed || seed.harvested || growth(seed, s.marketTime) < 1) throw Error('거둘 생명이 없습니다.');
        seed.harvested = true;
        for (let i = 0; i < harvestYield.coal; i++) grant(s, 'coal');
        for (let i = 0; i < harvestYield.limestone; i++) grant(s, 'rock', 'limestone');
        break;
      }
      case 'keep-study': {
        // One universe keeps a finished study through every later new world (docs/dig-creation.md §4-4).
        const key = operation?.key;
        if (!keptOk(key) || s.universe.kept.includes(key)) throw Error('보존할 수 없는 연구입니다.');
        const id = key.slice(2);
        const done = key[0] === 't' ? !!topics[id] && studied(s, id) && !exchangerTopics.includes(id) : !!automations[id] && s.automation.unlocked.includes(id);
        if (!done) throw Error('끝낸 연구만 보존할 수 있습니다.');
        if (key[0] === 't' && topics[id].needs && !s.universe.kept.includes('t:' + topics[id].needs)) throw Error('앞선 연구를 먼저 보존해야 합니다.');
        if (universeLeft(s.universe) < 1) throw Error('우주가 부족합니다.');
        s.universe = {...s.universe, kept: [...s.universe.kept, key]};
        break;
      }
      case 'raise-law': {
        // One universe lifts a law's cap by one (docs/dig-creation.md §4-5).
        const id = operation?.law;
        if (!laws[id] || (s.universe.raised[id] ?? 0) >= raiseMax) throw Error('더 올릴 수 없는 법칙입니다.');
        if (universeLeft(s.universe) < 1) throw Error('우주가 부족합니다.');
        s.universe = {...s.universe, raised: {...s.universe.raised, [id]: (s.universe.raised[id] ?? 0) + 1}};
        break;
      }
      case 'reroll-laws':
        // One universe draws the next new world's three laws again.
        if (universeLeft(s.universe) < 1) throw Error('우주가 부족합니다.');
        s.universe = {...s.universe, rerolls: s.universe.rerolls + 1};
        break;
      case 'new-world': {
        // Into the singularity: a new universe on laws of the machine's choosing,
        // everything but the records and the memory starting over (§4).
        if (!isVoid(s.layer) || !s.front || !session || voidDepth(session.world?.seed ?? 0, session.world?.center ?? [0, 0, 0]) < singularity)
          throw Error('특이점에 닿지 않았습니다.');
        if (grownCount(s) < 1) throw Error('다 자란 생명이 필요합니다.');
        const offer = lawOffer(s.universe, s.marketSeed);
        const picked = operation?.laws;
        if (!Array.isArray(picked) || picked.length !== pickCount(offer) || new Set(picked).size !== picked.length || !picked.every(id => offer.includes(id)))
          throw Error('고를 수 없는 법칙입니다.');
        const held = Object.entries(s.minerals).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        const lawLevels = {...s.universe.laws};
        for (const id of picked) lawLevels[id] = (lawLevels[id] ?? 0) + 1;
        s.universe = {count: s.universe.count + 1, laws: lawLevels, favored: picked.includes('favored') && held ? held : s.universe.favored,
          kept: s.universe.kept, raised: s.universe.raised, rerolls: s.universe.rerolls};
        s.voidReached++;
        // What a recast clears, and more: research, automation, equipment, the
        // store, the echo, elements, fluids, eras, history and seeds.
        s.upgrades = Object.fromEntries(Object.keys(s.upgrades).map(k => [k, 0]));
        s.minerals = {};
        s.variants = {};
        s.rocks = 0;
        s.cargo = [0, 0, 0];
        s.credits = 0;
        s.bids = [];
        s.wagons = [];
        s.leftBehind = 0;
        s.blocksMined = 0;
        s.sold = {cycle: -1, counts: {}};
        s.topics = freshTopics();
        s.research = [];
        s.researchJob = null;
        // A by-hand challenge done keeps the automation studies (docs/dig-challenges.md §2).
        s.automation = s.challenge.done.includes('by_hand') ? {...freshAutomation(), unlocked: [...s.automation.unlocked], off: [...s.automation.off]} : freshAutomation();
        // Studies kept with the universe currency come back at once (§4-4).
        for (const k of s.universe.kept) {
          const id = k.slice(2);
          if (k[0] === 't' && topics[id] && !s.topics.done.includes(id)) s.topics.done.push(id);
          if (k[0] === 'a' && automations[id] && !s.automation.unlocked.includes(id)) s.automation.unlocked.push(id);
        }
        s.mounts = [];
        s.finds = s.finds.filter(p => findById(p.kind)?.category !== 'equipment');
        s.parts = {};
        s.vault = freshVault();
        s.recast = freshRecast();
        s.resonance = freshResonance();
        s.elements = {};
        s.fluids = freshFluids();
        s.link = null;
        s.history = freshHistory();
        s.seeds = [];
        s.layer = 'dump';
        s.portalTarget = 'dump';
        s.era = 'now';
        s.portalEra = 'now';
        s.drillCondition = 100;
        s.energy = energyCap;
        s.session = null;
        s.transited = false;
        break;
      }
      case 'bounce':
        // Turning back at the singularity: flung out past the horizon, the
        // machine wakes in the heap with its cargo and most of its drill (§5).
        if (!isVoid(s.layer) || !s.front || !session || voidDepth(session.world?.seed ?? 0, session.world?.center ?? [0, 0, 0]) < singularity)
          throw Error('특이점에 닿지 않았습니다.');
        s.voidReached++;
        s.insight.rebirth = true;
        s.layer = 'dump';
        s.era = 'now';
        s.session = null;
        s.transited = false;
        s.drillCondition = Math.round((s.drillCondition ?? 100) * bounceCondition);
        break;
      case 'reboot':
        s.insight.rebirth = true;
        // A rebuilt machine wakes in the heap, wherever it was tuned to.
        s.layer = 'dump';
        s.era = 'now';
        if (operation.loss && !vector(operation.loss,n => n === 0 || n === 1)) throw Error('화물 기록 오류');
        // Continuous mind keeps the drill and the cargo through death (docs/dig-creation.md §2).
        const kept = studied(s, 'continuous_mind');
        if (operation.loss && !kept) s.cargo = (s.cargo ?? [0,0,0]).map((n,i) => Math.max(0,n-operation.loss[i]));
        s.session = null;
        s.transited = false;
        if (!kept) s.drillCondition = Math.floor((s.drillCondition ?? 100)*0.4);
        s.deaths++;
        if (kept && s.deaths >= eternalDeaths && !s.endingsSeen.includes('eternal')) s.endingsSeen.push('eternal');
        break;
      case 'equip': {
        // A piece goes on the chosen mount, or the free one nearest the front
        // (a dropper: the back); whatever held a chosen mount returns to storage.
        const index = s.finds.findIndex(p => p.id === operation?.id);
        const kind = index >= 0 && s.finds[index].kind;
        if (!s.front || !slotOf(kind)) throw Error('장착할 장비가 없습니다.');
        if (kind === 'exchanger' && !studied(s, 'exchanger_drill')) throw Error('교환 드릴 연구가 필요합니다.');
        fitMounts(s);
        const at = operation.mount === undefined ? freeMount(s.mounts, kind) : operation.mount;
        if (!Number.isInteger(at) || at < 0 || at >= s.mounts.length) throw Error('빈 장착 공간이 없습니다.');
        const [piece] = s.finds.splice(index, 1);
        if (s.mounts[at]) {
          delete s.mounts[at].readyAt;
          s.finds.push(s.mounts[at]);
        }
        // It works once mounted, a few seconds of game time later.
        s.mounts[at] = {...piece, readyAt: s.marketTime + (mountSeconds[piece.kind] ?? 0)};
        break;
      }
      case 'unequip': {
        const at = operation?.mount, piece = s.mounts?.[at];
        if (!piece) throw Error('장착된 장비가 없습니다.');
        s.mounts[at] = null;
        delete piece.readyAt;
        s.finds.push(piece);
        break;
      }
      case 'capture': {
        if (!s.front || !session || !Number.isFinite(session.world?.elapsed)) throw Error('포집할 수 없습니다.');
        expireCaptures(s, session.world.elapsed);
        const head = s.captures[0];
        if (!head || head.id !== operation.id) throw Error('포집 시간이 지났습니다.');
        s.captures.shift();
        if (s.captures[0]) s.captures[0].expiresAt = session.world.elapsed + s.captures[0].seconds;
        const {expiresAt, seconds, ...piece} = head;
        addSpecimen(s, piece);
        break;
      }
      case 'decompose':
        if (!decomposeOne(s, operation)) throw Error('분해할 원료가 없습니다.');
        break;
      case 'decompose-plan': {
        // Several decompositions at once, confirmed by the player to cover a
        // shortfall; all or nothing, each paying its energy.
        const list = operation?.ops;
        if (!s.front || !Array.isArray(list) || !list.length || list.length > maxPlanSteps) throw Error('분해 계획을 실행할 수 없습니다.');
        for (const [i, op] of list.entries()) {
          if (!op || typeof op !== 'object' || !decompositionPreview(s, op)) throw Error('분해할 원료가 바뀌었습니다. 다시 확인해 주세요.');
          if (!linkPiece(s, list.length - i)) {
            if (s.energy < energyCost.decompose) throw Error('에너지 부족 · 필요 ' + energyCost.decompose * list.length);
            s.energy -= energyCost.decompose;
          }
          decomposeOne(s, op);
        }
        break;
      }
      case 'decompose-all': {
        // Everything not kept, as far as the energy buffer goes: parts, items,
        // specimens, then minerals. Kept kinds are never touched.
        let n = 0;
        const queue = decomposeQueue(s);
        for (const [i, op] of queue.entries()) {
          if (!s.front || !decompositionPreview(s, op)) continue;
          if (!linkPiece(s, queue.length - i)) {
            if (s.energy < energyCost.decompose) break;
            s.energy -= energyCost.decompose;
          }
          decomposeOne(s, op);
          n++;
        }
        if (!s.front || !n) throw Error(s.energy < energyCost.decompose && !linkReady(s) ? '에너지 부족 · 필요 ' + energyCost.decompose : '분해할 화물이 없습니다.');
        break;
      }
      case 'keep': {
        // Keeping a kind protects it from decomposing everything.
        const key = operation?.key;
        if (typeof key !== 'string' || !keepKey(key) || typeof operation.on !== 'boolean') throw Error('보관 설정 오류');
        s.keep = s.keep.filter(k => k !== key);
        if (operation.on) s.keep.push(key);
        break;
      }
      case 'sell': {
        // The confirmed price must still be this cycle's offer; otherwise show the new one first.
        const t = s.front && tradeTarget(s, operation);
        const price = t && sellPrice(s, operation);
        if (!price) throw Error('판매할 물품이 없습니다.');
        if (price !== operation.price) throw Error('시세가 바뀌었습니다. 새 가격을 확인해 주세요.');
        t.take();
        if (t.thing.mineral) countSold(s, t.thing.mineral, 1);
        s.credits += price;
        addTrace(s, t.thing);
        s.insight.trades++;
        break;
      }
      case 'sell-all': {
        // Every mineral in the hold that is not kept, at this cycle's offers.
        // The quoted total must still hold; otherwise show the new one first.
        const quote = s.front && sellAllQuote(s);
        if (!quote?.count) throw Error('판매할 광물이 없습니다.');
        if (quote.credits !== operation.credits) throw Error('시세가 바뀌었습니다. 새 가격을 확인해 주세요.');
        for (const id of Object.keys(variants)) {
          if (s.keep.includes('m:' + id)) continue;
          let sold = false;
          let units = 0;
          for (const [variant, n] of Object.entries(variantCounts(s, id)))
            for (let i = 0; i < n; i++) { spendVariant(s, id, variant); sold = true; units++; }
          if (sold) { addTrace(s, {mineral: id}); s.insight.trades++; countSold(s, id, units); }
        }
        s.credits += quote.credits;
        break;
      }
      case 'buy': {
        const offer = s.front && marketStock(s.marketSeed, marketCycle(s.marketTime), mineralIds).find(o => o.item === operation?.item);
        if (!offer) throw Error('구매할 수 없습니다.');
        if (offer.price !== operation.price) throw Error('시세가 바뀌었습니다. 새 가격을 확인해 주세요.');
        if (s.credits - reservedCredits(s) < offer.price) throw Error('크레딧이 부족합니다.');
        s.credits -= offer.price;
        // Paying well over the base value is an urgent purchase.
        const thing = offer.mineral ? {mineral: offer.mineral} : {ceramic: true};
        if (offer.price >= urgentRatio * valueOf(thing).base) s.insight.urgentBuy = true;
        s.insight.trades++;
        if (offer.mineral) {
          if (load(s) >= capacity(s)) throw Error('화물칸이 가득 찼습니다.');
          grant(s, offer.mineral, defaultVariant(offer.mineral));
          if (!s.mineralLog.includes(offer.mineral)) s.mineralLog.push(offer.mineral);
        } else s.ceramic = (s.ceramic ?? 0) + 1;
        s.purchaseCount++;
        break;
      }
      case 'auction': {
        // Minerals go up as a bundle of `count` (10 or more) of one sub-species.
        if (operation?.source === 'm') {
          const n = operation.count;
          if (!s.front || !variants[operation.kind] || !Number.isSafeInteger(n) || n < 10 || n > 1000 ||
            (variantCounts(s, operation.kind)[operation.variant] ?? 0) < n) throw Error('경매에 올릴 수 없습니다.');
          for (let i = 0; i < n; i++) spendVariant(s, operation.kind, operation.variant);
          const piece = {id: 'bundle:' + s.revision, mineral: operation.kind, variant: operation.variant, count: n};
          s.auctions.push({id: piece.id, piece, origin: 'minerals', estimate: auctionEstimate(piece), endsAt: s.marketTime + auctionSeconds});
          break;
        }
        const t = s.front && tradeTarget(s, operation);
        // An unknown material can be listed only once its kind has been analysed.
        if (t?.piece && studies[baseOf(t.piece.kind)] && !s.research.includes(baseOf(t.piece.kind))) throw Error('분석을 마친 물질만 경매에 올릴 수 있습니다.');
        const estimate = t?.piece && auctionEstimate(t.piece);
        if (!estimate) throw Error('경매에 올릴 수 없습니다.');
        t.take();
        s.auctions.push({id: t.piece.id, piece: t.piece, origin: t.origin, estimate, endsAt: s.marketTime + auctionSeconds});
        break;
      }
      case 'cancel-auction': {
        const at = s.auctions.findIndex(a => a.id === operation?.id);
        if (at < 0) throw Error('이미 끝난 경매입니다.');
        const [a] = s.auctions.splice(at, 1);
        unlist(s, a);
        break;
      }
      case 'research': {
        // The element cost is spent when the analysis starts; one analysis runs at a time.
        const study = studies[operation?.kind];
        if (!s.front || !study || s.research.includes(study.kind) || s.researchJob ||
          !s.finds.some(p => baseOf(p.kind) === study.kind)) throw Error('분석할 수 없습니다.');
        const studyCost = researchCost(s, study.cost);
        for (const [e, g] of Object.entries(studyCost)) if ((s.elements[e] ?? 0) < g) throw Error('분석에 필요한 원소가 부족합니다.');
        for (const [e, g] of Object.entries(studyCost)) {
          s.elements[e] -= g;
          if (s.elements[e] <= 1e-12) delete s.elements[e];
        }
        s.researchJob = {kind: study.kind, endsAt: s.marketTime + studyTime(s, study.seconds)};
        break;
      }
      case 'automate': {
        // Credits and element grams are spent at the start; one study at a time.
        const a = automations[operation?.id];
        if (!s.front || !a || s.automation.unlocked.includes(a.id) || s.automation.job) throw Error('연구할 수 없습니다.');
        if (s.credits - reservedCredits(s) < a.credits) throw Error('크레딧이 부족합니다.');
        for (const [e, g] of Object.entries(a.elements)) if ((s.elements[e] ?? 0) < g) throw Error('연구에 필요한 원소가 부족합니다.');
        s.credits -= a.credits;
        for (const [e, g] of Object.entries(a.elements)) {
          s.elements[e] -= g;
          if (s.elements[e] <= 1e-12) delete s.elements[e];
        }
        s.automation.job = {id: a.id, endsAt: s.marketTime + studyTime(s, a.seconds)};
        break;
      }
      case 'gamble': {
        // One draw per gamble count from the market seed, so a reload cannot redraw it.
        const {category, id, multiple} = operation ?? {};
        const base = baseValue(category, id, mineralIds);
        if (!s.front || !base || !validMultiple(multiple)) throw Error('걸 수 없는 대상입니다.');
        const stake = base * multiple;
        const pawn = pledge(s, stake);
        if (!pawn) throw Error('담보가 부족합니다.');
        const win = roll(s.marketSeed, 'gamble:' + s.gambleCount++) < winChance;
        if (!win) {
          s.credits -= pawn.credits;
          for (const [m, v, n] of pawn.minerals) for (let i = 0; i < n; i++) spendVariant(s, m, v);
        } else if (category === 'research') {
          if (s.automation.unlocked.includes(id)) s.credits += stake;
          else {
            s.automation.unlocked.push(id);
            if (s.automation.job?.id === id) s.automation.job = null;
          }
        } else if (category === 'mineral') {
          const room = Math.max(0, Math.min(multiple, capacity(s) - load(s)));
          for (let i = 0; i < room; i++) grant(s, id, defaultVariant(id));
          if (room && !s.mineralLog.includes(id)) s.mineralLog.push(id);
          s.credits += (multiple - room) * base;
        } else {
          const f = findById(id), kind = Math.min(multiple, maxPieces);
          for (let i = 0; i < kind; i++) {
            const piece = {id: 'gamble:' + s.gambleCount + ':' + i, kind: id, variant: f.variants[0].variant};
            if (category === 'equipment') piece.durability = 100;
            if (id === 'desk_clock') piece.stoppedAt = 0;
            s.finds.push(piece);
          }
          if (!s.findLog.includes(id)) s.findLog.push(id);
          s.credits += (multiple - kind) * base;
        }
        s.gambleLog.unshift({win, category, id, multiple, stake});
        s.gambleLog.length = Math.min(s.gambleLog.length, 10);
        break;
      }
      case 'build-portal': {
        // The last design of research. Building it shows where all of this began.
        if (!s.front || !researchProgress(s).done) throw Error('연구가 아직 끝나지 않았습니다.');
        if (s.credits - reservedCredits(s) < portalCost.credits) throw Error('크레딧이 부족합니다.');
        for (const [e, g] of Object.entries(portalCost.elements)) if ((s.elements[e] ?? 0) < g) throw Error('포탈 제작에 필요한 원소가 부족합니다.');
        s.credits -= portalCost.credits;
        for (const [e, g] of Object.entries(portalCost.elements)) {
          s.elements[e] -= g;
          if (s.elements[e] <= 1e-12) delete s.elements[e];
        }
        s.portalBuilt = true;
        if (!s.endingsSeen.includes('portal')) s.endingsSeen.push('portal');
        break;
      }
      case 'study-topic': {
        // One topic at a time; its prerequisite first. Element grams are spent at the start.
        const t = topics[operation?.id];
        if (!s.front || !t || !topicShown(s, t.id) || studied(s, t.id) || s.topics.job || (t.needs && !studied(s, t.needs))) throw Error('연구할 수 없는 주제입니다.');
        const topicCost = researchCost(s, t.elements);
        for (const [e, g] of Object.entries(topicCost)) if ((s.elements[e] ?? 0) < g) throw Error('연구에 필요한 원소가 부족합니다.');
        if (s.energy < t.energy) throw Error('에너지 부족 · 필요 ' + t.energy + ' (보유 ' + s.energy + ')');
        s.energy -= t.energy;
        for (const [e, g] of Object.entries(topicCost)) {
          s.elements[e] -= g;
          if (s.elements[e] <= 1e-12) delete s.elements[e];
        }
        s.topics.job = {id: t.id, endsAt: s.marketTime + studyTime(s, t.seconds)};
        break;
      }
      case 'salvage': {
        // Taking an everyday item apart into parts: mechanical, nothing lost.
        const at = s.finds.findIndex(q => q.kind === operation?.find && q.variant === operation.variant);
        const got = at >= 0 ? partsOf(operation.find, operation.variant) : [];
        if (!s.front || !got.length) throw Error('부품으로 나눌 물품이 없습니다.');
        s.finds.splice(at, 1);
        for (const id of got) s.parts[id] = (s.parts[id] ?? 0) + partsEach(operation.find);
        break;
      }
      case 'refire-shards':
        if (!s.front || partCount(s, ['ceramic_shard']) < shardsPerCeramic) throw Error('세라믹 파편이 부족합니다.');
        takeParts(s, ['ceramic_shard'], shardsPerCeramic);
        s.ceramic = (s.ceramic ?? 0) + 1;
        break;
      case 'patch-hull': {
        // A light plate patches the hull; the save sets the patched hull.
        if (!s.front || !session || partCount(s, ['light_plate']) < 1 || (session.hull ?? 100) >= 100) throw Error('기체를 덧댈 수 없습니다.');
        takeParts(s, ['light_plate'], 1);
        session.hull = Math.min(100, (session.hull ?? 100) + plateHull);
        break;
      }
      case 'maintain': {
        // Equipment maintenance, unlocked by studying part structure.
        const piece = s.finds.find(p => p.id === operation?.id) ?? fitted(s).find(f => f.piece.id === operation?.id)?.piece;
        const max = piece?.maxDurability ?? 100;
        if (s.front && piece && max <= 0) throw Error('장비 수명이 다했습니다 · 새로 제작해 주세요.');
        if (!s.front || !studied(s, 'part_structure') || piece?.durability === undefined || piece.durability >= max)
          throw Error('정비할 장비가 없습니다.');
        // Two salvaged mechanical parts can stand in for the minerals.
        if (operation.parts) {
          if (partCount(s, mechanical) < partsPerMaintain) throw Error('정비 재료가 부족합니다.');
          takeParts(s, mechanical, partsPerMaintain);
        } else {
          if (!affords(s, maintainCost)) throw Error('정비 재료가 부족합니다.');
          for (const [id, n] of Object.entries(maintainCost)) spendMineral(s, id, n);
        }
        // Maintenance wears the piece's maximum down by 0-3% as a repair does.
        piece.maxDurability = Math.max(0, max - repairWear(s));
        piece.durability = Math.min(piece.maxDurability, piece.durability + maintainGain);
        break;
      }
      case 'time-away': {
        // Research, automation studies and topics run on real time: the time
        // the page was closed or hidden brings each running job's end nearer
        // (at most a day at once). The next settle finishes what is due.
        const seconds = operation?.seconds;
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 86400) throw Error('경과 시간 기록 오류');
        for (const job of [s.researchJob, s.automation.job, s.topics.job])
          if (job) job.endsAt = Math.max(s.marketTime, job.endsAt - seconds);
        break;
      }
      case 'repair-threshold':
        if (!s.automation.unlocked.includes('repair') || !repairThresholds.includes(operation?.value)) throw Error('자동화 설정 오류');
        s.repairBelow = operation.value;
        break;
      case 'automation-switch': {
        if (!s.automation.unlocked.includes(operation?.id) || typeof operation.on !== 'boolean') throw Error('자동화 설정 오류');
        s.automation.off = s.automation.off.filter(id => id !== operation.id);
        if (!operation.on) s.automation.off.push(operation.id);
        break;
      }
      case 'read-film': {
        // Reading uses the film up and leaves the next fragment in the observation log.
        const at = s.finds.findIndex(p => baseOf(p.kind) === 'memory_film');
        if (!s.front || at < 0 || !s.research.includes('memory_film') || s.memoryLog.length >= fragments.length)
          throw Error('판독할 기억막이 없습니다.');
        s.finds.splice(at, 1);
        s.memoryLog.push(s.memoryLog.length);
        // Before the accident, or with the lab journal kept, one fragment more (§2, §4).
        if (filmBonus(s) && s.memoryLog.length < fragments.length) s.memoryLog.push(s.memoryLog.length);
        break;
      }
      case 'add-wagon': {
        // A wagon is built from iron ore and rock.
        // Going past 16 m must be confirmed: the tail can be lost with a collapsing chunk.
        // A nearly full hold grows the train on its own like a snake: no
        // confirmation, only the materials (docs/dig-genre-mechanics.md §2).
        const snake = operation?.snake === true;
        if (snake && (!s.front || load(s) < capacity(s) * 0.9)) throw Error('화물칸이 아직 차지 않았습니다.');
        if (!s.front) throw Error('화물칸을 연결할 수 없습니다.');
        if ((s.minerals.iron ?? 0) < wagonCost.iron || s.rocks < wagonCost.rock) throw Error('화물칸 재료가 부족합니다.');
        if (!snake && trainLength({wagons: [...s.wagons, '']}) > safeLength && !operation.confirm) throw Error('열차가 16m를 넘습니다. 확인 후 다시 연결해 주세요.');
        spendMineral(s, 'iron', wagonCost.iron);
        spendRocks(s, wagonCost.rock);
        s.wagons.push('wagon-' + ++s.wagonCount);
        break;
      }
      case 'remove-wagon': {
        if (!s.wagons.length) throw Error('분리할 화물칸이 없습니다.');
        if (load(s) > capacity(s) - wagonRoom(s)) throw Error('마지막 화물칸에 실린 광물을 먼저 비워 주세요.');
        s.wagons.pop();
        break;
      }
      case 'melt-wagon': {
        // A wagon left in molten rock melts with what it holds (docs/dig-portal-gravity-lava.md §4).
        const index = s.wagons.indexOf(operation?.wagon);
        if (!s.front || index < 0) throw Error('녹을 화물칸이 없습니다.');
        const lost = wagonLoad(s, index);
        s.wagons.splice(index, 1);
        spendLoad(s, lost);
        break;
      }
      case 'cross-chunk': {
        // Only the wagons left in a chunk that just collapsed are lost, with
        // the cargo that no longer fits; the rest of the train stays. That
        // cargo bursts out in every direction from `at`, the edge of the kept
        // world nearest the lost wagons, and lies there to be collected again.
        const lost = operation?.wagons;
        if (!Array.isArray(lost) || lost.some(w => typeof w !== 'string')) throw Error('잃은 화물칸 정보가 올바르지 않습니다.');
        const gone = s.wagons.filter(w => lost.includes(w));
        const before = cargoCounts(s);
        dropWagons(s, gone);
        if (gone.length && vector(operation?.at)) scatterCargo(session, operation.at, 'wagon:' + gone[0] + ':' + s.revision, cargoLost(before, cargoCounts(s)), [0, 1, 2].includes(operation.plane) ? operation.plane : null);
        break;
      }
      case 'bid': {
        // Only an open lot of the current cycle; the bid must top the visible
        // bid and the player's own, and the difference must be free credit.
        const lot = s.front && lotById(s.marketSeed, operation?.lot);
        if (!lot || lot.endsAt - cycleSecondsOf > s.marketTime || s.marketTime >= lot.endsAt) throw Error('입찰할 수 없는 경매입니다.');
        const own = s.bids.find(b => b.lot === lot.id);
        const amount = operation.amount;
        if (!Number.isSafeInteger(amount) || amount < minimumBid(lot, s.marketTime, own?.amount)) throw Error('더 높은 금액을 불러야 합니다.');
        if (s.credits - reservedCredits(s) + (own?.amount ?? 0) < amount) throw Error('크레딧이 부족합니다.');
        if (own) own.amount = amount;
        else s.bids.push({lot: lot.id, amount});
        // Calling no more than the estimate is a cheap bid made at leisure.
        if (amount <= lot.estimate) s.insight.lowBid = true;
        break;
      }
      case 'abandon-challenge':
        if (!s.challenge.active) throw Error('진행 중인 도전이 없습니다.');
        s.challenge = {...s.challenge, active: null};
        break;
      case 'new-cycle': {
        // Only memory starts over: body parts, read films, habits and this run's
        // ending. Work records -- inventory, equipment, research, credits -- remain.
        if (!s.ending) throw Error('엔딩을 본 뒤에 새 회차를 시작할 수 있습니다.');
        // A challenge may start with the cycle; one already done is not run again.
        const challenge = operation?.challenge ?? null;
        if (challenge !== null && (!challengeIds.includes(challenge) || s.challenge.done.includes(challenge))) throw Error('고를 수 없는 도전입니다.');
        s.challenge = {...s.challenge, active: challenge};
        s.insight.rebirth = true;
        s.selfParts = [];
        s.memoryLog = [];
        s.actions = {research: 0, equip: 0, repair: 0};
        s.ending = null;
        s.cycles++;
        // The causes go with the body parts; kept changes stay (docs/dig-time-travel.md §5).
        s.history.destroyed = [];
        s.finds = s.finds.filter(p => !causeIds.includes(p.kind));
        break;
      }
      case 'keep-cause':
      case 'destroy-cause': {
        // A cause held in storage is kept (its change written into the present)
        // or destroyed. Destroying the last of the four folds the world (§4).
        const at = s.finds.findIndex(p => p.id === operation?.id && causeIds.includes(p.kind));
        const kind = at >= 0 && s.finds[at].kind;
        if (!kind || s.history.changes.includes(kind)) throw Error('고를 수 있는 원인이 없습니다.');
        if (type === 'keep-cause') { s.history.changes.push(kind); break; }
        s.finds.splice(at, 1);
        s.history.destroyed.push(kind);
        if (causeIds.every(id => s.history.destroyed.includes(id))) {
          s.history.destroyed = [];
          s.history.paradoxes++;
          // The fold is a reboot: the machine wakes in the heap, now.
          s.insight.rebirth = true;
          s.layer = 'dump';
          s.era = 'now';
          s.session = null;
          s.transited = false;
          s.drillCondition = Math.floor((s.drillCondition ?? 100) * 0.4);
        }
        break;
      }
      case 'emit': {
        // The fitted exchanger lets out a unit of water or lava; the world
        // places the cell (docs/dig-exchanger.md §5).
        const what = operation?.what;
        if (!s.front || !studied(s, 'exchanger_emit') || !swallowing(s) || !['water', 'lava'].includes(what)) throw Error('방출할 수 없습니다.');
        if (s.fluids[what] < 1) throw Error(what === 'water' ? '물이 없습니다.' : '용암이 없습니다.');
        s.fluids[what]--;
        break;
      }
      case 'melt': {
        // Ice through the exchanger comes back as water, one for one (docs/dig-exchanger.md §4).
        const n = operation?.count;
        if (!s.front || !studied(s, 'exchanger_drill') || !Number.isSafeInteger(n) || n < 1) throw Error('녹일 수 없습니다.');
        if (s.fluids.water + n > fluidCap) throw Error('물 보관 한도 ' + fluidCap);
        spendMineral(s, 'water_ice', n);
        s.fluids.water += n;
        break;
      }
      case 'route': {
        // Turn sorting of one mineral kind into the store on or off.
        const id = operation?.mineral;
        if (!s.topics.done.includes('sort_portal') || !mineralIds.includes(id)) throw Error('분류 포탈을 아직 쓸 수 없습니다.');
        s.vault.route = operation.on ? [...new Set([...s.vault.route, id])] : s.vault.route.filter(k => k !== id);
        break;
      }
      case 'withdraw': {
        // Back into the hold, as far as it has room, as the default sub-species.
        const id = operation?.mineral, n = Math.min(operation?.count ?? 0, inVault(s, id), Math.max(0, capacity(s) - load(s)));
        if (!Number.isSafeInteger(operation?.count) || operation.count < 1 || n < 1) throw Error('꺼낼 수 없습니다.');
        s.vault.minerals[id] -= n;
        if (!s.vault.minerals[id]) delete s.vault.minerals[id];
        if (id === 'rock') s.rocks += n;
        else s.minerals[id] = (s.minerals[id] ?? 0) + n;
        break;
      }
      case 'set-portal-era':
        // The era dial (docs/dig-time-travel.md §2), once tuning IV is studied.
        if (!studied(s, eraTopic) || !dialEras.includes(operation?.era)) throw Error('아직 조율할 수 없는 시대입니다.');
        s.portalEra = operation.era;
        break;
      case 'set-portal-target':
        // Where the next portal leads: the heap or an Earth layer research has opened.
        if (!layerOpen(s, operation?.layer)) throw Error('아직 조율할 수 없는 목적지입니다.');
        s.portalTarget = operation.layer;
        break;
      case 'resonate': {
        // A window opens on a solid block near the machine once its time has
        // come; it closes after 13 s of game time (docs/dig-resonance.md).
        const cell = operation?.cell, r = s.resonance;
        if (!s.front || !session?.pos || !vector(cell, Number.isSafeInteger) || s.marketTime < r.nextAt || resonantNow(s))
          throw Error('공명이 아직 일어나지 않았습니다.');
        const away = Math.hypot(...cell.map((v, i) => v + 0.5 - session.pos[i]));
        const {chunk, index} = cellOwner(...cell);
        const at = session.world?.chunks?.find(c => c.x === chunk[0] && c.y === chunk[1] && c.z === chunk[2]);
        if (away < resonanceNear - 1 || away > resonanceFar + 1 || !at || savedAir(at, index)) throw Error('공명할 수 있는 블록이 아닙니다.');
        r.cell = cell;
        r.until = s.marketTime + resonanceSecondsOf(s);
        r.nextAt = r.until + resonanceGap(s.marketSeed, r.count);
        r.count++;
        break;
      }
      case 'recast': {
        // Melts the frame and casts it again (docs/dig-recast.md): upgrades,
        // minerals, credits, bids, wagons and this cast's blocks go; research,
        // books, automation, endings, pieces and the world stay.
        const gain = echoGain(s);
        if (!s.front || gain < 1) throw Error('아직 재주조로 얻을 잔향이 없습니다.');
        if (!operation.confirm) throw Error('재주조는 확인 후 진행합니다.');
        const echo = s.recast.echo + gain;
        // The echo tree's branches change only here (docs/dig-echo-tree.md §1).
        const tree = operation.tree === undefined ? s.recast.tree : operation.tree;
        if (!validTree(tree, echo)) throw Error('고를 수 없는 가지입니다.');
        s.recast = {count: s.recast.count + 1, echo, mined: s.recast.mined + s.blocksMined, tree: trimTree(tree, echo)};
        s.blocksMined = 0;
        s.upgrades = Object.fromEntries(Object.keys(s.upgrades).map(k => [k, 0]));
        s.minerals = {};
        s.variants = {};
        s.rocks = 0;
        s.vault = {...s.vault, minerals: {}};
        s.cargo = [0, 0, 0];
        s.credits = 0;
        s.bids = [];
        s.wagons = [];
        s.leftBehind = 0;
        s.sold = {cycle: -1, counts: {}};
        for (const [id, n] of Object.entries(recastKit(echo, picked(s, 'quick_start')))) {
          if (id === 'rock') s.rocks += n;
          else s.minerals[id] = (s.minerals[id] ?? 0) + n;
        }
        if (picked(s, 'seed_money')) s.credits = seedMoney * echo;
        s.energy = Math.min(s.energy, energyCapOf(s));
        break;
      }
      case 'pick-branch': {
        // A tier just opened takes its first pick at once; a picked tier waits
        // for the next recast (docs/dig-echo-tree.md §1).
        const {tier, side} = operation ?? {};
        if (!s.front || !Number.isSafeInteger(tier) || tier < 0 || tier >= treeOpen(s.recast.echo) || (side !== 'a' && side !== 'b'))
          throw Error('고를 수 없는 가지입니다.');
        if (s.recast.tree[tier]) throw Error('가지는 재주조 때 바꿉니다.');
        const tree = [...s.recast.tree];
        while (tree.length < tier) tree.push(null);
        tree[tier] = side;
        s.recast = {...s.recast, tree};
        break;
      }
      case 'take-stored': {
        // An item of a single-substance store: it lay in the saved world and is
        // gone from the one sent now; it becomes its store's one kind.
        const [cx, cy, cz] = Array.isArray(operation?.chunk) ? operation.chunk : [];
        const at = w => w?.chunks?.find(c => c.x === cx && c.y === cy && c.z === cz);
        const prior = at(s.session?.world), next = at(session?.world);
        const had = prior?.items?.some(i => i.id === operation.id && i.stored);
        const still = next?.items?.some(i => i.id === operation.id);
        const seed = session?.world?.seed, epoch = prior?.epoch ?? 0;
        const store = Number.isSafeInteger(seed) && pureStore(seed, [cx, cy, cz], epoch, s.era);
        if (!s.front || !had || still || !store) throw Error('회수할 수 있는 물품이 없습니다.');
        const key = 'store:' + [cx, cy, cz].join(',') + ':' + epoch + ':' + operation.id + '@' + seed;
        addSpecimen(s, storedPiece(store, key));
        notePure(s, store.type === 'capsules' ? 'c:' + store.element : 'f:' + store.kind);
        break;
      }
      case 'collect-ejected': {
        // The piece must lie in the saved world and be gone from the one sent now;
        // a full train still cannot take it back.
        // A loose cluster's lump the world made before its first save is rebuilt
        // from the arrival chunk (only while nothing of the new world is saved yet).
        const prior = (s.session?.world?.chunks ?? []).flatMap(c => c.ejected ?? []).find(e => e.id === operation?.id) ??
          (!s.session && s.arrivalBeyond === 'loose' && typeof operation?.id === 'string' && operation.id.startsWith('loose:0,0,0:0:') &&
            Number.isSafeInteger(session?.world?.seed) &&
            looseLumps(session.world.seed, [0, 0, 0], 0, tableLayer(session.world.layer ?? s.layer, s.era)).find(e => e.id === operation.id) || undefined) ??
          // Likewise a piece lying on a planet's surface at arrival.
          (!s.session && isPlanet(s.layer) && typeof operation?.id === 'string' && operation.id.startsWith('surface:0,0,0:0:') &&
            Number.isSafeInteger(session?.world?.seed) &&
            surfaceFinds(session.world.seed, s.layer).find(e => e.id === operation.id) || undefined) ??
          // And a piece of the accident day's item rain.
          (!s.session && s.era === 'accident' && typeof operation?.id === 'string' && /^rain:\d{1,2}$/.test(operation.id) &&
            Number(operation.id.slice(5)) < rainMax && Number.isSafeInteger(session?.world?.seed) &&
            {piece: rainPiece(session.world.seed, Number(operation.id.slice(5)))} || undefined);
        const still = (session?.world?.chunks ?? []).some(c => (c.ejected ?? []).some(e => e.id === operation?.id));
        if (!s.front || !prior || still) throw Error('회수할 수 있는 조각이 없습니다.');
        if (load(s) >= capacity(s)) throw Error('화물칸이 가득 찼습니다.');
        if (prior.piece) addSpecimen(s, prior.piece);
        else {
          grant(s, prior.mineral, prior.variant, prior.count ?? 1);
          if (!s.mineralLog.includes(prior.mineral)) s.mineralLog.push(prior.mineral);
        }
        break;
      }
      case 'reset':
        // A new game starts at the first stage: its body is the first size.
        Object.assign(s, fresh(), { revision: s.revision });
        delete s.stage;
        break;
      case 'rescale': {
        // The body doubled (or shrank back): the world was halved (or
        // doubled) around it, one stage (docs/dig-genre-mechanics.md §5-2).
        // What the save keeps as cells follows the world.
        const to = operation?.stage, from = stageOf(s);
        if (!session || !Number.isSafeInteger(to) || Math.abs(to - from) !== 1 || (session.world?.stage ?? 0) !== to ||
          Math.sign(stageFor(s) - from) !== to - from) throw Error('단계 전환 기록이 바뀌었습니다.');
        const move = to > from ? downCell : c => c.map(v => 2 * v + 15);
        if (s.resonance?.cell) s.resonance.cell = move(s.resonance.cell);
        for (const seed of s.seeds ?? [])
          if (seed.at && seed.at.world === session.world.seed) seed.at = {...seed.at, pos: move(seed.at.pos)};
        s.stage = to;
        break;
      }
      default:
        throw Error('알 수 없는 저장 요청입니다.');
    }
    // One mining event pays its base and companion together, after validation.
    if (found?.pure) notePure(s, 'm:' + found.base);
    if (found) s.blocksMined++;
    // A resonant block broken in its window pays a lump of its mineral.
    const r = s.resonance;
    if (found && r.cell && found.where.cell.every((v, i) => v === r.cell[i])) {
      if (resonantNow(s)) {
        const id = lumpMineral(found.base);
        s.minerals[id] = (s.minerals[id] ?? 0) + lumpSize(cellsPerStroke(s), s) * stageYield(s);
        if (!s.mineralLog.includes(id)) s.mineralLog.push(id);
        r.caught++;
      }
      r.cell = null;
    }
    // Breaking the block recovers energy from its dust; past the cap it is lost.
    // A swallowed block is not broken to dust: no energy comes back (§4).
    if (found && s.front && energyGain[type] && !swallowed) addEnergy(s, energyGain[type]);
    // Broken from afar (remote devices) beyond the collector's reach, the yield
    // drops where the block was. Drills cut what they touch, so they always collect.
    const far = remoteTypes.has(type) && !!(found?.where && session?.pos &&
      Math.hypot(...found.where.cell.map((v, i) => v + 0.5 - session.pos[i])) > collectorRange(s));
    // A cell of a later stage pays 8 times as much a stage.
    const many = stageYield(s), heap = many > 1 ? {count: many} : {};
    for (const [id, variant, tag = ''] of found ? [[found.base, found.baseVariant], [found.companion, found.companionVariant], [found.bonus, null, ':heat']] : []) {
      if (!id) continue;
      if (far) {
        eject(session, found.where, found.id + ':' + id + tag, {mineral: id, variant: variant ?? defaultVariant(id), ...heap}, false);
        continue;
      }
      // A sorted kind goes through the small portal into the store, hold or not;
      // a swallowed block goes there whole.
      if (swallowed || routes(s, id)) {
        sortAway(s, id, many);
        if (!s.mineralLog.includes(id)) s.mineralLog.push(id);
        continue;
      }
      // With the machine and wagons full, the piece stays where it was mined.
      // A full sealed train takes nothing more: the piece is flung out of the machine.
      if (load(s) >= capacity(s)) {
        s.leftBehind++;
        eject(session, found.where, found.id + ':' + id + tag, {mineral: id, variant: variant ?? defaultVariant(id), ...heap});
        continue;
      }
      grant(s, id, variant, many);
      if (!s.mineralLog.includes(id)) s.mineralLog.push(id);
    }
    const d = found?.discovery;
    if (d && 'self' in d) {
      // A part of the machine itself rejoins the body at once; it is never stored or traded.
      const part = nextPart(s.selfParts, d.self);
      if (part) s.selfParts.push(part);
      // The last part brings back the last memory; the ending is fixed then.
      if (part && s.selfParts.length === selfParts.length) {
        s.ending = chooseEnding(s.actions);
        if (!s.endingsSeen.includes(s.ending)) s.endingsSeen.push(s.ending);
        // The cycle ran to its ending with the ban kept: the challenge is done.
        if (s.challenge.active) s.challenge = {active: null, done: [...s.challenge.done, s.challenge.active]};
      }
    } else if (d?.kind === 'capsule') {
      const element = capsuleElement(d.sample, s.elementLog, d.rare ? capsuleGuarantee : s.capsuleMisses);
      s.capsuleMisses = s.elementLog.includes(element) ? s.capsuleMisses + 1 : 0;
      // An unstable capsule waits in the capture queue; once secured it keeps its form.
      const piece = d.form ? {id: found.id, kind: 'capsule', element, form: d.form} : {id: found.id, kind: 'capsule', element};
      if (d.form) s.captures.push({...piece, seconds: capsuleForms[d.form].seconds, expiresAt: null});
      else if (far) eject(session, found.where, piece.id, {piece}, false);
      else if (load(s) >= capacity(s)) eject(session, found.where, piece.id, {piece});
      else addSpecimen(s, piece);
    } else if (d) {
      // Past the first stage only finds of the machine's size drop (tiers.js).
      const piece = d.find ? {id: found.id, ...d.find} : {id: found.id, kind: d.kind, variant: d.variant};
      piece.kind = dropKind(piece.kind, stageOf(s));
      const rule = captureRule(piece);
      if (rule) s.captures.push({...piece, seconds: rule.seconds, expiresAt: null});
      else if (far) eject(session, found.where, piece.id, {piece}, false);
      else if (load(s) >= capacity(s)) eject(session, found.where, piece.id, {piece});
      else addSpecimen(s, piece);
    }
    // Moving to another space or rebooting leaves pending finds behind.
    if (['transit', 'reboot', 'bounce', 'new-world', 'reset'].includes(type)) s.captures = [];
    else if (session && Number.isFinite(session.world?.elapsed)) expireCaptures(s, session.world.elapsed);
    if (type === 'collect' && s.rocks === 3) s.craftReadyAt = Date.now()+fabricationMs;
    const counter = counterFor(type, operation);
    if (counter) s.actions[counter]++;
    if (type !== 'reset') {
      advanceMarket(s, session?.world);
      settleAuctions(s);
      settleBids(s);
      finishResearch(s);
      finishAutomation(s);
      finishTopic(s);
      // The third seed fully grown brings life creation, once (docs/dig-creation.md §3).
      if (grownCount(s) >= lifeSeeds && !s.endingsSeen.includes('life')) s.endingsSeen.push('life');
      noticeTraces(s);
    }
    return true;
}

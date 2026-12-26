import { bank, clock } from './offline.js';
import { challenges, challengeIds, banned, researchCost } from './challenges.js';
import { bankCapOf, longRestCap, studyTime, picked as treePicked, tiers as treeTiers, branches as treeBranches, treeOpen, trimTree } from './echo-tree.js';
import { formatNumber, setNotation, notation } from './numbers.js';
import { clueSteps, withWarehouseLine } from './pure.js';
import { intersectStone } from './rock-shapes.js';
import { cargoLoss } from './hazards.js';
import { legacyFound, legacyCode, editionHref } from './legacy.js';
import { cargoNames } from './chunk-terrain.js';
import { createWorld, forward, offset, portalRayDistance, blockingCells, crossesOpening, portalSide } from './world.js';
import { stageOf, stageFor, sizeScale, stageYield } from './upgrades.js';
import { downscale, upscale, downPoint, upPoint } from './rescale.js';
import { upgrades, upgradeIds, upgradeCost, level, nextGoal, bodyRadius, bodyScale, cellsPerStroke, baseRadius, drillCount, drillSize, collectorRange, drillReach, viewReach, growth, lampCount, thrust, turnBoost, fittedCount, milestones, milestonesReached, nextMilestone, mountBonus, rawCut, cutCap, echoBoost, echoStepOf, upgradeLimit, aperture, exchangerBatch, linkSeconds } from './upgrades.js';
import { singularity, horizon, tide, dilation, voidAxis, isVoid } from './void.js';
import { laws, lawIds, lawOffer, lawLevel, lawCap, raiseMax, pickCount, universeCut, universeSale, echoPower, universeLeft } from './universe.js';
import { seedElements, growSeconds, growth as seedGrowth, grownCount, lifeSeeds, stageLabel, harvestYield, livesHere } from './life.js';
import { layers, layerIds, layerOpen, layerDepth, layerEnv, isPlanet, timeless, pressureDamage, heatShield } from './layers.js';
import { inferBeyond, beyondNames } from './beyond.js';
import { inVault, routes, tidiness, tidySteps, sortTopic } from './vault.js';
import { resonanceNear, resonanceFar, resonantNow, offPath, lumpSize, resonanceSecondsOf } from './resonance.js';
import { echoGain, echoBoostOf, blocksToNextEcho, recastKit } from './recast.js';
import { readSave, commit, saveKey, keepKey, decomposeQueue, sellAllQuote, maxWear, fabricationMs, repairCost, rebuildCeramic, variantCounts, decompositionPreview, sellPrice, captureRule, reservedCredits, pledge, planDecompose, maxPlanSteps, diagnoseSave, repairSave, discardSave, shareCode, readShareCode, restoreShare, soldThisCycle, sellSeed, linkReady, swallowing, fluidCap } from './save.js';
import { massText } from './composition.js';
import { currency, marketCycle, cycleSeconds, auctionSeconds, traderOf, traderVoice, marketStock, auctionEstimate, lotsFor, lotById, visibleRival, minimumBid, volumeFree } from './trade.js';
import { slots, slotOf, working as fittedAndWorking, mounting, mountSeconds, fitted, drillInterval, sensorRange, anchorMass } from './equipment.js';
import { mountCount, mountDirections, toWorld } from './mounts.js';
import { flightSeconds } from './turret.js';
import { studies, fragments, topics, topicIds, studied, ceramicRocks, impactShare, maintainCost, maintainGain, topicShown, exchangerTopics } from './research.js';
import { automations, automationIds, isOn, nextThreshold, repairDue } from './automation.js';
import { eras, eraTopic, dialEras, causes, causeIds, historyTouched, collapseLine, formScale } from './era.js';
import { arrivalReading } from './arrival.js';
import { valueCollapse, collapseNotes, showsEndless } from './value.js';
import { stages as insightStages, insightStage, traceKey } from './insight.js';
import { categories, targets, winChance, maxMultiple, maxPieces } from './gamble.js';
import { selfParts, recall, traderLook, lossNote, makerNote, finalMemory, deathEnding } from './self.js';
import { endingById, endings, epilogue, allEndingsSeen, playable, endingCount, counterFor } from './endings.js';
import { portalCost, researchProgress } from './portal.js';
import { createDirector, settings as storySettings } from './story.js';
import { energyCap, energyCapOf, energyCost, autoReserve, spare, reserveChoices } from './energy.js';
import { turn, upright, edgeRate, edge, turnKeys } from './look.js';
import { periodicCell } from './periodic.js';
import { setText, syncRows, syncLines, actionRow, syncOptions, syncChips, costRow, setAction, blocked } from './rows.js';
import { parts, partIds, partsOf, partsEach, mechanical, shardsPerCeramic, plateHull, partsPerMaintain, partCount } from './parts.js';
// Whether the buffer covers an operation's energy, and a short reason when not.
// A held or ready exchanger link carries a decomposition (docs/dig-exchanger.md §2).
const powered = type => (type === 'decompose' && linkReady(save)) || (save?.energy ?? energyCap) >= (energyCost[type] ?? 0);
// Automations and remote devices spend only above the reserve.
const autoPowered = type => spare(save?.energy, energyCost[type] ?? 0, energyReserve);
// Set while a fitted device waits for the reserve, shown in the HUD.
let deviceWaiting = false;
const lowPower = type => '에너지 부족 · 필요 ' + energyCost[type];
import { trainLength, capacity, load, wagonCost, safeLength, wagonsInReset, speedFactor, carFill, wagonOffsets, pointsBack, wagonMeltSeconds, wagonRadius, wagonLookRadius } from './train.js';
import { mineralIds, mineralName, variantName, mineralPiece, mineralTint } from './minerals.js';
import { craftRecipes, craftCost, affords, owned, hullRepairBelow, hullRepairFor, held } from './craft.js';
import { elementSymbols } from './elements.js';
import { specimenById, specimenLabel } from './specimens.js';
import { findById, findLabel, findPiece, clockText, alienNotes } from './finds.js';
import { baseOf, pieceWord } from './tiers.js';
const times = n => n > 1 ? ' ×' + n : '';
import { createView, portalMarker } from './view.js';
import { createView3d, portalPull, exposedCells } from './view3d.js';
import { devices, pickTarget, laserCells, blastCells } from './devices.js';
import { layoutDirs, layoutShapes, layoutProbes, orderCells, reachDistance, notBehind, nearestCells, reachKeep, uniqueCells } from './layout.js';
import { looseLumps } from './crumble.js';
import { createSfx, nextVolume, readVolume, volumeLabel } from './sfx.js';
import { sizeOptions, bigBlock, expandCut } from './blocks.js';
import { zoomMax, viewAngle, zoomTo, nextMode, modeOf, viewLabels } from './viewmode.js';
import { createFx } from './fx.js';
// iOS Safari zooms the page on pinch even with user-scalable=no; its own
// gesture events are cancelled so only the camera zooms (pointer events).
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, e => e.preventDefault(), {passive: false});
// Block sizes per region: the scale its chunk was first seen with, else the
// body's scale now (a chunk not loaded yet will take it when it appears).
// A scaled chunk gives its grain frame instead (blocks.js blockFrame).
const blockOptions = () => {
  const now = bodyRadius(save) / baseRadius;
  return (corner, cell) => world.grainAt(cell) ?? sizeOptions(world.scaleAt(corner) ?? now);
};
const el = (id) => document.getElementById(id);
// The three.js renderer by default; the Canvas 2D ray tracer with ?renderer=2d
// or when WebGL is unavailable.
function makeRenderer(canvas) {
  // The 2D build (/2d/, docs/dig-2d-view.md) installs its own renderer first.
  if (globalThis.digRenderer) return globalThis.digRenderer(canvas);
  if (new URLSearchParams(location.search).get('renderer') !== '2d') {
    try {
      return createView3d(canvas);
    } catch (e) {
      console.warn('WebGL renderer unavailable, using the 2D view', e);
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      return createView(fresh);
    }
  }
  return createView(canvas);
}
// The game while the menu is open: keeps running (default), runs at half
// speed, or pauses. Kept on this device.
const paceKey = 'dig-menu-pace';
const paces = {run: {rate: 1, label: '계속 진행'}, slow: {rate: 0.5, label: '느리게 (50%)'}, pause: {rate: 0, label: '일시정지'}};
let pace = 'run';
try { pace = paces[localStorage.getItem(paceKey)] ? localStorage.getItem(paceKey) : 'run'; } catch { /* storage may be blocked */ }
const showPace = () => { el('pace-setting').textContent = '메뉴를 열면 · ' + paces[pace].label; };
el('pace-setting').onclick = () => {
  pace = {run: 'slow', slow: 'pause', pause: 'run'}[pace];
  try { localStorage.setItem(paceKey, pace); } catch { /* storage may be blocked */ }
  showPace();
};
showPace();
// Reduced motion: follows the device unless the settings menu overrides it
// (auto / on / off, kept on this device). Every motion effect reads this flag.
const motionKey = 'dig-reduced-motion', motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
let motionChoice = 'auto', reducedMotion = false;
try { motionChoice = localStorage.getItem(motionKey) ?? 'auto'; } catch { /* storage may be blocked */ }
function applyMotion() {
  reducedMotion = motionChoice === 'on' || (motionChoice === 'auto' && motionQuery.matches);
  document.body.classList.toggle('reduced', reducedMotion);
  el('motion-setting').textContent = '움직임 줄이기 · ' + {auto: '기기 설정 따름', on: '켬', off: '끔'}[motionChoice] +
    (motionChoice === 'auto' ? (reducedMotion ? ' (켜짐)' : ' (꺼짐)') : '');
}
motionQuery.addEventListener('change', applyMotion);
el('motion-setting').onclick = () => {
  motionChoice = {auto: 'on', on: 'off', off: 'auto'}[motionChoice] ?? 'auto';
  try { localStorage.setItem(motionKey, motionChoice); } catch { /* storage may be blocked */ }
  applyMotion();
};
applyMotion();
// Energy the automations and remote devices leave untouched (kept on this device).
const reserveKey = 'dig-energy-reserve';
let energyReserve = autoReserve;
try { const v = Number(localStorage.getItem(reserveKey)); if (reserveChoices.includes(v) && localStorage.getItem(reserveKey) !== null) energyReserve = v; } catch { /* storage may be blocked */ }
const showReserve = () => { el('reserve-setting').textContent = '자동 소비 에너지 비축 · ' + energyReserve; };
el('reserve-setting').onclick = () => {
  energyReserve = reserveChoices[(reserveChoices.indexOf(energyReserve) + 1) % reserveChoices.length];
  try { localStorage.setItem(reserveKey, String(energyReserve)); } catch { /* storage may be blocked */ }
  showReserve();
};
showReserve();
// Dust (the distance fog and the drifting motes): shown or hidden, kept on this device.
const dustKey = 'dig-show-dust';
let showDust = true;
try { showDust = localStorage.getItem(dustKey) !== '0'; } catch { /* storage may be blocked */ }
const showDustSetting = () => { el('dust-setting').textContent = '먼지 표시 · ' + (showDust ? '켬' : '끔'); };
el('dust-setting').onclick = () => {
  showDust = !showDust;
  try { localStorage.setItem(dustKey, showDust ? '1' : '0'); } catch { /* storage may be blocked */ }
  showDustSetting();
};
showDustSetting();
// Sound: the effects and the drilling hum share one volume (next/sfx.js), kept on this device.
const sfx = createSfx(), soundKey = 'dig-sound-volume';
try { sfx.setVolume(readVolume(localStorage.getItem(soundKey))); } catch { /* storage may be blocked */ }
// Cues are spaced by real time, so a paused menu or a fast-forward never bunches them.
const cue = (kind, power) => sfx.play(kind, performance.now() / 1000, power);
const showSoundSetting = () => { el('sound-setting').textContent = volumeLabel(sfx.volume); };
el('sound-setting').onclick = () => {
  sfx.setVolume(nextVolume(sfx.volume));
  try { localStorage.setItem(soundKey, String(sfx.volume)); } catch { /* storage may be blocked */ }
  showSoundSetting();
  cue('pickup');
};
showSoundSetting();
// Number notation: Korean units (만·억·조) or every digit, kept on this device.
const notationKey = 'dig-number-notation';
try { setNotation(localStorage.getItem(notationKey) ?? 'units'); } catch { /* storage may be blocked */ }
const showNotation = () => { el('number-setting').textContent = '숫자 표기 · ' + (notation() === 'units' ? '만·억' : '전체 숫자'); };
el('number-setting').onclick = () => {
  setNotation(notation() === 'units' ? 'full' : 'units');
  try { localStorage.setItem(notationKey, notation()); } catch { /* storage may be blocked */ }
  showNotation();
  recentAt = goalAt = null;
  hud(true);
};
showNotation();
// Camera trauma from hits (decays over time) and the moment of the last cut.
let trauma = 0, lastCut = -Infinity;
// Pixel effects for mining, hits, portals, drops and pickups (next/fx.js).
const fx = createFx();
// Hull loss gathered since the last hit effect, so a steady press shows as pulses.
let hitPending = 0, lastHitFx = -Infinity;
// The flung pieces seen last frame, to pop in the new ones (noticeDrops).
let dropSeen = new Set(), dropWorld = null;
let canvas = el('scene');
const render = makeRenderer(canvas);
canvas = el('scene');
// Graphics quality: auto or a fixed tier, kept on this device. The 2D view
// has no tiers, so the setting is hidden there.
const qualityKey = 'dig-quality', qualityNames = {auto: '자동', low: '낮음', medium: '보통', high: '높음'};
function showQuality() {
  const q = render.quality?.();
  el('quality-setting').hidden = !q;
  if (q) el('quality-setting').textContent = '화질 · ' + qualityNames[q.choice] + (q.choice === 'auto' ? ' (' + qualityNames[q.tier] + ')' : '');
}
if (render.setQuality) {
  let choice = 'auto';
  try { choice = localStorage.getItem(qualityKey) ?? 'auto'; } catch { /* storage may be blocked */ }
  render.setQuality(choice);
  el('quality-setting').onclick = () => {
    const next = {auto: 'low', low: 'medium', medium: 'high', high: 'auto'}[render.quality().choice] ?? 'auto';
    render.setQuality(next);
    try { localStorage.setItem(qualityKey, next); } catch { /* storage may be blocked */ }
    showQuality();
  };
}
showQuality();
let save,
  fatal = false,
  busy = false,
  panel = false;
let world,
  pos,
  yaw,
  pitch,
  velocity,
  drift,
  sensor,
  anchors,
  timer,
  targetTag,
  entered;
let age = 0,
  previous = 0,
  lastDraw = 0,
  pointer = null,
  audio,
  osc,
  gain;
let contact = null, fracture = null, installedUntil = 0, installedPending = false;
// The block being drilled: its lowest corner, size and how far along the cut is.
let mining = null;
let lastRockGain = -Infinity;
// A hazard alert that wants an answer within seconds (set by the HUD, beeps in frame).
let urgentAlert = false;
let nextHullRepair = 0;
let nextAutomation = 0;
let snagged = null;
// When the drill last touched its target. Debris knocking the hull off the
// face for a moment keeps the target and its progress (contactGrace).
let touchedAt = -Infinity;
const contactGrace = 1.5;
let chainShots = [];
let safeStopUntil = 0, saveFailures = 0;
// Story clues keep their own seen list apart from the save and their own clock,
// which runs only while the page is visible.
const story = createDirector({get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v)});
let storyClock = 0, storyUntil = 0, tradeSeenSince = null;
// The trade drone is small enough for any portal: each trade sends it from the
// hull into the nearest open entrance (or ahead, relaying) and back.
let drones = [];
const droneOut = 1.4, droneAway = 1.2;
function launchDrone() {
  const from = pos.map((v, i) => v + (i === 1 ? 0.6 : 0));
  const gate = world.portals().filter(p => !p.exit).map(p => [p, Math.hypot(...p.point.map((v, i) => v - pos[i]))])
    .filter(([, d]) => d < 40).sort((a, b) => a[1] - b[1])[0]?.[0];
  const to = gate ? gate.point.slice() : offset(from, forward(yaw, pitch + 0.3), 6);
  drones.push({from, to, at: age, gate: !!gate});
}
// Where each drone is now: out along its path, gone through the portal, then back.
function dronePoints() {
  const total = droneOut * 2 + droneAway;
  drones = drones.filter(d => age - d.at < total);
  return drones.flatMap(d => {
    const t = age - d.at;
    const k = t < droneOut ? t / droneOut : t < droneOut + droneAway ? null : 1 - (t - droneOut - droneAway) / droneOut;
    if (k === null) return [];
    const ease = k * k * (3 - 2 * k);
    return [{point: d.from.map((v, i) => v + (d.to[i] - v) * ease + (i === 1 ? Math.sin(Math.PI * k) * 0.8 : 0)), blink: Math.floor(age * 6) % 2 === 0}];
  });
}
let checkpointAge = 0;
let hull = 100;
let hazardVisible = false;
let discoveryNoticeUntil = 0;
let laserJob = null;
// Wagons caught in a chunk that just reset, awaiting saving, and the point
// their cargo bursts out from.
let crossLost = [], crossAt = null;
// The path the wagons follow (newest first) and how long each has sat in lava.
let trail = [], wagonHeat = [];
const cellsPerMetre = 2;
// Whether the new-run button is waiting for its confirming press.
let confirmCycle = false;
// `?seed=N` fixes the seed of every newly created world (N plus the number of
// completed trips), so automated checks see the same terrain on each run.
// Without it each new world draws a random seed. Saved worlds keep their own.
const seedParam = new URLSearchParams(location.search).get('seed');
const fixedSeed = /^\d{1,10}$/.test(seedParam ?? '') ? Number(seedParam) >>> 0 : undefined;
function newSeed(trips) {
  return fixedSeed === undefined ? undefined : (fixedSeed + trips) >>> 0;
}
// Stages (docs/dig-genre-mechanics.md §5-2): once the body has doubled, the
// world is halved around it (next/rescale.js) and so is everything in it
// that is kept as a point, the camera following the body's size; the
// picture stays the same. Back the other way if the body shrinks below its
// first size (a recast). Not on a planet, in the void or in the tutorial,
// whose ground and depths are fixed points: there the grain grows instead.
function rescaleWorld() {
  if (!save?.front || !save.transited || busy || entered || !save.session?.world) return false;
  if (isPlanet(save.layer) || isVoid(save.layer)) return false;
  const from = stageOf(save), to = from + Math.sign(stageFor(save) - from);
  if (to === from) return false;
  const down = to > from, move = down ? downPoint : upPoint, k = down ? 0.5 : 2;
  const session = {hull, pos: move(pos), velocity: velocity.map(v => v * k), drift: drift.map(v => v * k), yaw, pitch, sensor,
    entered: -1, world: (down ? downscale : upscale)(world.snapshot())};
  const path = trail.map(move);
  write({type: 'rescale', stage: to, session}, () => {
    loadWorld();
    trail = path;
    message('기체 ' + sizeScale(save).toFixed(1) + '배 · 채굴량 ×' + stageYield(save).toLocaleString());
  });
  return true;
}
function loadWorld() {
  // A new or reloaded world starts a fresh chunk reference; arriving is not a crossing.
  crossLost = [];
  crossAt = null;
  trail = [];
  wagonHeat = [];
  const session = save?.session;
  contact = fracture = null;
  fx.clear();
  lastRockGain = -Infinity;
  // A drill mounted just now keeps its notice through a reload of the world
  // (a save retried after an error reloads it too).
  if (!save?.front) { installedUntil = 0; installedPending = false; }
  checkpointAge = 0;
  hazardVisible = false;
  discoveryNoticeUntil = 0;
  laserJob = null;
  hull = session?.hull ?? 100;
  world = createWorld(!save?.transited, undefined, save?.arrivalRadius, save?.arrivalStrength, session?.world, undefined, newSeed(save?.trips ?? 0), save?.layer, save?.arrivalBeyond, save?.era ?? 'now', formScale(save), save?.universe);
  // Chunks made before the first frame take the body's size too.
  if (save) world.setBody(bodyRadius(save));
  // A new world is made in the save's stage (upgrades.js stageOf).
  if (save && !session?.world) world.setStage(stageOf(save));
  pos = session?.pos ?? [0.5, 0.5, 0.5];
  velocity = session?.velocity ?? [0, 0, 0];
  drift = session?.drift ?? [0,0,0];
  yaw = session?.yaw ?? 0;
  pitch = session?.pitch ?? 0;
  sensor = session?.sensor ?? false;
  entered = session ? world.portals()[session.entered] : false;
  anchors = [];
  chainShots = [];
  timer = 0;
  targetTag = '';
  touchedAt = -Infinity;
}
// A notice stays up a few seconds, longer for longer text, then fades.
let messageUntil = 0;
// Screen reader announcements for events only, each said once: readouts
// that change every frame (counts, countdowns, sensor strength) are not
// live regions. Urgent ones interrupt; the rest wait their turn.
function announce(text, urgent = false) {
  const box = el(urgent ? 'announce-urgent' : 'announce');
  box.textContent = '';
  // A fresh node, so repeating the same words is still announced.
  requestAnimationFrame(() => { box.textContent = text; });
}
// A held message (the menu summary) is not replaced by routine ones until
// it has been up for a few seconds.
let messageHeld = -Infinity;
function message(text, {hold = false} = {}) {
  if (!hold && age < messageHeld && text) return;
  el('message').textContent = text;
  messageUntil = age + 4 + text.length * 0.04;
  messageHeld = hold ? age + 3.5 : -Infinity;
}
const fade = (node, visible) => node.classList.toggle('shown', visible);
function showDiscoveries() {
  const book = el('discoveries');
  const entries = save?.discoveries ?? [];
  const found = save?.mineralLog ?? [];
  const samples = save?.specimenLog ?? [];
  const items = save?.findLog ?? [];
  const pure = save?.pureLog ?? [];
  book.hidden = !entries.length && !found.length && !samples.length && !items.length && !pure.length;
  if (!panel || book.hidden) {
    book.open = false;
    return;
  }
  const list = el('discovery-list');
  const lines = [...found.map(id => '광물 · ' + mineralName(id)),
    ...samples.map(kind => '시료 · ' + (kind === 'capsule' ? '원소 표본 캡슐' : specimenById(kind).name)),
    ...items.map(kind => '물품 · ' + findById(kind).name + (kind === 'desk_clock' && save.clockLog?.length
      ? ' · 멈춘 시각 ' + save.clockLog.map(clockText).join(', ') : '')),
    ...entries.map(({item,count}) => cargoNames[item] + ' · 누적 회수 ' + count + '개'),
    ...(pure.length ? ['단일 물질 청크 ' + pure.length + '종 · ' + pure.map(pureName).join(', ')] : [])];
  syncLines(list, lines);
}
// Owned sub-species as [mineral, variant, count], in catalog order.
// Decomposer choices: [value, label, units]. Minerals by sub-species, then
// specimens and capsules grouped by identical contents.
function decomposeChoices() {
  const choices = mineralIds.flatMap(id => Object.entries(variantCounts(save, id)).filter(([, n]) => n > 0)
    .map(([v, n]) => ['m:' + id + ':' + v,
      (variantName(id, v) === mineralName(id) ? mineralName(id) : variantName(id, v) + ' (' + mineralName(id) + ')') + ' · ' + n + '개']));
  const count = (list, valueOf, labelOf) => {
    const groups = new Map();
    for (const p of list) {
      const value = valueOf(p);
      if (value) groups.set(value, [(groups.get(value)?.[0] ?? 0) + 1, p]);
    }
    for (const [value, [n, p]] of groups) choices.push([value, labelOf(p) + ' · ' + n + '개']);
  };
  count(save.specimens ?? [], p => 's:' + p.kind + ':' + (p.kind === 'capsule' ? p.element : p.variant),
    p => specimenLabel(p.kind, p.variant, p.element, p.form));
  count(save.finds ?? [], p => findPiece(p.kind, p.variant) && 'f:' + p.kind + ':' + p.variant,
    p => findLabel(p) + (findById(p.kind).setting ? ' (' + findById(p.kind).setting + ')' : ''));
  for (const id of partIds) if (save.parts?.[id]) choices.push(['p:' + id, '부품 · ' + parts[id].name + ' · ' + save.parts[id] + '개']);
  return choices;
}
function decomposeOperation(value) {
  const [source, kind, variant] = value.split(':');
  if (source === 'p') return {type: 'decompose', part: kind};
  if (source === 'm') return {type: 'decompose', mineral: kind, variant};
  if (source === 'f') return {type: 'decompose', find: kind, variant};
  return kind === 'capsule' ? {type: 'decompose', kind, element: variant} : {type: 'decompose', kind, variant};
}
const yieldText = out => elementSymbols.filter(e => out[e]).map(e => e + ' ' + massText(out[e], e)).join(' · ');
// The decomposer has no menu of its own: every cargo row and item detail
// decomposes one piece (docs: 화물 메뉴 분해). The element codex stays.
// One piece decomposed from a choice value ("m:iron:hematite"), with the loss
// said but never explained, and a newly found element announced.
function decomposeValue(value, label) {
  if (!powered('decompose')) { message(lowPower('decompose')); return; }
  const op = decomposeOperation(value), result = decompositionPreview(save, op);
  if (!result) return;
  const known = new Set(save.elementLog ?? []), link = save.link?.until;
  write(op, () => {
    message(label.replace(/ · \d+개$/, '') + ' 분해 · 회수 ' + massText(result.kept) + ' · 손실 ' + massText(result.grams - result.kept) +
      ' (' + lossNote(recall(save)) + ')' + (age < sortingUntil ? ' · 교환 상대: 분류 중' : '') + linkNote(link));
    const first = elementSymbols.find(symbol => result.out[symbol] && !known.has(symbol));
    if (first) {
      discoveryNoticeUntil = age + 2;
      el('discovery-notice').textContent = '원소 도감에 기록됨 · ' + first;
    }
  });
}
// The exchanger's state after an operation that may have opened a link.
function linkNote(before) {
  const l = save?.link;
  if (!l || l.until === before) return '';
  const seconds = Math.round((l.until - Date.now()) / 1000);
  return ' · 교환기 입구 ' + aperture(save).toFixed(1) + ' m · 연결 ' + seconds + '초 (에너지 ' + seconds + ')';
}
function showDecomposer() {
  if (!panel || !save?.front) return;
  const book = el('element-book');
  const log = save.elementLog ?? [];
  book.hidden = !log.length;
  el('element-count').textContent = log.length + ' / ' + elementSymbols.length + '종';
  showElementGrid(log);
  el('element-list').textContent = elementSymbols.filter(symbol => log.includes(symbol))
    .map(symbol => symbol + ' ' + massText(save.elements[symbol] ?? 0, symbol)).join(' · ');
}
// The element codex as a periodic table: found elements filled (brighter
// while some is held), the rest empty cells with their atomic number. The
// list below stays as the readable record; the grid is one image to a reader.
function showElementGrid(log) {
  const grid = el('element-grid');
  if (!grid.children.length) {
    for (const [i, symbol] of elementSymbols.entries()) {
      const [row, column] = periodicCell(i + 1);
      const cell = document.createElement('span');
      cell.style.gridArea = row + ' / ' + column;
      cell.dataset.symbol = symbol;
      cell.dataset.z = String(i + 1);
      grid.append(cell);
    }
  }
  for (const cell of grid.children) {
    const found = log.includes(cell.dataset.symbol), held = (save.elements[cell.dataset.symbol] ?? 0) > 0;
    cell.className = found ? (held ? 'found held' : 'found') : '';
    setText(cell, found ? cell.dataset.symbol : cell.dataset.z);
  }
  grid.setAttribute('aria-label', '주기율표 · 발견 ' + log.length + ' / ' + elementSymbols.length + '종');
}
// Drone trade with machines of other times. Prices hold for one market cycle.
// Every count the player compares is grouped the Korean way (1,234).
const num = n => formatNumber(n);
const credit = n => num(n) + ' ' + currency;
const pieceName = p => p.mineral ? variantName(p.mineral, p.variant) + ' ' + (p.count ?? 1) + '개 묶음' : p.kind === 'capsule' || specimenById(p.kind) ? specimenLabel(p.kind, p.variant, p.element, p.form) : findLabel(p);
function tradeOperation(value) {
  const [source, kind, variant, id] = value.split('|');
  return {source, kind, variant, element: kind === 'capsule' ? variant : undefined, id: id || undefined};
}
function sellChoices() {
  const choices = [];
  for (const id of mineralIds)
    for (const [v, n] of Object.entries(variantCounts(save, id))) if (n > 0)
      choices.push(['m|' + id + '|' + v, (variantName(id, v) === mineralName(id) ? mineralName(id) : variantName(id, v) + ' (' + mineralName(id) + ')') + ' · ' + n + '개']);
  const groups = new Map();
  for (const p of save.specimens) {
    const value = 's|' + p.kind + '|' + (p.kind === 'capsule' ? p.element : p.variant);
    groups.set(value, [(groups.get(value)?.[0] ?? 0) + 1, p]);
  }
  if (save.ceramic) choices.push(['c|ceramic|', '세라믹 · ' + save.ceramic + '개']);
  for (const id of partIds) if (save.parts?.[id]) choices.push(['p|' + id + '|', '부품 · ' + parts[id].name + ' · ' + save.parts[id] + '개']);
  for (const p of save.finds) {
    const c = findById(p.kind).category;
    const value = 'f|' + p.kind + '|' + p.variant + (c === 'equipment' ? '|' + p.id : '');
    groups.set(value, [(groups.get(value)?.[0] ?? 0) + 1, p]);
  }
  for (const [value, [n, p]] of groups)
    choices.push([value, pieceName(p) + (p.durability !== undefined ? ' · 내구도 ' + p.durability + '%' : '') + ' · ' + n + '개']);
  return choices.map(([value, label]) => [value, label, sellPrice(save, tradeOperation(value))]).filter(c => c[2]);
}
// Every piece can go to auction (unknowns once analysed); minerals as bundles of ten.
function auctionChoices() {
  const out = [];
  for (const id of mineralIds)
    for (const [v, n] of Object.entries(variantCounts(save, id))) if (n >= 10)
      out.push(['m|' + id + '|' + v + '|10', variantName(id, v) + ' 10개 묶음', auctionEstimate({mineral: id, count: 10})]);
  for (const p of save.specimens) out.push(['s|' + p.kind + '|' + (p.kind === 'capsule' ? p.element : p.variant) + '|' + p.id, pieceName(p), auctionEstimate(p)]);
  for (const p of save.finds) if (findById(p.kind).category !== 'unknown' || save.research.includes(p.kind))
    out.push(['f|' + p.kind + '|' + p.variant + '|' + p.id, pieceName(p) + (p.durability !== undefined ? ' · 내구도 ' + p.durability + '%' : ''), auctionEstimate(p)]);
  return out.filter(c => c[2]);
}
const fillSelect = syncOptions;
// Log entries are "sold:<id>:<price>:<fee>" or "unsold:<id>"; ids may contain colons.
function tradeLogText(entry) {
  const parts = entry.split(':');
  const lotName = id => { const lot = lotById(save.marketSeed, id); return lot ? pieceName(lot.piece) : '경매품'; };
  if (parts[0] === 'won') return '경매 낙찰 · ' + lotName(parts[1]) + ' · ' + credit(Number(parts[2]));
  if (parts[0] === 'outbid') return '입찰 실패 · ' + lotName(parts[1]) + ' · 예약 해제';
  if (parts[0] === 'research') return '분석 완료 · ' + (findById(parts[1])?.name ?? parts[1]);
  if (parts[0] === 'unsold') return '유찰 · ' + (tradeNames.get(parts.slice(1).join(':')) ?? '경매품') + ' 반환';
  const fee = Number(parts.pop()), price = Number(parts.pop());
  return '낙찰 · ' + (tradeNames.get(parts.slice(1).join(':')) ?? '경매품') + ' · ' + credit(price) + ' (수수료 ' + credit(fee) + ')';
}
const tradeNames = new Map();
// The balance; when value has fully collapsed it reads as endless now and then,
// both at the top of the screen and in the trade section.
function showTopCredits() {
  setText(el('credits-top').firstElementChild, showsEndless(valueCollapse(save), age) ? '∞' : num(save.credits ?? 0));
}
function showCredits() {
  const reserved = reservedCredits(save);
  const text = showsEndless(valueCollapse(save), age) ? '∞ ' + currency
    : credit(save.credits) + (reserved ? ' (예약 ' + credit(reserved) + ')' : '');
  if (el('credits').textContent !== text) el('credits').textContent = text;
}
// The cargo row key a piece belongs to ("m:iron", "s:fluorite", "f:spoon").
function cargoKeyOf(p) {
  if (p.mineral) return 'm:' + p.mineral;
  if (p.kind === 'capsule' || specimenById(p.kind)) return 's:' + p.kind;
  return 'f:' + p.kind;
}
// How many of a cargo row kind the machine holds (0 = 없는 화물).
function heldCount(key) {
  const [src, kind] = key.split(':');
  if (src === 'm') return held(save, kind);
  if (src === 'c') return save.ceramic ?? 0;
  if (src === 's') return save.specimens.filter(p => p.kind === kind).length;
  return save.finds.filter(p => p.kind === kind).length + fitted(save).filter(f => f.piece?.kind === kind).length;
}
function showTrade() {
  const box = el('trade');
  box.hidden = !save?.front;
  if (!panel || box.hidden) return;
  const cycle = marketCycle(save.marketTime);
  // On a planet the quotes come from another universe's market (save.js sellSeed).
  const trader = traderOf(sellSeed(save), cycle), voice = traderVoice(sellSeed(save), cycle, trader.id);
  const reserved = reservedCredits(save);
  showCredits();
  const collapse = valueCollapse(save);
  const left = Math.ceil((cycle + 1) * cycleSeconds - save.marketTime);
  el('trader').textContent = '거래 상대 · 알 수 없음' + (sellSeed(save) !== save.marketSeed ? ' · 다른 우주의 시장' : '') + ' · 신호 #' + trader.signal + ' · 시세 갱신까지 ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') +
    '\n' + traderLook(trader.id, recall(save)) + '\n수신 · "' + voice.line + '" · ' + voice.clue + (collapse ? '\n' + collapseNotes[collapse] : '');
  // What the machine has come to suspect about the other side, step by step.
  const guesses = insightStages.slice(0, insightStage(save) + 1).map(st => st.text);
  syncLines(el('insight-list'), guesses);
  const traced = t => save.insight.traces.includes(traceKey(t)) ? ' · 내 판매 흔적' : '';
  const sells = sellChoices();
  // One line per held kind with its own 판매 (one piece at this cycle's price).
  const sellRows = sells.length ? sells.map(([value, label, price]) => ({key: value, label, price}))
    : [{key: '', label: '판매할 물품 없음'}];
  syncRows(el('sell-list'), sellRows, () => {
    const sell = Object.assign(document.createElement('button'), {type: 'button', className: 'sell'});
    const li = actionRow(sell);
    sell.onclick = () => { if (li.row.key) sellValue(li.row.key, li.row.label); };
    return li;
  }, (li, r) => {
    setText(li.firstChild, r.label);
    li.firstChild.title = r.label;
    const sell = li.querySelector('button');
    sell.hidden = !r.key;
    if (!r.key) return;
    // A mineral sells at full price for its first 50 in a market cycle (next/trade.js).
    const soldId = r.key.startsWith('m|') && r.key.split('|')[1];
    setText(sell, '판매 ' + num(r.price));
    sell.title = '1개 판매 · ' + credit(r.price) + (soldId ? ' · 이번 주기 정가 남은 ' + num(Math.max(0, volumeFree - soldThisCycle(save, soldId))) + '개' : '');
  });
  // One row per kind of cargo on offer: the market's price (구매) and the
  // cheapest open lot of the same kind (경매구매), kinds not held first.
  const stock = marketStock(save.marketSeed, cycle, mineralIds, mineralName);
  const want = new Map();
  const slot = (key, name) => want.get(key) ?? want.set(key, {key, name, offer: null, lot: null}).get(key);
  for (const o of stock) slot(o.mineral ? 'm:' + o.mineral : 'c:' + o.item, o.name).offer = o;
  for (const lot of lotsFor(save.marketSeed, cycle)) {
    const own = save.bids.find(b => b.lot === lot.id)?.amount ?? 0, top = visibleRival(lot, save.marketTime);
    const entry = {id: lot.id, piece: lot.piece, own, top, next: minimumBid(lot, save.marketTime, own), endsAt: lot.endsAt};
    const row = slot(cargoKeyOf(lot.piece), lot.piece.mineral ? mineralName(lot.piece.mineral) : pieceName(lot.piece));
    if (!row.lot || entry.own > row.lot.own || (!row.lot.own && entry.next < row.lot.next)) row.lot = entry;
  }
  const free = save.credits - reserved, full = load(save) >= capacity(save);
  const wantRows = [...want.values()].map(r => ({...r, have: heldCount(r.key)}))
    .map((r, i) => ({...r, order: (r.have ? 1 : 0) * 1000 + i})).sort((x, y) => x.order - y.order);
  syncRows(el('want-list'), wantRows, () => {
    const buy = Object.assign(document.createElement('button'), {type: 'button', className: 'buy'});
    const bid = Object.assign(document.createElement('button'), {type: 'button', className: 'bid'});
    const li = actionRow(buy, bid);
    buy.onclick = () => {
      if (blocked(buy, message)) return;
      const item = li.row.offer?.item;
      const offer = marketStock(save.marketSeed, marketCycle(save.marketTime), mineralIds, mineralName).find(x => x.item === item);
      if (offer) write({type: 'buy', item, price: offer.price}, () => message(offer.name + ' 구매 · ' + credit(offer.price)));
    };
    bid.onclick = () => {
      if (blocked(bid, message)) return;
      const lot = li.row.lot;
      if (lot) write({type: 'bid', lot: lot.id, amount: lot.next}, () => message('경매구매 입찰 · ' + credit(lot.next) + ' 예약'));
    };
    return li;
  }, (li, r) => {
    li.className = r.have ? 'owned' : '';
    const lot = r.lot;
    const text = r.name + (r.have ? ' · 보유 ' + num(r.have) : '') + (lot ? traced(lot.piece) +
      (lot.piece.durability ? ' · 내구도 ' + lot.piece.durability + '%' : '') + ' · 최고 ' + credit(Math.max(lot.top, lot.own)) + (lot.own > lot.top ? ' (나)' : '') +
      ' · 마감 ' + Math.max(0, Math.ceil(lot.endsAt - save.marketTime)) + '초' : '');
    setText(li.firstChild, text);
    li.firstChild.title = text;
    const [buy, bid] = li.querySelectorAll('button');
    const o = r.offer, roomless = o?.mineral && full;
    setAction(buy, !o ? 'locked' : free < o.price || roomless ? 'short' : 'ready', o ? '구매 ' + num(o.price) : '구매',
      !o ? '이번 주기 시장에 없는 물품입니다' : roomless ? '화물칸이 가득 찼습니다' : '크레딧 부족 · ' + credit(o.price));
    buy.title = o ? '구매 · ' + o.name + ' · ' + credit(o.price) + traced(o.mineral ? {mineral: o.mineral} : {ceramic: true}) : '';
    const canBid = lot && free + lot.own >= lot.next;
    setAction(bid, !lot ? 'locked' : canBid ? 'ready' : 'short', lot ? (lot.own ? '올려 ' : '경매구매 ') + num(lot.next) : '경매구매',
      !lot ? '이번 주기 경매에 나온 물품이 없습니다' : '크레딧 부족 · ' + credit(lot.next));
  });
  const auctions = auctionChoices();
  fillSelect(el('auction-source'), auctions.map(([value, label, estimate]) => [value, label + ' · 추정 ' + credit(estimate)]));
  el('auction').disabled = !auctions.length;
  el('auction').textContent = auctions.length ? '경매 등록 · ' + auctionSeconds + '초 뒤 결과' : '경매에 올릴 물품 없음';
  for (const a of save.auctions) tradeNames.set(a.id, pieceName(a.piece));
  const rows = save.auctions.map(a => ({key: a.id, text: pieceName(a.piece) + ' · 추정 ' + credit(a.estimate) + ' · 마감까지 ' + Math.max(0, Math.ceil(a.endsAt - save.marketTime)) + '초'}));
  syncRows(el('auction-list'), rows, () => {
    const cancel = Object.assign(document.createElement('button'), {textContent: '등록 취소'});
    const li = actionRow(cancel);
    cancel.onclick = () => write({type: 'cancel-auction', id: li.row.key}, () => message('경매 취소 · 물품 반환'));
    return li;
  }, (li, r) => setText(li.firstChild, r.text));
  // Once value has collapsed, a settled price is noted as deciding nothing.
  const log = save.tradeLog.slice(0, 5).map(tradeLogText)
    .map(text => collapse && /^(경매 )?낙찰/.test(text) ? text + ' · 아무것도 정해지지 않음' : text);
  syncLines(el('trade-log'), log);
}
// Built-in analysis of unknown materials and reading of memory films.
let memoryUntil = 0;
// Automation studies and their switches, in fixed order, updated in place.
// Research topics in fixed order: studied, studying, open, or waiting on a prerequisite.
// Requirement chips for minerals, elements, energy and credits.
const mineralChips = cost => Object.entries(cost).map(([id, n]) => ({label: mineralName(id), have: owned(save, id), need: n}));
const elementChips = cost => Object.entries(cost).map(([e, g]) => ({label: e, have: save.elements[e] ?? 0, need: g, unit: ' g'}));
const energyChip = need => ({label: '에너지', have: save.energy, need});
const missing = chips => chips.filter(c => c.need !== undefined && c.have < c.need).map(c => c.label);
// Element grams short of a cost, as [symbol, grams] pairs.
const elementShort = cost => Object.entries(cost).filter(([e, g]) => (save.elements[e] ?? 0) < g);
// A short element is no longer a dead end: the action offers to decompose
// what covers it first (docs: auto-decompose before research).
const shortButton = (short, onlyElements) => onlyElements ? '분해 후 연구' : '부족';
const shortLabel = (short, onlyElements) => short.join(', ') + ' 부족' + (onlyElements ? ' · 분해로 채우기' : '');
// The confirm bar: one question, proceed or cancel.
function ask(text, yes, labels = {yes: '분해 후 진행', no: '취소'}) {
  const box = el('ask');
  el('ask-text').textContent = text;
  el('ask-yes').textContent = labels.yes;
  el('ask-no').textContent = labels.no;
  box.hidden = false;
  // The broken-drill card shares the place: it steps aside while this is up.
  el('drill-down').hidden = true;
  el('ask-yes').onclick = () => { box.hidden = true; yes(); hud(true); };
  el('ask-no').onclick = () => { box.hidden = true; message('취소했습니다'); hud(true); };
  el('ask-yes').focus();
}
// What a planned decomposition takes, grouped: "화강암 2개 · 철광 1개".
function planText(ops) {
  const counts = new Map();
  for (const op of ops) {
    const name = op.mineral ? variantName(op.mineral, op.variant) : op.find ? findById(op.find).name
      : op.part ? parts[op.part]?.name ?? '부품' : op.kind === 'capsule' ? '원소 캡슐 ' + op.element : specimenById(op.kind)?.name ?? op.kind;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => name + ' ' + n + '개').join(' · ');
}
// Runs `action` once `cost`'s element grams are there. When some are short,
// plans the decompositions that cover them within the energy the action
// leaves, asks the player, then decomposes and acts.
function withElements(cost, actionEnergy, what, action) {
  const short = elementShort(cost);
  if (!short.length) return action();
  const steps = Math.max(0, Math.floor((save.energy - actionEnergy) / energyCost.decompose));
  const plan = planDecompose(save, cost, steps);
  if (!plan.ops.length || plan.short.length) {
    const energyBound = plan.ops.length >= steps && steps < maxPlanSteps;
    message(short.map(([e]) => e).join(', ') + ' 부족 · ' + (energyBound ? '분해할 에너지가 모자랍니다' : '분해로 얻을 수 있는 물품이 없습니다'));
    return;
  }
  const gained = short.map(([e, g]) => e + ' +' + massText(plan.gained[e] ?? 0, e) + ' (필요 ' + massText(g - (save.elements[e] ?? 0), e) + ')').join(' · ');
  ask(what + '에 필요한 원소가 부족합니다.\n분해: ' + planText(plan.ops) + '\n얻는 원소: ' + gained +
    '\n에너지 ' + plan.ops.length * energyCost.decompose + ' 사용 · 분해 후 바로 진행합니다.', () =>
    write({type: 'decompose-plan', ops: plan.ops}, () => action()));
}
// Ready items first: what can be made or studied now sits at the top, then
// the rest, then what is done, each in catalog order. The order is taken
// when the menu, a tab or a section opens and then held, so a row never
// moves under a finger while it is being read.
let orderEpoch = 0;
const heldOrders = new Map();
function readyFirst(list, keys, rank) {
  const held = heldOrders.get(list);
  if (held?.epoch === orderEpoch && held.keys.length === keys.length && keys.every(k => held.keys.includes(k))) return held.keys;
  const sorted = keys.map((k, i) => [k, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([k]) => k);
  heldOrders.set(list, {epoch: orderEpoch, keys: sorted});
  return sorted;
}
function topicRank(id) {
  const t = topics[id];
  if (studied(save, id)) return 2;
  const ready = !save.topics.job && (!t.needs || studied(save, t.needs)) && save.energy >= t.energy &&
    Object.entries(t.elements).every(([e, g]) => (save.elements[e] ?? 0) >= g);
  return ready ? 0 : 1;
}
function showTopics() {
  showPortalTarget();
  const job = save.topics.job;
  el('topic-status').textContent = job ? '· ' + topics[job.id].label + ' 남은 ' + Math.max(0, Math.ceil(job.endsAt - save.marketTime)) + '초'
    : '· ' + save.topics.done.length + ' / ' + topicIds.filter(id => topicShown(save, id)).length;
  syncRows(el('topic-list'), readyFirst('topics', topicIds.filter(id => topicShown(save, id)), topicRank).map(key => ({key})), () => {
    const act = document.createElement('button');
    act.dataset.ban = 'research';
    const li = costRow(act);
    act.onclick = () => {
      const id = li.row.key, t = topics[id];
      const start = () => write({type: 'study-topic', id}, () => message('연구 시작 · ' + t.label));
      // Short only of element grams: offer to decompose for them.
      if (!save.topics.job && !studied(save, id) && (!t.needs || studied(save, t.needs)) && save.energy >= t.energy && elementShort(t.elements).length)
        return withElements(researchCost(save, t.elements), t.energy, t.label + ' 연구', start);
      if (blocked(act, message)) return;
      start();
    };
    return li;
  }, (li, {key: id}) => {
    const t = topics[id], act = li.lastChild;
    const done = studied(save, id), locked = t.needs && !studied(save, t.needs);
    const chips = done ? [] : [...elementChips(researchCost(save, t.elements)), energyChip(t.energy), {label: studyTime(save, t.seconds) + '초'},
      ...(locked ? [{label: '선행 · ' + topics[t.needs].label}] : [])];
    const short = missing(chips);
    const state = done ? 'done' : job ? 'busy' : locked ? 'locked' : short.length ? 'short' : 'ready';
    li.className = state === 'ready' || done ? 'ready' : '';
    setText(li.firstChild, t.label + ' · ' + t.unlock);
    syncChips(li.children[1], chips);
    // Short labels keep the button beside the name; the chips and a tap say the rest.
    setAction(act, state, done ? '완료' : job?.id === id ? '연구 중' : job ? '대기' : locked ? '잠김' :
      short.length ? shortButton(short, short.every(l => t.elements[l])) : '연구',
      locked ? topics[t.needs].label + ' 연구를 먼저 마쳐야 합니다' : job ? '다른 연구가 진행 중입니다' : shortLabel(short, short.every(l => t.elements[l])));
  });
}
// Equipment maintenance appears once part structure is studied: every worn piece, fitted or stored.
function showParts() {
  const shards = partCount(save, ['ceramic_shard']), plates = partCount(save, ['light_plate']);
  el('parts-title').hidden = !shards && !plates;
  el('refire-shards').hidden = !shards;
  el('refire-shards').textContent = '세라믹 파편 재소성 · 파편 ' + Math.min(shards, shardsPerCeramic) + '/' + shardsPerCeramic + ' → 세라믹 1개';
  el('refire-shards').disabled = shards < shardsPerCeramic;
  el('patch-hull').hidden = !plates;
  el('patch-hull').textContent = '경량 판재로 기체 보강 · 기체 +' + plateHull + '% · 판재 ' + plates + '개';
  el('patch-hull').disabled = hull >= 100;
}
function showMaintain() {
  showParts();
  const on = studied(save, 'part_structure');
  el('maintain-title').hidden = !on;
  const pieces = on ? [...fitted(save).map(f => f.piece), ...save.finds].filter(p => p.durability !== undefined && p.durability < (p.maxDurability ?? 100)) : [];
  // Each maintenance also wears the maximum by up to 3%.
  const rows = pieces.map(p => [p.id, pieceName(p) + ' · 내구도 ' + p.durability + '% / 최대 ' + (p.maxDurability ?? 100) + '% → 최대 ' + maxWear + '% 감소 후 +' + maintainGain + '%']);
  const ok = affords(save, maintainCost) && powered('maintain');
  syncRows(el('maintain-list'), rows.map(([key, text]) => ({key, text})), () => {
    const act = document.createElement('button');
    // Two salvaged mechanical parts can stand in for the minerals.
    const alt = document.createElement('button');
    act.dataset.ban = alt.dataset.ban = 'repair';
    const li = costRow(act, alt);
    act.onclick = () => { if (!blocked(act, message)) write({type: 'maintain', id: li.row.key}, () => message('장비 정비 완료')); };
    alt.onclick = () => { if (!blocked(alt, message)) write({type: 'maintain', id: li.row.key, parts: true}, () => message('부품으로 장비 정비 완료')); };
    return li;
  }, (li, {text}) => {
    setText(li.firstChild, text);
    const chips = [...mineralChips(maintainCost), energyChip(energyCost.maintain)];
    syncChips(li.children[1], chips);
    const parts = partCount(save, mechanical), byParts = parts >= partsPerMaintain && powered('maintain');
    li.className = ok || byParts ? 'ready' : '';
    setAction(li.children[2], ok ? 'ready' : 'short', ok ? '정비' : '부족', '부족 · ' + missing(chips).join(', '));
    const alt = li.lastChild;
    alt.hidden = !parts;
    setAction(alt, byParts ? 'ready' : 'short', '부품 ' + Math.min(parts, partsPerMaintain) + '/' + partsPerMaintain,
      parts < partsPerMaintain ? '기계 부품 ' + (partsPerMaintain - parts) + '개 부족' : '에너지 부족');
  });
}
function showAutomation() {
  const auto = save.automation, job = auto.job;
  el('automation-status').textContent = job ? '· ' + automations[job.id].label + ' 남은 ' +
    Math.max(0, Math.ceil(job.endsAt - save.marketTime)) + '초' : '· ' + auto.unlocked.length + ' / ' + automationIds.length;
  const free = save.credits - reservedCredits(save);
  const automationRank = id => {
    const a = automations[id];
    if (auto.unlocked.includes(id)) return 1;
    return !job && free >= a.credits && powered('automate') && Object.entries(a.elements).every(([e, g]) => (save.elements[e] ?? 0) >= g) ? 0 : 2;
  };
  syncRows(el('automation-list'), readyFirst('automation', automationIds, automationRank).map(key => ({key})), row => {
    const act = document.createElement('button');
    act.dataset.ban = 'automation';
    const li = costRow(act);
    // The repair automation's threshold cycles 30 → 50 → 70 → 90%.
    if (row.key === 'repair') {
      const at = Object.assign(document.createElement('button'), {className: 'threshold', hidden: true});
      at.onclick = () => {
        const value = nextThreshold(save.repairBelow);
        write({type: 'repair-threshold', value}, () => message('자동 드릴 수리 기준 · ' + value + '% 미만'));
      };
      li.insertBefore(at, act);
    }
    act.onclick = () => {
      const id = li.row.key, a = automations[id];
      const free = save.credits - reservedCredits(save);
      if (!save.automation.unlocked.includes(id) && !save.automation.job && free >= a.credits && powered('automate') && elementShort(a.elements).length)
        return withElements(a.elements, energyCost.automate, a.label + ' 연구',
          () => write({type: 'automate', id}, () => message('자동화 연구 시작 · ' + a.label)));
      if (blocked(act, message)) return;
      if (!save.automation.unlocked.includes(id))
        write({type: 'automate', id}, () => message('자동화 연구 시작 · ' + automations[id].label));
      else {
        const on = !isOn(save, id);
        write({type: 'automation-switch', id, on}, () => message(automations[id].label + (on ? ' 켬' : ' 끔')));
      }
    };
    return li;
  }, (li, {key: id}) => {
    const a = automations[id], done = auto.unlocked.includes(id);
    const chips = done ? [] : [{label: '크레딧', have: free, need: a.credits}, ...elementChips(a.elements), energyChip(energyCost.automate), {label: studyTime(save, a.seconds) + '초'}];
    const short = missing(chips);
    const state = done ? 'ready' : job ? 'busy' : short.length ? 'short' : 'ready';
    li.className = done || state === 'ready' ? 'ready' : '';
    setText(li.firstChild, a.label + ' · ' + (id === 'repair' ? a.effect.replace('기준', (save.repairBelow ?? 50) + '%') : a.effect));
    const at = li.querySelector('.threshold');
    if (at) {
      at.hidden = !done;
      setText(at, '기준 ' + (save.repairBelow ?? 50) + '% ▸');
    }
    syncChips(li.children[1], chips);
    setAction(li.lastChild, state, done ? (isOn(save, id) ? '켜짐' : '꺼짐') : job?.id === id ? '연구 중' : job ? '대기' :
      short.length ? shortButton(short, short.every(l => a.elements[l])) : '연구',
      job ? '다른 연구가 진행 중입니다' : shortLabel(short, short.every(l => a.elements[l])));
    if (done) li.lastChild.setAttribute('aria-pressed', String(isOn(save, id)));
  });
}
// Under a challenge the forbidden buttons show locked and say why when pressed
// (docs/dig-challenges.md §4). An automation row bans its study under 기억 없이
// and, once studied, only switching it on under 손으로만.
function banOf(button) {
  if (!save?.challenge?.active) return null;
  let counter = button.dataset.ban, type = null, op = null;
  if (counter === 'automation') {
    const key = button.closest('li')?.row?.key;
    if (save.automation.unlocked.includes(key)) { counter = null; type = 'automation-switch'; op = {on: !isOn(save, key)}; }
    else counter = 'research';
  }
  return banned(save, counter, type, op);
}
function markBans() {
  for (const b of document.querySelectorAll('button[data-ban]')) {
    const ban = banOf(b);
    if (ban) {
      b.dataset.banned = '1';
      b.dataset.state = 'locked';
      b.dataset.reason = ban;
      b.setAttribute('aria-disabled', 'true');
      b.disabled = false;
    } else if (b.dataset.banned) {
      delete b.dataset.banned;
      delete b.dataset.state;
      b.dataset.reason = '';
      b.removeAttribute('aria-disabled');
    }
  }
}
// A locked button says why before its own handler runs (some would first
// decompose for elements).
document.addEventListener('click', e => {
  const b = e.target.closest?.('button[data-banned]');
  if (!b) return;
  e.stopPropagation();
  e.preventDefault();
  message(b.dataset.reason);
}, true);
// Whether a challenge lets an automation press this.
const allowed = (type, op) => !(save && banned(save, counterFor(type, op), type, op));
// Presses one automated button when its condition holds; true when it wrote.
// Units of each mineral auto-sell leaves for crafting and upgrades.
const sellKeep = 20;
function automate() {
  if (isOn(save, 'capture') && save.captures?.length && !el('capture').hidden) { el('capture').click(); return true; }
  if (isOn(save, 'repair') && allowed('repair') && repairDue(save)) {
    if ((save.ceramic ?? 0) >= repairCost(save)) { write('repair', () => message('자동 드릴 수리')); return true; }
    if (save.rocks >= ceramicRocks(save) && powered('fire-ceramic')) { write('fire-ceramic', () => message('자동 세라믹 가열')); return true; }
  }
  const full = load(save) >= capacity(save) * 0.9;
  if (isOn(save, 'wagon') && full && trainLength(save) + 3 <= safeLength &&
    (save.minerals.iron ?? 0) >= wagonCost.iron && save.rocks >= wagonCost.rock) {
    write({type: 'add-wagon'}, () => message('자동 화물칸 연결'));
    return true;
  }
  // Auto-sell skips kept kinds and leaves `sellKeep` of each mineral for crafting.
  if (isOn(save, 'sell') && full) {
    const sellable = mineralIds.filter(m => !save.keep?.includes('m:' + m) && held(save, m) > sellKeep);
    const id = sellable.length ? sellable.reduce((a, b) => held(save, b) > held(save, a) ? b : a) : null;
    const v = id && Object.entries(variantCounts(save, id)).find(([, n]) => n > 0)?.[0];
    const op = v && {source: 'm', kind: id, variant: v};
    const price = op && sellPrice(save, op);
    if (price) { write({type: 'sell', ...op, price}, () => message('자동 판매 · ' + variantName(id, v) + ' · ' + credit(price))); return true; }
  }
  if (isOn(save, 'decompose') && autoPowered('decompose')) {
    const p = save.finds.find(q => ['household', 'artifact', 'alien'].includes(findById(q.kind).category) && findPiece(q.kind, q.variant));
    if (p) { write({type: 'decompose', find: p.kind, variant: p.variant}, () => message('자동 분해 · ' + pieceName(p))); return true; }
  }
  if (isOn(save, 'analyze') && allowed('research') && !save.researchJob && autoPowered('research')) {
    const kind = save.finds.map(p => baseOf(p.kind)).find(k => studies[k] && !save.research.includes(k) &&
      Object.entries(studies[k].cost).every(([e, g]) => (save.elements[e] ?? 0) >= g));
    if (kind) { write({type: 'research', kind}, () => message('자동 분석 시작 · ' + findById(kind).name)); return true; }
    if (!el('read-film').hidden) { el('read-film').click(); return true; }
  }
  if (isOn(save, 'equip') && allowed('equip')) {
    const p = freeMounts() > 0 && save.finds.find(q => slotOf(q.kind) && q.durability > 0 && (q.kind !== 'exchanger' || studied(save, 'exchanger_drill')));
    if (p) { write({type: 'equip', id: p.id}, () => message('자동 장착 · ' + pieceName(p))); return true; }
  }
  if (isOn(save, 'upgrade') && allowed('upgrade')) {
    const id = upgradeIds.map(k => [k, upgradeCost(save, k)]).filter(([, c]) => c && affords(save, c))
      .sort((a, b) => Object.values(a[1]).reduce((n, x) => n + x, 0) - Object.values(b[1]).reduce((n, x) => n + x, 0))[0]?.[0];
    if (id) { write({type: 'upgrade', id}, () => message('자동 강화 · ' + upgrades[id].label + ' ' + level(save, id) + '단계')); return true; }
  }
  return false;
}
// Gambling: a target, a multiple, and the pledge it would take.
const targetName = (category, id) => category === 'mineral' ? mineralName(id) : category === 'research' ? automations[id].label : findById(id).name;
function gambleChoice() {
  const category = el('gamble-category').value, id = el('gamble-target').value;
  const base = targets(category, mineralIds).find(([t]) => t === id)?.[1];
  const multiple = Math.round(Number(el('gamble-multiple').value));
  return {category, id, base, multiple, ok: !!base && multiple >= 1 && multiple <= maxMultiple};
}
function showGamble() {
  const box = el('gamble');
  box.hidden = !save?.front;
  if (!panel || box.hidden) return;
  fillSelect(el('gamble-category'), Object.entries(categories));
  fillSelect(el('gamble-target'), targets(el('gamble-category').value, mineralIds)
    .map(([id, base]) => [id, targetName(el('gamble-category').value, id) + ' · 기준 ' + credit(base)]));
  const c = gambleChoice();
  const stake = c.ok ? c.base * c.multiple : 0;
  const pawn = c.ok && pledge(save, stake);
  el('gamble-preview').textContent = !c.ok ? '배수는 1부터 ' + maxMultiple + '까지입니다.' :
    '담보 ' + credit(stake) + (pawn ? ' = 크레딧 ' + pawn.credits + (pawn.minerals.length ? ' + ' +
      pawn.minerals.map(([m, v, n]) => variantName(m, v) + ' ' + n).join(' · ') : '') : ' · 담보 부족') +
    '\n당첨 확률 ' + Math.round(winChance * 100) + '% · 당첨 시 ' + targetName(c.category, c.id) + ' × ' + c.multiple +
    (c.category === 'item' || c.category === 'equipment' ? ' (실물 최대 ' + maxPieces + '개, 나머지는 크레딧)' : '') + ' · 낙첨 시 담보 소실';
  el('gamble-draw').disabled = !pawn;
  const lines = save.gambleLog.map(e => (e.win ? '당첨' : '낙첨') + ' · ' + targetName(e.category, e.id) + ' × ' + e.multiple + ' · 담보 ' + credit(e.stake));
  syncLines(el('gamble-log'), lines);
}
// The portal design waits at the end of research.
function showPortal() {
  const p = researchProgress(save);
  el('portal-status').textContent = save.portalBuilt ? '· 제작함' : p.done ? '· 제작 가능' : '· 잠김';
  const short = Object.entries(portalCost.elements).filter(([e, g]) => (save.elements[e] ?? 0) < g);
  const poor = save.credits - reservedCredits(save) < portalCost.credits;
  el('portal-preview').textContent = !p.done
    ? '연구의 끝에 열린다 · 분석 ' + p.analyses + ' / ' + Object.keys(studies).length + ' · 자동화 ' + p.automations + ' / ' + automationIds.length
    : '필요 ' + credit(portalCost.credits) + ' · ' + Object.entries(portalCost.elements).map(([e, g]) => e + ' ' + g + ' g').join(' · ') +
      (save.portalBuilt ? '\n이 모든 것은 내가 포탈을 만들면서 시작되었다.' : '');
  el('build-portal').hidden = !p.done;
  el('build-portal').disabled = poor || !powered('build-portal');
  el('build-portal').textContent = short.length ? '원소 부족 · ' + short.map(([e]) => e).join(', ') + ' · 분해로 채우기' : poor ? '크레딧 부족' : !powered('build-portal') ? lowPower('build-portal') : (save.portalBuilt ? '포탈 다시 제작' : '포탈 제작') + ' · 에너지 ' + energyCost['build-portal'];
}
// The gravity sensor reads the field of the chunk the machine is in: whether
// there is one, how strong, and which way relative to the machine's heading.
// Pieces still mounting: which slot and how many seconds until it works,
// with a bar. Game time, so it waits while the menu pauses the game.
function showMounting() {
  const out = el('mounting');
  const busy = save?.front ? fitted(save).map(({at, piece}) => [at, piece, mounting(save, at)]).filter(([, , left]) => left > 0) : [];
  out.hidden = !busy.length && !deviceWaiting;
  if (!busy.length) {
    if (!deviceWaiting) return;
    const text = '원격 장치 대기 · 에너지 ' + energyReserve + ' 비축 중';
    if (out.textContent !== text) out.textContent = text;
    out.style.setProperty('--done', Math.min(1, save.energy / Math.max(1, energyReserve)).toFixed(3));
    return;
  }
  const [, p, left] = busy.sort((a, b) => b[2] - a[2])[0];
  const total = mountSeconds[p.kind] || left;
  const text = '장착 중 · ' + (slots[p.kind]?.label ?? '') + ' ' + Math.ceil(left) + '초' + (busy.length > 1 ? ' 외 ' + (busy.length - 1) : '');
  if (out.textContent !== text) out.textContent = text;
  out.style.setProperty('--done', (1 - left / total).toFixed(3));
}
function showMicro() {
  // A portal forming here reads first: as microgravity that keeps growing.
  // On a planet its weight reads on the same arrow when nothing else does.
  const f = save?.front ? world.forming(pos) ?? world.microgravity(pos) ??
    (world.planetPull ? {dir: [0, -1, 0], strength: world.planetPull / 2, planet: true} : null) : null;
  let text = '';
  // The direction is shown by a see-through 3D arrow around the machine,
  // pointing the field's real way (view3d.js); the text stays here.
  microField = f ? {dir: f.dir, strength: f.strength, forming: !!f.forming} : null;
  if (f?.planet) text = '행성 중력 · 세기 ' + f.strength.toFixed(2);
  else if (f) text = '미세중력 감지 · 세기 ' + f.strength.toFixed(2) + (f.forming ? ' · 점점 강해짐' : f.varied ? ' · 위치마다 변함' : '');
  // A portal onto a loose cluster pulls nothing: the sensor names it instead.
  else if (save?.front && sensor) {
    // A portal onto lava keeps it beyond, but the sensor warns of the heat.
    const near = world.portals().filter(p => !p.exit && Math.hypot(...p.point.map((v, i) => v - pos[i])) <= sensorRange(save));
    if (near.some(p => p.beyond === 'lava')) text = '포탈 감지 · 건너편 용암';
    else if (near.some(p => p.strength === 0)) text = '포탈 감지 · 중력 없음 · 느슨한 군집';
  }
  const out = el('micro');
  if (!out.textContent && text) announce(text.split(' · ')[0]);
  if (out.textContent !== text) out.textContent = text;
  out.hidden = !text;
}
let microField = null;
// The trade screen counts as observed once it has been open and readable for
// three seconds; then the signal and this cycle's quotes may raise a clue.
// Clues show only when nothing else is speaking: not in the intro, with the
// menu open, during an ending, or while a memory line is up.
function showStory(dt) {
  if (!document.hidden) storyClock += dt;
  const trading = panel && save?.front && el('trade').open;
  if (!trading) tradeSeenSince = null;
  else if (tradeSeenSince === null) tradeSeenSince = storyClock;
  else if (storyClock - tradeSeenSince >= 3) {
    const cycle = marketCycle(save.marketTime), trader = traderOf(save.marketSeed, cycle);
    story.emit('trader_signal', trader.id + ':' + trader.signal);
    story.emit('quote_observed', save.marketSeed + ':' + cycle);
  }
  const canShow = !!save?.front && !panel && !document.hidden && age >= memoryUntil && el('ending').hidden;
  const line = story.next(storyClock, canShow);
  const out = el('story-line');
  if (line) {
    out.textContent = line;
    storyUntil = storyClock + storySettings.showSeconds;
  }
  const visible = storyClock < storyUntil;
  fade(out, visible);
}
function showResearch() {
  const box = el('research');
  const owned = [...new Set(save?.finds?.filter(p => studies[baseOf(p.kind)]).map(p => baseOf(p.kind)) ?? [])];
  box.hidden = !save?.front;
  if (!panel || box.hidden) return;
  showTopics();
  showAutomation();
  showPortal();
  const job = save.researchJob;
  el('research-status').textContent = job ? '· 분석 중' : save.research.length ? '· ' + save.research.length + '종 완료' : '';
  const open = owned.filter(k => !save.research.includes(k));
  el('research-preview').textContent = job
    ? '분석 중 · ' + findById(job.kind).name + ' · 남은 ' + Math.max(0, Math.ceil(job.endsAt - save.marketTime)) + '초'
    : open.length ? '완료하면 관측 특성과 안전 상태를 기록하고 경매 등록이 열립니다' : '분석할 미지 물질이 없습니다.';
  syncRows(el('study-list'), open.map(key => ({key})), () => {
    const act = document.createElement('button');
    act.dataset.ban = 'research';
    const li = costRow(act);
    act.onclick = () => {
      const kind = li.row.key;
      // Short only of element grams: offer to decompose for them first.
      if (!save.researchJob && powered('research') && elementShort(researchCost(save, studies[kind].cost)).length)
        return withElements(researchCost(save, studies[kind].cost), energyCost.research, findById(kind).name + ' 분석', () => startStudy(kind));
      if (blocked(act, message)) return;
      startStudy(kind);
    };
    return li;
  }, (li, {key: kind}) => {
    const study = studies[kind], act = li.lastChild;
    const chips = [...elementChips(researchCost(save, study.cost)), energyChip(energyCost.research), {label: studyTime(save, study.seconds) + '초'}];
    const short = missing(chips);
    const state = job ? 'busy' : short.length ? 'short' : 'ready';
    li.className = state === 'ready' ? 'ready' : '';
    setText(li.firstChild, findById(kind).name);
    syncChips(li.children[1], chips);
    const onlyElements = short.length && short.every(l => l !== '에너지');
    setAction(act, state, job?.kind === kind ? '분석 중' : job ? '대기' : short.length ? (onlyElements ? '분해 후 분석' : '부족') : '분석',
      job ? '다른 분석이 진행 중입니다' : short.join(', ') + ' 부족' + (onlyElements ? ' · 분해로 채우기' : ''));
  });
  const films = save.finds.filter(p => baseOf(p.kind) === 'memory_film').length;
  el('read-film').hidden = !save.research.includes('memory_film') || !films || save.memoryLog.length >= fragments.length;
  el('read-film').textContent = '기억막 판독 · ' + films + '장';
  el('read-film').disabled = false;
  const maker = makerNote(recall(save));
  const rows = save.research.map(k => findById(k).name + ' · ' + studies[k].safety + ' · ' + studies[k].traits + (maker ? ' ' + maker : ''));
  syncLines(el('research-list'), rows);
  el('memory-book').hidden = !save.memoryLog.length;
  const lines = save.memoryLog.map(i => fragments[i]);
  syncLines(el('memory-list'), lines);
}
// Ending sequence: an animation per ending with its lines shown in turn.
// Mining keeps running underneath; the player can skip at any time.
let endingRun = null;
// Once, from six kinds of single-substance chunks on, decomposing shows for
// 3 s that the exchange is busy sorting. Seen once per browser, never saved.
let sortingUntil = -Infinity;
const sortingKey = 'dig4-sorting-seen';
function noteSorting() {
  if ((save?.pureLog?.length ?? 0) < clueSteps.exchange) return;
  try { if (localStorage.getItem(sortingKey)) return; localStorage.setItem(sortingKey, '1'); } catch { /* show anyway */ }
  sortingUntil = age + 3;
  setTimeout(() => showMenu(), 3100);
}
function playEnding(id, closing = null) {
  const found = playable(id);
  if (!found) return;
  // From ten kinds of single-substance chunks on, every ending gains one closing line;
  // a challenge finished with it adds one more (docs/dig-challenges.md §1).
  const ending = {...found, lines: [...withWarehouseLine(found.lines, save?.pureLog, tidiness(save)), ...(closing ? [closing] : [])]};
  const box = el('ending'), canvas = el('ending-canvas'), line = el('ending-line'), title = el('ending-title');
  const ctx = canvas.getContext('2d');
  const still = reducedMotion;
  const lineSeconds = 4.5, start = performance.now();
  box.hidden = false;
  title.textContent = '';
  el('ending-skip').textContent = '건너뛰기';
  const run = {stop: false};
  endingRun?.stop && (endingRun.stop = true);
  endingRun = run;
  // The epilogue gives every third dot to one of the three endings.
  const dots = Array.from({length: 140}, (_, i) => ({a: i * 2.399, r: Math.random(), s: 0.3 + Math.random(),
    as: ending.motion === 'all' ? endings[i % 3] : ending}));
  function draw(now) {
    if (run.stop) return;
    const t = (now - start) / 1000;
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const k = still ? 0 : t;
    for (const d of dots) {
      ctx.fillStyle = 'hsla(' + d.as.hue + ',70%,' + (45 + 30 * d.s) + '%,' + (0.25 + 0.45 * d.s) + ')';
      let x, y, size = 1.5 + 2.5 * d.s;
      if (d.as.motion === 'rain') {
        // Memories falling past like unread text.
        x = (d.r * w + d.a * 37) % w;
        y = ((d.s * 90 * k + d.a * 53) % (h + 40)) - 20;
        ctx.fillRect(x, y, 1.5, 10 + 18 * d.s);
        continue;
      }
      if (d.as.motion === 'assemble') {
        // Parts drawn in from the edges to form one body.
        const p = Math.min(1, k / 18 + d.r * 0.2);
        const far = Math.max(w, h) * (0.9 - 0.6 * d.r);
        const near = Math.min(w, h) * 0.18 * (0.6 + 0.4 * d.s);
        const radius = far + (near - far) * p;
        x = w / 2 + Math.cos(d.a) * radius;
        y = h / 2 + Math.sin(d.a) * radius;
      } else if (d.as.motion === 'portal') {
        // Points gather into a square frame that opens wider: a portal being built.
        const side = Math.min(w, h) * (0.15 + 0.3 * Math.min(1, k / 20));
        const along = (d.a * 0.37 + k * 0.05 * d.s) % 4, edge = Math.floor(along), f = along - edge;
        const pull = Math.min(1, k / 10 + d.r * 0.3);
        const tx = [-1 + 2 * f, 1, 1 - 2 * f, -1][edge] * side, ty = [-1, -1 + 2 * f, 1, 1 - 2 * f][edge] * side;
        x = w / 2 + (Math.cos(d.a) * w * 0.6) * (1 - pull) + tx * pull;
        y = h / 2 + (Math.sin(d.a) * h * 0.6) * (1 - pull) + ty * pull;
      } else if (d.as.motion === 'bang') {
        // One point opens outward into everything.
        const p = Math.min(1, k / 8) ** 0.5;
        const radius = Math.max(w, h) * 0.7 * d.r * p + 2;
        x = w / 2 + Math.cos(d.a) * radius;
        y = h / 2 + Math.sin(d.a) * radius;
        size *= 0.5 + p;
      } else if (d.as.motion === 'grow') {
        // Points rise from one seed and spread into a shape of their own.
        const p = Math.min(1, k / 20);
        const spread = Math.min(w, h) * 0.35 * p * d.s;
        x = w / 2 + Math.cos(d.a) * spread * (0.6 + 0.4 * Math.sin(k * 0.3 + d.r * 6));
        y = h * 0.8 - p * h * 0.45 * d.r + Math.sin(d.a) * spread * 0.5;
      } else if (d.as.motion === 'loop') {
        // The same ring every six seconds, each pass a little different.
        const pass = Math.floor(k / 6), f = (k % 6) / 6;
        const radius = Math.min(w, h) * (0.25 + 0.02 * Math.sin(pass * 7.1 + d.a * 3) * (0.5 + d.r));
        const angle = d.a + f * Math.PI * 2;
        x = w / 2 + Math.cos(angle) * radius;
        y = h / 2 + Math.sin(angle) * radius;
      } else {
        // Time turning without end.
        const radius = Math.min(w, h) * (0.05 + 0.45 * d.r);
        const angle = d.a + k * (0.6 - d.r * 0.4);
        x = w / 2 + Math.cos(angle) * radius;
        y = h / 2 + Math.sin(angle) * radius;
      }
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    const i = Math.floor(t / lineSeconds);
    if (i < ending.lines.length) {
      if (line.textContent !== ending.lines[i]) line.textContent = ending.lines[i];
      line.style.opacity = still ? 1 : Math.min(1, (t % lineSeconds) / 0.8, (lineSeconds - t % lineSeconds) / 0.8);
    } else {
      line.textContent = '';
      title.textContent = '엔딩 · ' + ending.title;
      el('ending-skip').textContent = '닫기';
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function closeEnding() {
  if (endingRun) endingRun.stop = true;
  el('ending').hidden = true;
}
// The wagons as drawn: each on the machine's path, front first, sized by the
// cargo-hold upgrade and tinted by how full it is. Past the path's end (just
// after a reload) they line up straight behind the heading.
// Each wagon's centre as drawn, front first.
function wagonSpots() {
  const offsets = wagonOffsets(save).map(d => d * cellsPerMetre * bodyScale(save));
  const path = [pos, ...trail], tail = path[path.length - 1], back = forward(yaw, pitch);
  path.push(tail.map((v, i) => v - back[i] * (offsets[offsets.length - 1] + 1)));
  return pointsBack(path, offsets);
}
function wagonPoses() {
  if (!save?.front || !save.wagons?.length) return [];
  const spots = wagonSpots(), fills = carFill(save).slice(1), radius = wagonLookRadius(save);
  return spots.map((point, i) => point && {point, radius, fill: fills[i] ?? 0, heat: Math.min(1, (wagonHeat[i] ?? 0) / wagonMeltSeconds)}).filter(Boolean);
}
// Cargo train: length against the 16 m chunk side, cargo room and wagons.
let confirmLong = false;
// The quick bar outside the menu: cargo at a glance, drill repair, decompose all.
function showQuick() {
  const box = el('quick');
  box.hidden = !save?.front || panel;
  el('actionbar').classList.toggle('open', panel);
  el('panel-status').hidden = !save?.front || !panel;
  if (!save?.front) return;
  if (panel) { vitals('panel-'); return; }
  const text = '화물 ' + load(save) + ' / ' + capacity(save) + ' · 기체 ' + Math.ceil(hull) + '% · 에너지 ' + save.energy + ' · 드릴 ' + (save.drillCondition ?? 100) + '%' +
    (save.drillMax <= 0 ? ' · 수명 다함, 수리로 재조립 · 세라믹 ' + rebuildCeramic : save.drillMax < 100 ? ' / 최대 ' + save.drillMax + '%' : '');
  if (el('quick-cargo').textContent !== text) el('quick-cargo').textContent = text;
  gauge('cargo', load(save) / Math.max(1, capacity(save)), num(load(save)) + '/' + num(capacity(save)), load(save) >= capacity(save));
  vitals('');
  showRecent();
  showGoal();
}
// Hull, drill and energy: on the quick bar, or on the open menu under prefix 'panel-'.
function vitals(prefix) {
  const condition = save.drillCondition ?? 100;
  gauge(prefix + 'hull', hull / 100, Math.ceil(hull) + '%', hull < 35);
  gauge(prefix + 'drill', condition / 100, save.drillMax <= 0 ? '수명 다함' : condition + '%', condition < 30 || save.drillMax <= 0, save.drillMax / 100);
  gauge(prefix + 'energy', save.energy / energyCapOf(save), num(save.energy), save.energy < energyCost.decompose);
}
let goalAt = null;
function showGoal() {
  if (goalAt === save.revision) return;
  goalAt = save.revision;
  const goal = nextGoal(save, id => owned(save, id)), box = el('gauge-goal');
  box.hidden = !goal;
  if (!goal) return;
  const name = upgrades[goal.id].label + ' ' + goal.level + '단계';
  gauge('goal', goal.progress, goal.ready ? name + ' · 가능' : name + ' · ' + Math.floor(goal.progress * 100) + '%', false);
  box.classList.toggle('ready', goal.ready);
  box.setAttribute('aria-label', '다음 목표 · ' + name + (goal.ready ? ' · 강화 가능' : ' · ' + mineralName(goal.scarce) + ' 부족'));
}
el('gauge-goal').onclick = () => {
  openMenu();
  el('tab-work').click();
  openSection('workshop');
};
// Recently picked up: every kind with a storage key (minerals, items that
// can be taken apart, specimens, parts) whose count rose moves to the front.
// The three newest show beside the menu button with decompose and keep.
let recentKeys = [], lastCounts = null;
function cargoCounts(s) {
  const counts = new Map(), label = new Map(), add = (key, name, n = 1) => {
    counts.set(key, (counts.get(key) ?? 0) + n);
    label.set(key, name);
  };
  for (const id of mineralIds) if (held(s, id)) add('m:' + id, mineralName(id), held(s, id));
  for (const p of s.finds ?? []) if (findPiece(p.kind, p.variant)) add('f:' + p.kind, findById(p.kind).name);
  for (const p of s.specimens ?? []) add('s:' + p.kind, p.kind === 'capsule' ? '원소 캡슐' : pieceName(p));
  for (const id of partIds) if (s.parts?.[id]) add('p:' + id, parts[id].name, s.parts[id]);
  return {counts, label};
}
function noteRecent() {
  if (!save?.front) return;
  const {counts} = cargoCounts(save);
  if (lastCounts) for (const [key, n] of counts) if (n > (lastCounts.get(key) ?? 0)) recentKeys = [key, ...recentKeys.filter(k => k !== key)].slice(0, 8);
  recentKeys = recentKeys.filter(k => counts.get(k));
  lastCounts = counts;
}
let recentAt = null;
// The recent pickups rise above the action bar; what sits above the bar
// (alerts, the train strip, the story line) starts above them instead.
if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
  document.querySelector('main').style.setProperty('--rise', el('recent').offsetHeight + 'px');
}).observe(el('recent'));
function showRecent() {
  // Only when the save changed (or energy moved, for the decompose state).
  const stamp = save.revision + ':' + save.energy;
  if (recentAt === stamp) return;
  recentAt = stamp;
  noteRecent();
  const {counts, label} = cargoCounts(save);
  // Past the first stage minerals count in pieces of the machine's size (tiers.js pieceWord).
  const stage = stageOf(save), unit = 8 ** stage;
  const text = key => key.startsWith('m:') && stage ? label.get(key) + ' ' + pieceWord(stage) + ' ' + num(Math.floor((counts.get(key) ?? 0) / unit))
    : label.get(key) + ' ' + num(counts.get(key) ?? 0);
  const rows = recentKeys.slice(0, 3).map(key => ({key, count: counts.get(key) ?? 0, text: text(key)}));
  syncRows(el('recent'), rows, () => {
    const li = document.createElement('li');
    const name = document.createElement('span'), split = document.createElement('button'), keep = document.createElement('button');
    keep.className = 'keep';
    li.append(name, split, keep);
    split.onclick = () => {
      if (blocked(split, message)) return;
      const first = itemChoices(li.row.key).find(c => c.decompose);
      if (first) decomposeValue(first.decompose, first.label);
    };
    keep.onclick = () => write({type: 'keep', key: li.row.key, on: !save.keep.includes(li.row.key)});
    return li;
  }, (li, r) => {
    const [name, split, keep] = li.children;
    setText(name, r.text);
    // A pickup: the row lights up briefly as its count rises.
    if (li.count !== undefined && r.count > li.count && !reducedMotion)
      li.animate([{borderColor: 'var(--accent)', backgroundColor: '#8fded733'}, {}], {duration: 700, easing: 'ease-out'});
    li.count = r.count;
    const can = itemChoices(r.key).some(c => c.decompose);
    split.hidden = !can;
    if (can) setAction(split, powered('decompose') ? 'ready' : 'short', '분해', lowPower('decompose'));
    const on = save.keep.includes(r.key);
    setText(keep, on ? '보관 중' : '보관');
    keep.setAttribute('aria-pressed', String(on));
  });
}
// One status gauge: fill 0..1, a short value, a warning tint and an optional
// ceiling mark (the drill's shrinking maximum).
function repairText(before) {
  return before <= 0 ? '드릴 재조립 완료 · 드릴 100%' :
    '드릴 수리 완료 · 드릴 ' + save.drillMax + '% · 최대 내구도 -' + (before - save.drillMax) + '%';
}
function gauge(name, fill, value, warn, ceiling = 1) {
  const box = el('gauge-' + name);
  box.style.setProperty('--fill', Math.max(0, Math.min(1, fill)).toFixed(3));
  box.style.setProperty('--ceiling', Math.max(0, Math.min(1, ceiling)).toFixed(3));
  box.classList.toggle('warn', !!warn);
  const b = box.lastElementChild;
  if (b.textContent !== value) b.textContent = value;
}
// The sorting portal's store: each mineral seen so far, how many wait in the
// store, whether it is sorted there, and a way back into the hold.
const withdrawStep = 50;
// Water and lava held through the exchanger, and melting ice (docs/dig-exchanger.md §4).
function showFluids() {
  const open = studied(save, 'exchanger_drill');
  el('fluid-label').hidden = el('melt-ice').hidden = !open;
  if (!open) return;
  const ice = held(save, 'water_ice') + inVault(save, 'water_ice'), room = fluidCap - save.fluids.water;
  setText(el('fluid-label'), '교환기 보관 · 물 ' + save.fluids.water + ' · 용암 ' + save.fluids.lava + ' (각 최대 ' + fluidCap + ')');
  const n = Math.min(ice, room);
  setText(el('melt-ice'), n > 0 ? '얼음 녹이기 · ' + n + '개 → 물 ' + n : ice ? '물 보관 가득' : '녹일 얼음 없음');
  el('melt-ice').disabled = n <= 0;
  el('emit-fluid').hidden = !studied(save, 'exchanger_emit');
  setText(el('emit-fluid'), !swallowing(save) ? '방출 · 교환기를 드릴 칸에 장착' : emitting ? '방출 중 · ' + fluidNames[emitting] + ' (눌러서 바꾸기)' : '방출 끔 (눌러서 물 → 용암)');
  el('emit-fluid').disabled = !swallowing(save);
}
// Letting water or lava out of the fitted exchanger, a unit a second (docs/dig-exchanger.md §5).
const fluidNames = {water: '물', lava: '용암'};
let emitting = null, emitAt = 0;
const canEmit = () => !!save?.front && studied(save, 'exchanger_emit') && swallowing(save);
function emitFluid() {
  if (!emitting || busy || age < emitAt) return;
  if (!canEmit()) { emitting = null; return; }
  emitAt = age + 1;
  if ((save.fluids?.[emitting] ?? 0) < 1) {
    message('방출 중지 · ' + fluidNames[emitting] + ' 없음');
    emitting = null;
    return;
  }
  // Ahead of the machine; lava keeps 1.5 m clear of the body.
  const d = forward(yaw, pitch), reach = bodyRadius(save) + (emitting === 'lava' ? 2 : 0.8);
  const cell = pos.map((v, i) => Math.floor(v + d[i] * reach));
  if (!world.emit(emitting, cell)) return;
  write({type: 'emit', what: emitting});
}
el('emit-fluid').onclick = () => {
  emitting = emitting === null ? 'water' : emitting === 'water' ? 'lava' : null;
  emitAt = age;
  message(emitting ? '방출 · ' + fluidNames[emitting] + ' · 1초에 1' : '방출 끔');
  showFluids();
};
el('melt-ice').onclick = () => {
  const n = Math.min(held(save, 'water_ice') + inVault(save, 'water_ice'), fluidCap - save.fluids.water);
  if (n > 0) write({type: 'melt', count: n}, () => message('얼음 ' + n + '개 → 물 ' + n));
};
function showVault() {
  showFluids();
  const open = studied(save, sortTopic);
  el('vault-label').hidden = el('vault-list').hidden = !open;
  if (!open) return;
  setText(el('vault-label'), '분류 포탈 창고 · 분류 ' + (save.vault.route?.length ?? 0) + '종 · 정돈도 ' + tidiness(save) + ' · 100개당 1개 수수료 · 적재량에 들지 않음');
  const kinds = mineralIds.filter(id => save.mineralLog.includes(id) || inVault(save, id));
  syncRows(el('vault-list'), kinds.map(id => ({key: id})), () => {
    const li = document.createElement('li');
    const text = document.createElement('span');
    const sort = document.createElement('button');
    const take = document.createElement('button');
    sort.onclick = () => write({type: 'route', mineral: li.row.key, on: !routes(save, li.row.key)},
      () => message(mineralName(li.row.key) + (routes(save, li.row.key) ? ' · 창고로 분류' : ' · 화물칸으로')));
    take.onclick = () => write({type: 'withdraw', mineral: li.row.key, count: withdrawStep}, () => message(mineralName(li.row.key) + ' · 화물칸으로 꺼냄'));
    li.append(text, sort, take);
    return li;
  }, (li, {key}) => {
    setText(li.firstChild, mineralName(key) + ' · 창고 ' + num(inVault(save, key)));
    setText(li.children[1], routes(save, key) ? '분류 중' : '분류');
    li.children[1].setAttribute('aria-pressed', String(routes(save, key)));
    setText(li.children[2], '꺼내기 ' + withdrawStep);
    li.children[2].disabled = !inVault(save, key) || load(save) >= capacity(save);
  });
}
function showTrain() {
  const box = el('train');
  box.hidden = !save?.front;
  if (panel) showQuality();
  if (!panel || box.hidden) return;
  const length = trainLength(save), next = length + 3;
  el('train-summary').textContent = '· ' + length + ' m · ' + load(save) + ' / ' + capacity(save);
  const pace = Math.round(speedFactor(save) * 100);
  const risk = length > safeLength;
  el('train-status').classList.toggle('risk', risk);
  el('train-status').textContent = '화물칸 ' + save.wagons.length + '량 · 열차 ' + length + ' m / 안전 ' + safeLength + ' m · 광물 ' +
    load(save) + ' / ' + capacity(save) + ' · 전진 속도 ' + pace + '%' + (save.leftBehind ? ' · 튕겨낸 광물 ' + save.leftBehind + '개' : '') +
    (risk ? '\n16 m를 넘었습니다. 청크가 초기화될 때 그 청크 안에 있는 화물칸은 화물과 함께 잃습니다.' : '');
  const short = (save.minerals.iron ?? 0) < wagonCost.iron || save.rocks < wagonCost.rock;
  el('add-wagon').disabled = short;
  el('add-wagon').textContent = confirmLong ? '위험 확인 · ' + next + ' m로 연결' :
    '화물칸 연결 · 철광 ' + wagonCost.iron + ' · 일반 암석 ' + wagonCost.rock + (next > safeLength ? ' · ' + next + ' m 경고' : '');
  el('remove-wagon').hidden = !save.wagons.length;
  el('remove-wagon').disabled = false;
  // Everything collected: minerals by sub-species, then items by name.
  const minerals = mineralIds.filter(id => held(save, id)).map(id => {
    const parts = Object.entries(variantCounts(save, id)).filter(([, n]) => n > 0);
    const detail = parts.length > 1 || (parts[0] && variantName(id, parts[0][0]) !== mineralName(id))
      ? ' (' + parts.map(([v, n]) => variantName(id, v) + ' ' + n).join(' · ') + ')' : '';
    // With the mineral assay studied, each mineral shows its two main elements.
    const piece = studied(save, 'mineral_assay') && mineralPiece(id, parts[0]?.[0]);
    const assay = piece ? ' · ' + Object.entries(piece.fractions).sort((a, b) => b[1] - a[1]).slice(0, 2)
      .map(([e, f]) => e + ' ' + Math.round(f * 100) + '%').join('·') : '';
    return ['m:' + id, '광물 · ' + mineralName(id) + ' × ' + held(save, id) + detail + assay];
  });
  // Items grouped by name; kinds the decomposer can take carry a storage key.
  const items = new Map();
  const add = (name, key, n = 1) => items.set(name, [key, (items.get(name)?.[1] ?? 0) + n]);
  for (const p of save.specimens) add('시료 · ' + pieceName(p), 's:' + p.kind);
  // Every find has a row key now (sell and auction need one); keep and
  // decompose stay with the kinds the decomposer takes.
  for (const p of save.finds) add('물품 · ' + pieceName(p), 'f:' + p.kind);
  (save.cargo ?? []).forEach((n, i) => n && add('물품 · ' + cargoNames[i], null, n));
  if (save.ceramic) add('물품 · 세라믹', 'c:ceramic', save.ceramic);
  for (const id of partIds) if (save.parts?.[id]) add('부품 · ' + parts[id].name, 'p:' + id, save.parts[id]);
  const rows = [...minerals, ...Array.from(items, ([name, [key, n]]) => [key, name + ' × ' + n])];
  const shown = (rows.length ? rows : [[null, '수집한 광물과 물품이 없습니다.']])
    // Keyed by storage key, or by name for kinds that have none.
    .map(([keep, text]) => ({key: keep ?? text.replace(/ × \d+.*$/, ''), keep, text}));
  showVault();
  syncRows(el('cargo-list'), shown, row => {
    if (!row.keep) return actionRow();
    // One line per kind: the name (opens the item's detail under the row),
    // then 분해 · 보관 · 판매 · 경매. A button that does not apply stays in
    // place, locked, and says why on tap, so the columns line up.
    const name = document.createElement('button');
    name.type = 'button';
    name.className = 'row-open';
    const button = cls => Object.assign(document.createElement('button'), {type: 'button', className: cls});
    const split = button('split'), keep = button('keep'), sell = button('sell'), auction = button('auction');
    const detail = document.createElement('ul');
    detail.className = 'item-detail';
    const li = document.createElement('li');
    li.className = 'cargo-row';
    li.append(name, split, keep, sell, auction, detail);
    split.onclick = () => {
      if (blocked(split, message)) return;
      const first = itemChoices(li.row.keep).find(c => c.decompose);
      if (first) decomposeValue(first.decompose, first.label);
    };
    name.onclick = () => {
      const key = li.row.keep;
      openItems.has(key) ? openItems.delete(key) : openItems.add(key);
      hud(true);
    };
    keep.onclick = () => {
      if (blocked(keep, message)) return;
      write({type: 'keep', key: li.row.keep, on: !save.keep.includes(li.row.keep)});
    };
    sell.onclick = () => {
      if (blocked(sell, message)) return;
      const first = itemChoices(li.row.keep).find(c => c.sell);
      if (first) sellValue(first.sell, first.label);
    };
    auction.onclick = () => {
      if (blocked(auction, message)) return;
      const first = auctionChoicesOf(li.row.keep)[0];
      if (first) auctionValue(first[0]);
    };
    return li;
  }, (li, r) => {
    setText(li.firstChild, r.text);
    li.firstChild.title = r.text;
    const split = li.querySelector('button.split');
    if (!split) return;
    const choices = itemChoices(r.keep);
    const canSplit = choices.some(c => c.decompose);
    setAction(split, !canSplit ? 'locked' : powered('decompose') ? 'ready' : 'short', '분해',
      canSplit ? lowPower('decompose') : '분해할 수 없는 물품입니다');
    const keep = li.querySelector('button.keep'), keepable = keepKey(r.keep), on = save.keep.includes(r.keep);
    setAction(keep, keepable ? 'ready' : 'locked', on ? '보관 중' : '보관', '보관 표시를 할 수 없는 물품입니다');
    keep.setAttribute('aria-pressed', String(on));
    const sellable = choices.find(c => c.sell);
    const sell = li.querySelector('button.sell');
    setAction(sell, sellable ? 'ready' : 'locked', '판매', '지금 시세가 없는 물품입니다');
    sell.title = sellable ? '1개 판매 · ' + credit(sellable.price) : '';
    const lot = auctionChoicesOf(r.keep)[0];
    const auction = li.querySelector('button.auction');
    setAction(auction, lot ? 'ready' : 'locked', '경매', auctionBlock(r.keep));
    auction.title = lot ? '경매 등록 · ' + lot[1] + ' · 추정 ' + credit(lot[2]) : '';
    const open = openItems.has(r.keep), detail = li.lastChild;
    li.firstChild.setAttribute('aria-expanded', String(open));
    detail.hidden = !open;
    if (open) showItemDetail(detail, r.keep);
  });
}
// The auction lots one cargo row can list ("m:iron" matches "m|iron|...").
function auctionChoicesOf(keepKey) {
  const [src, kind] = keepKey.split(':');
  return auctionChoices().filter(([value]) => { const [s2, k2] = value.split('|'); return s2 === src && k2 === kind; });
}
function auctionBlock(keepKey) {
  const [src, kind] = keepKey.split(':');
  if (src === 'm') return '같은 광물 10개 묶음부터 경매에 올릴 수 있습니다';
  if (src === 'f' && findById(kind)?.category === 'unknown' && !save.research.includes(kind)) return '분석을 마쳐야 경매에 올릴 수 있습니다';
  return '경매에 올릴 수 없는 물품입니다';
}
function sellValue(value, label) {
  const price = value && sellPrice(save, tradeOperation(value));
  if (!price) return;
  write({type: 'sell', ...tradeOperation(value), price}, () => message(label.replace(/ · \d+개( → .*)?$/, '') + ' 판매 · ' + credit(price)));
}
function auctionValue(value) {
  const op = tradeOperation(value);
  if (op.source === 'm') { op.count = Number(op.id); delete op.id; }
  write({type: 'auction', ...op}, () => message('경매 등록 · 다른 시간대 채굴기의 입찰을 기다립니다'));
}
// Item detail: every sub-kind of one cargo row with its count, sale price
// and what decomposing one would return, each with its own sell and
// decompose. Decompose choices use "x:kind:variant", sell choices
// "x|kind|variant[|id]"; both are matched to the row's storage key.
const openItems = new Set();
function itemChoices(keepKey) {
  const [src, kind] = keepKey.split(':');
  const rows = new Map();
  for (const [value, label] of decomposeChoices())
    if (value === keepKey || value.startsWith(keepKey + ':')) rows.set(value, {key: value, label, decompose: value});
  for (const [value, label, price] of sellChoices()) {
    const [s2, k2, v2] = value.split('|');
    if (s2 !== src || k2 !== kind) continue;
    const key = v2 ? src + ':' + kind + ':' + v2 : src + ':' + kind;
    const row = rows.get(key) ?? {key, label};
    rows.set(key, {...row, sell: value, price});
  }
  return [...rows.values()];
}
function showItemDetail(list, keepKey) {
  syncRows(list, itemChoices(keepKey), () => {
    const sell = document.createElement('button'), split = document.createElement('button'), salvage = document.createElement('button');
    const li = costRow(sell, split, salvage);
    // An everyday item can instead be taken apart into reusable parts, losing nothing.
    salvage.onclick = () => {
      const [, find, variant] = (li.row.decompose ?? '').split(':');
      write({type: 'salvage', find, variant}, () => message('부품 회수 · ' + partsOf(find, variant).map(id => parts[id].name + times(partsEach(find))).join(' · ')));
    };
    sell.onclick = () => {
      if (blocked(sell, message)) return;
      const r = li.row, price = r.sell && sellPrice(save, tradeOperation(r.sell));
      if (price) write({type: 'sell', ...tradeOperation(r.sell), price}, () => message(r.label.replace(/ · \d+개$/, '') + ' 판매 · ' + credit(price)));
    };
    split.onclick = () => {
      if (blocked(split, message)) return;
      if (li.row.decompose) decomposeValue(li.row.decompose, li.row.label);
    };
    return li;
  }, (li, r) => {
    const result = r.decompose && decompositionPreview(save, decomposeOperation(r.decompose));
    setText(li.firstChild, r.label);
    syncChips(li.children[1], [
      ...(r.price ? [{label: '판매 ' + credit(r.price)}] : []),
      ...(result ? [{label: '분해 → ' + yieldText(result.out)}] : []),
    ]);
    const [sell, split, salvage] = [li.children[2], li.children[3], li.children[4]];
    sell.hidden = !r.sell;
    setAction(sell, 'ready', '1개 판매');
    split.hidden = !result;
    setAction(split, powered('decompose') ? 'ready' : 'short', '1개 분해', lowPower('decompose'));
    const [src, kind, variant] = (r.decompose ?? '').split(':');
    const got = src === 'f' ? partsOf(kind, variant) : [];
    salvage.hidden = !got.length;
    if (got.length) setText(salvage, '부품으로 회수 · ' + got.map(id => parts[id].name + times(partsEach(kind))).join(' + '));
  });
}
// Crafting: equipment from collected minerals, craftable recipes first.
function showCraft() {
  const box = el('workshop');
  box.hidden = !save?.front;
  if (!panel || box.hidden) return;
  // Craftable recipes first, in the order held since the section opened.
  const byKind = Object.fromEntries(Object.keys(craftRecipes).map(kind => [kind, craftCost(save, kind)]).map(([kind, cost]) => [kind, {kind, cost, ok: affords(save, cost)}]));
  const recipes = readyFirst('craft', Object.keys(byKind), kind => byKind[kind].ok ? 0 : 1).map(kind => byKind[kind]);
  const ready = recipes.filter(r => r.ok).length;
  el('craft-summary').textContent = '· 제작 가능 ' + ready + ' / ' + recipes.length;
  syncRows(el('craft-list'), recipes.map(r => ({key: r.kind, ok: r.ok, cost: r.cost})), () => {
    const make = document.createElement('button');
    make.dataset.ban = 'equip';
    const li = costRow(make);
    make.onclick = () => {
      if (blocked(make, message)) return;
      const kind = li.row.key;
      write({type: 'craft-equipment', kind}, () => message(findById(kind).name + ' 제작 · 보관 물품에 추가'));
    };
    return li;
  }, (li, {key, ok, cost}) => {
    const chips = mineralChips(cost);
    li.className = ok ? 'ready' : '';
    setText(li.firstChild, slots[key].label === findById(key).name ? slots[key].label : slots[key].label + ' · ' + findById(key).name);
    syncChips(li.children[1], chips);
    setAction(li.lastChild, ok ? 'ready' : 'short', ok ? '제작' : '부족', '부족 · ' + missing(chips).join(', '));
  });
  showUpgrades();
  showLayout();
  showMaintain();
}
// Drill layout choices appear with their studies; a choice saves at once.
function showLayout() {
  const dirOk = studied(save, 'drill_direction'), shapeOk = studied(save, 'drill_shape');
  el('layout').hidden = !dirOk && !shapeOk;
  if (el('layout').hidden) return;
  const now = save.drillLayout ?? {dir: 'front', shape: 'line'};
  const group = (box, names, key, open) => syncRows(el(box), Object.entries(names).map(([k, label]) => ({key: k, label})), () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      const next = {...(save.drillLayout ?? {dir: 'front', shape: 'line'}), [key]: b.row.key};
      write({type: 'set-layout', ...next}, () => message('드릴 배치 · ' + layoutDirs[next.dir] + ' · ' + layoutShapes[next.shape]));
    };
    return b;
  }, (b, r) => {
    setText(b, r.label);
    b.setAttribute('aria-checked', String(now[key] === r.key));
    b.disabled = !open;
  });
  group('layout-dir', layoutDirs, 'dir', dirOk);
  group('layout-shape', layoutShapes, 'shape', shapeOk);
  el('layout-shape').hidden = el('layout-shape-label').hidden = !shapeOk;
}
// The portal destination picker: the heap and every layer research opened.
// The era dial under the destinations (docs/dig-time-travel.md §2): Earth only.
function showPortalEra() {
  const open = studied(save, eraTopic);
  el('portal-era').hidden = el('portal-era-label').hidden = !open;
  if (!open) return;
  setText(el('portal-era-label'), '시대' + (timeless(save.portalTarget) ? ' (' + (isPlanet(save.portalTarget) ? '외계행성' : layers[save.portalTarget].label) + '은 늘 지금)' : ''));
  syncRows(el('portal-era'), dialEras.map(id => ({key: id, label: eras[id].label})), () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.onclick = () => write({type: 'set-portal-era', era: b.row.key}, () => message('포탈 시대 · ' + eras[b.row.key].label));
    return b;
  }, (b, r) => {
    setText(b, r.label);
    b.setAttribute('aria-checked', String((save.portalEra ?? 'now') === r.key));
  });
}
function showPortalTarget() {
  showPortalEra();
  const open = layerIds.filter(id => layerOpen(save, id));
  el('portal-target').hidden = el('portal-target-label').hidden = open.length < 2;
  // Earth's layers on one row, the planets of another universe on the next.
  const planets = open.filter(isPlanet);
  el('portal-planet').hidden = el('portal-planet-label').hidden = !planets.length;
  if (open.length < 2) return;
  for (const [box, ids] of [['portal-target', open.filter(id => !isPlanet(id))], ['portal-planet', planets]]) {
    syncRows(el(box), ids.map(id => ({key: id, label: layers[id].label})), () => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.onclick = () => write({type: 'set-portal-target', layer: b.row.key}, () => message('포탈 목적지 · ' + layers[b.row.key].label));
      return b;
    }, (b, r) => {
      setText(b, r.label);
      b.setAttribute('aria-checked', String((save.portalTarget ?? 'dump') === r.key));
    });
  }
}
// Recasting preview: the echo it would bring, the cut after, the starting
// kit and what goes and stays (docs/dig-recast.md §6).
const kitText = kit => Object.entries(kit).map(([id, n]) => mineralName(id) + ' ' + num(n)).join(' · ');
// The save as the coming recast would leave the tree, for the preview.
const treeView = () => ({recast: {...save.recast, tree: treeDraft ?? treeNow()}});
function showRecast() {
  const echo = save.recast?.echo ?? 0, gain = echoGain(save), next = echo + gain;
  el('recast-go').hidden = !gain;
  el('recast-go').disabled = false;
  setText(el('recast-note'), gain
    ? '재주조 · 잔향 ' + echo + ' → ' + next + ' (+' + gain + ') · 절삭 ×' + echoBoostOf(echo, echoStepOf(save)).toFixed(2) + ' → ×' + echoBoostOf(next, echoStepOf(treeView())).toFixed(2) +
      ' · 시작 재료: ' + kitText(recastKit(next, treePicked(treeView(), 'quick_start'))) + ' · 초기화: 강화·화물칸·크레딧·광물 · 보존: 연구·도감·자동화·장비·수집품' +
      (draftDiffers() ? ' · 잔향 나무 선택 변경' : '')
    : '재주조 · 잔향 ' + echo + (echo ? ' (절삭 ×' + echoBoostOf(echo, echoStepOf(save)).toFixed(2) + ')' : '') + ' · 다음 잔향까지 ' + num(blocksToNextEcho(save)) + '블록');
}
el('recast-go').onclick = () => {
  const echo = save.recast?.echo ?? 0, next = echo + echoGain(save);
  ask('재주조하면 강화·화물칸·크레딧·광물이 초기화됩니다. 잔향 ' + echo + ' → ' + next + ', 절삭 ×' + echoBoostOf(next, echoStepOf(treeView())).toFixed(2) + '.', () => {
    if (blocked(el('recast-go'), message)) return;
    const before = treeOpen(echo);
    const op = draftDiffers() ? {type: 'recast', confirm: true, tree: trimTree(treeDraft, next)} : {type: 'recast', confirm: true};
    write(op, () => {
      treeDraft = null;
      const opened = treeOpen(save.recast.echo) - before;
      message('재주조 완료 · 잔향 ' + save.recast.echo + ' · 절삭 ×' + echoBoost(save).toFixed(2) + (opened > 0 ? ' · 잔향 나무 ' + opened + '단 열림' : ''));
    });
  }, {yes: '재주조', no: '취소'});
};
// Upgrade rows in fixed order, updated in place.
function showUpgrades() {
  // The cut per stroke, and where and how it starts to taper.
  const raw = rawCut(save), {start, power} = cutCap(save), cut = cellsPerStroke(save);
  setText(el('cut-note'), '한 번에 깎는 블록 ' + num(cut) + '칸' + (raw > start ? ' (감쇠 전 ' + num(raw) + '칸)' : '') +
    ' · 효율 감쇠 시작 ' + start + '칸, 지수 ' + power + (save.recast?.echo ? ' · 잔향 ×' + echoBoost(save).toFixed(2) : '') +
    (cut > 256 ? ' · 저장 한 번에 최대 256칸' : ''));
  showRecast();
  const upgradeRank = id => { const cost = upgradeCost(save, id); return !cost ? 2 : affords(save, cost) ? 0 : 1; };
  syncRows(el('upgrade-list'), readyFirst('upgrades', upgradeIds, upgradeRank).map(key => ({key})), () => {
    const make = document.createElement('button');
    make.dataset.ban = 'equip';
    const li = costRow(make);
    make.onclick = () => {
      if (blocked(make, message)) return;
      const id = li.row.key;
      const before = milestonesReached(save, id);
      write({type: 'upgrade', id}, () => message(upgrades[id].label + ' ' + level(save, id) + '단계' +
        (milestonesReached(save, id) > before ? ' · 마일스톤 달성: ' + milestones[id].effect : '')));
    };
    return li;
  }, (li, {key: id}) => {
    const cost = upgradeCost(save, id), limit = !cost && upgradeLimit(save, id);
    const chips = cost ? mineralChips(cost) : limit ? [{label: limit}] : [];
    const ok = !!cost && affords(save, cost);
    li.className = ok ? 'ready' : '';
    // Milestone upgrades show the next milestone and how many are reached.
    const goal = nextMilestone(save, id), got = milestonesReached(save, id);
    const mark = milestones[id] ? ' · ' + (goal ? goal + '단계 마일스톤: ' + milestones[id].effect : '마일스톤 모두 달성') + (got ? ' (달성 ' + got + ')' : '') : '';
    const now = id === 'exchanger_size' ? ' · 지금 입구 ' + aperture(save).toFixed(1) + ' m, 1초에 ' + exchangerBatch(save) + '개' :
      id === 'exchanger_link' ? ' · 지금 연결 ' + linkSeconds(save) + '초' : '';
    setText(li.firstChild, upgrades[id].label + ' ' + level(save, id) + '단계' + (Number.isFinite(upgrades[id].max) ? ' / ' + upgrades[id].max : '') + ' · ' + upgrades[id].effect + now + mark);
    syncChips(li.children[1], chips);
    setAction(li.lastChild, !cost ? 'done' : ok ? 'ready' : 'short', !cost ? (limit ? '잠김' : '최대') : ok ? '강화' : '부족',
      '부족 · ' + missing(chips).join(', '));
  });
}
// The machine's own recovered memory, one recollection per body part found.
// Changed history (docs/dig-time-travel.md §4): the causes held and not yet
// chosen, then what was kept, destroyed and how often the world folded.
// Life seeds (docs/dig-creation.md §3): made from elements and an alien find,
// planted in a warehouse chunk or on a planet's ground, grown by market time.
function showLife() {
  const aliens = (save?.finds ?? []).filter(p => findById(p.kind)?.category === 'alien');
  const seeds = save?.seeds ?? [];
  const open = !!save?.front && (seeds.length > 0 || aliens.length > 0);
  el('life-book').hidden = !open;
  if (!panel || !open) return;
  const time = save.marketTime ?? 0;
  setText(el('life-count'), '· 씨앗 ' + seeds.length + ' · 다 자람 ' + grownCount(save) + ' / ' + lifeSeeds);
  const lacking = Object.entries(seedElements).filter(([e, g]) => (save.elements?.[e] ?? 0) < g);
  setText(el('life-note'), '재료: ' + Object.entries(seedElements).map(([e, g]) => e + ' ' + g).join(' · ') + ' + 외계 생명 발견물 1점' +
    (lacking.length ? ' · 부족 ' + lacking.map(([e]) => e).join('·') : '') + ' · 창고 청크나 행성 지표에서 심음 · 시장 시간 ' + growSeconds / 60 + '분에 다 자람');
  el('make-seed').disabled = !aliens.length || lacking.length > 0;
  el('make-seed').onclick = () => write({type: 'make-seed', find: aliens[0].id}, () => message('생명 씨앗 · ' + findById(aliens[0].kind).name + '에서'));
  const here = world.plantable(pos);
  syncRows(el('seed-list'), seeds.map(p => ({key: p.id})), () => {
    const li = document.createElement('li');
    const act = document.createElement('button');
    li.append(document.createElement('span'), act);
    return li;
  }, (li, {key}) => {
    const p = save.seeds.find(q => q.id === key), g = seedGrowth(p, time);
    setText(li.firstChild, stageLabel(g) + (p.plantedAt === null ? '' : ' · ' + Math.floor(g * 100) + '% · ' + layers[p.layer].label +
      (p.at?.world === world.seed && p.layer === save.layer ? ' · 이 세계' : ' · 다른 세계')) + (p.harvested ? ' · 거둠' : ''));
    const act = li.lastChild;
    act.hidden = p.harvested || (p.plantedAt !== null && g < 1);
    setText(act, p.plantedAt === null ? '여기에 심기' : '거두기');
    act.disabled = p.plantedAt === null && !here;
    act.onclick = () => p.plantedAt === null
      ? write({type: 'plant-seed', id: key}, () => message('씨앗을 심었습니다 · ' + layers[save.layer].label))
      : write({type: 'harvest-seed', id: key}, () => message('생명에서 거둠 · 석탄 +' + harvestYield.coal + ' · 석회암 +' + harvestYield.limestone));
  });
}
// The record of new worlds and what their laws do now.
// The echo tree (docs/dig-echo-tree.md §4). An empty open tier picks at
// once; a picked one, or one the coming recast opens, goes into a draft the
// recast applies.
let treeDraft = null;
const treeNow = () => save?.recast?.tree ?? [];
const draftDiffers = () => !!treeDraft && JSON.stringify(trimTree(treeDraft, nextEcho())) !== JSON.stringify(trimTree(treeNow(), nextEcho()));
const nextEcho = () => (save?.recast?.echo ?? 0) + echoGain(save);
function showTree() {
  const echo = save?.recast?.echo ?? 0, next = nextEcho();
  const open = !!save?.front && treeOpen(next) > 0;
  el('echo-tree').hidden = !open;
  if (!panel || !open) return;
  const now = treeNow(), draft = treeDraft ?? now;
  setText(el('tree-count'), '· ' + treeOpen(echo) + ' / ' + treeTiers.length + '단');
  setText(el('tree-note'), '잔향은 쓰지 않습니다. 단마다 가지 하나 · 고른 가지는 재주조 때 바꿉니다' +
    (draftDiffers() ? ' · 바뀐 선택은 다음 재주조에 적용' : ''));
  syncRows(el('tree-list'), treeTiers.map((_, i) => ({key: String(i)})), () => {
    const li = document.createElement('li');
    li.append(document.createElement('span'));
    for (const side of ['a', 'b']) {
      const b = document.createElement('button');
      b.dataset.side = side;
      li.append(b);
    }
    return li;
  }, (li, {key}) => {
    const i = Number(key), tier = treeTiers[i], openNow = echo >= tier.at, openNext = next >= tier.at;
    setText(li.firstChild, (i + 1) + '단 · 잔향 ' + tier.at + (openNow ? '' : openNext ? ' · 재주조 후 열림' : ' 필요') +
      (draft[i] && draft[i] !== now[i] ? ' · 다음 재주조에 바뀜' : ''));
    for (const b of li.querySelectorAll('button')) {
      const side = b.dataset.side, branch = treeBranches[tier[side]];
      b.innerHTML = '';
      b.append(branch.label);
      const small = document.createElement('small');
      small.textContent = branch.effect;
      b.append(small);
      b.disabled = !openNext;
      b.setAttribute('aria-pressed', String(draft[i] === side));
      b.onclick = () => {
        if (openNow && !now[i]) {
          write({type: 'pick-branch', tier: i, side}, () => message('잔향 나무 · ' + branch.label));
          return;
        }
        treeDraft = [...(treeDraft ?? now)];
        while (treeDraft.length <= i) treeDraft.push(null);
        treeDraft[i] = side;
        if (!draftDiffers()) treeDraft = null;
        showTree();
        showRecast();
      };
    }
  });
}
// Challenges (docs/dig-challenges.md §4): the running one and what is done.
let cycleChallenge = null;
function showChallenges() {
  const c = save?.challenge;
  const open = !!save?.front && (!!c?.active || !!c?.done.length || (save.cycles ?? 0) > 0 || !!save.ending);
  el('challenge-book').hidden = !open;
  if (!panel || !open) return;
  setText(el('challenge-count'), '· ' + c.done.length + ' / ' + challengeIds.length + (c.active ? ' · 진행 중' : ''));
  const now = c.active && challenges[c.active];
  setText(el('challenge-note'), now ? '진행 중 · ' + now.label + ' · 금지: ' + now.ban + ' · 엔딩까지 지키면 보상: ' + now.reward
    : '새 회차를 시작할 때 도전을 고를 수 있습니다. 금지를 지킨 채 엔딩에 닿으면 보상이 영구히 남습니다.');
  el('challenge-abandon').hidden = !now;
  syncLines(el('challenge-list'), challengeIds.map(id => (c.done.includes(id) ? '✓ ' : '· ') + challenges[id].label + ' · ' +
    (c.done.includes(id) ? '보상 ' : '금지 ' + challenges[id].ban + ' → ') + challenges[id].reward));
}
el('challenge-abandon').onclick = () => ask('도전을 포기하면 보상 없이 끝납니다. 회차는 그대로 이어집니다.',
  () => write({type: 'abandon-challenge'}, () => message('도전 포기')), {yes: '포기', no: '취소'});
function showUniverse() {
  const u = save?.universe;
  const open = !!u?.count;
  el('universe-book').hidden = !open;
  if (!panel || !open) return;
  setText(el('universe-count'), '· 우주 ' + u.count);
  syncLines(el('universe-list'), [
    '우주 ' + u.count + ' · 절삭 ×' + (1.1 ** u.count).toFixed(2) + ' · 판매가 ×' + universeSale(u).toFixed(2) + ' · 잔향 지수 ' + echoPower(u),
    ...Object.entries(u.laws).map(([id, n]) => laws[id].label + ' ' + n + '단계 · ' + laws[id].effect(n) +
      (id === 'favored' ? ' · ' + (u.favored ? mineralName(u.favored) : '정해진 광물 없음') : '')),
    ...u.kept.map(k => '보존한 연구 · ' + studyName(k)),
  ]);
  // Spending a universe (docs/dig-creation.md §4-5): the next offer drawn
  // again, a law's cap raised, or a finished study kept.
  const left = universeLeft(u);
  setText(el('universe-offer'), '남은 우주 ' + left + ' · 다음 신세계 법칙 후보 · ' + (lawOffer(u, save.marketSeed).map(id => laws[id].label).join(' · ') || '없음'));
  el('universe-reroll').disabled = left < 1;
  syncRows(el('universe-laws'), lawIds.filter(id => (u.raised[id] ?? 0) < raiseMax).map(key => ({key})), () => {
    const raise = document.createElement('button');
    const li = actionRow(raise);
    raise.onclick = () => write({type: 'raise-law', law: li.row.key}, () => message('법칙 상한 · ' + laws[li.row.key].label + ' ' + lawCap(save.universe, li.row.key) + '단계'));
    return li;
  }, (li, {key}) => {
    setText(li.firstChild, laws[key].label + ' · ' + lawLevel(u, key) + ' / ' + lawCap(u, key) + '단계');
    setText(li.lastChild, '상한 +1 · 우주 1');
    li.lastChild.disabled = left < 1;
  });
  const keepable = [
    ...save.topics.done.filter(id => !exchangerTopics.includes(id) && (!topics[id].needs || u.kept.includes('t:' + topics[id].needs))).map(id => 't:' + id),
    ...save.automation.unlocked.map(id => 'a:' + id),
  ].filter(k => !u.kept.includes(k));
  setText(el('universe-keep-note'), '우주 1로 끝낸 연구 하나를 다음 신세계부터 계속 가져갑니다' +
    (keepable.length ? '' : ' · 보존할 수 있는 연구 없음'));
  syncRows(el('universe-keep'), keepable.map(key => ({key})), () => {
    const keep = document.createElement('button');
    const li = actionRow(keep);
    keep.onclick = () => write({type: 'keep-study', key: li.row.key}, () => message('연구 보존 · ' + studyName(li.row.key)));
    return li;
  }, (li, {key}) => {
    setText(li.firstChild, studyName(key));
    setText(li.lastChild, '보존 · 우주 1');
    li.lastChild.disabled = left < 1;
  });
}
const studyName = k => k[0] === 't' ? '연구 주제 · ' + topics[k.slice(2)].label : '자동화 · ' + automations[k.slice(2)].label;
function showHistory() {
  const held = (save?.finds ?? []).filter(p => causeIds.includes(p.kind));
  const open = !!save?.front && (historyTouched(save) || held.length > 0);
  el('history-book').hidden = !open;
  if (!panel || !open) return;
  const h = save.history;
  setText(el('history-count'), '· 간직 ' + h.changes.length + ' · 파괴 ' + h.destroyed.length + (h.paradoxes ? ' · 역설 ' + h.paradoxes : ''));
  syncRows(el('cause-list'), held.filter(p => !h.changes.includes(p.kind)).map(p => ({key: p.id, kind: p.kind})), () => {
    const li = document.createElement('li');
    const keep = document.createElement('button'), destroy = document.createElement('button');
    li.append(document.createElement('span'), keep, destroy);
    setText(keep, '간직');
    setText(destroy, '파괴');
    keep.onclick = () => write({type: 'keep-cause', id: li.row.key}, () => message('역사 변경 · ' + findById(li.row.kind).name + ' · ' + causes[li.row.kind].effect));
    destroy.onclick = () => {
      const before = save.history.paradoxes;
      write({type: 'destroy-cause', id: li.row.key}, () => {
        if (save.history.paradoxes === before) { message('원인 파괴 · ' + findById(li.row.kind).name); return; }
        // All four destroyed: the accident is stopped, and the world folds.
        age = 0;
        loadWorld();
        message('세계 붕괴 · 재기동');
        el('memory-line').textContent = collapseLine;
        memoryUntil = age + 12;
      });
    };
    return li;
  }, (li, r) => setText(li.firstChild, findById(r.kind).name + ' · 간직하면 ' + causes[r.kind].effect));
  syncLines(el('history-list'), [
    ...h.changes.map(id => '간직 · ' + findById(id).name + ' · ' + causes[id].effect),
    ...h.destroyed.map(id => '파괴 · ' + findById(id).name),
    ...(h.paradoxes ? ['역설 붕괴 ' + h.paradoxes + '회'] : []),
  ]);
}
// The last eight arrivals, newest first, each with its unsettled clock.
function showArrivals() {
  const trips = save?.front ? save.trips ?? 0 : 0;
  el('arrival-book').hidden = !trips;
  if (!panel || !trips) return;
  // Only the latest arrival's era is kept; older records stay unsettled.
  const lines = Array.from({length: Math.min(8, trips)}, (_, i) => arrivalReading(save.marketSeed, trips - i, i ? 'now' : save.era).line.replace(/^도착 · /, ''));
  const list = el('arrival-list');
  syncLines(list, lines);
}
function showSelf() {
  const found = save?.selfParts ?? [];
  const seen = save?.endingsSeen ?? [];
  el('self-book').hidden = !found.length && !seen.length;
  if (!panel || el('self-book').hidden) return;
  el('self-count').textContent = found.length + ' / ' + selfParts.length;
  const lines = found.map(id => selfParts.find(p => p.id === id)).map(p => p.name + ' · ' + p.recollection);
  if (finalMemory(found.length)) lines.push('마지막 기억 · ' + finalMemory(found.length));
  // Endings seen in any run can be replayed; a new run lets memory go but keeps them.
  el('endings-seen').hidden = !seen.length;
  el('endings-seen').textContent = '본 엔딩 ' + seen.length + ' / ' + endingCount;
  const replays = el('ending-replays');
  const shown = allEndingsSeen(save) ? [...seen, epilogue.id] : seen;
  syncRows(replays, shown.map(key => ({key})), () => {
    const b = document.createElement('button');
    b.onclick = () => playEnding(b.row.key);
    return b;
  }, (b, {key}) => setText(b, '엔딩 다시 보기 · ' + playable(key).title));
  el('new-cycle').hidden = !save.ending;
  el('new-cycle').disabled = false;
  el('new-cycle').textContent = confirmCycle ? '정말 기억을 내려놓기 · 몸체 조각·기억막·행동 기록이 사라집니다' +
    (cycleChallenge ? ' · 도전 ' + challenges[cycleChallenge].label : '') : '새 회차 · 기억을 내려놓기';
  el('challenge-pick').hidden = !save.ending || !confirmCycle;
  if (!el('challenge-pick').hidden) syncRows(el('challenge-pick'), [null, ...challengeIds].map(key => ({key: key ?? ''})), () => {
    const li = document.createElement('li');
    li.append(document.createElement('button'));
    return li;
  }, (li, {key}) => {
    const b = li.firstChild, c = challenges[key], done = !!c && save.challenge.done.includes(key);
    b.innerHTML = '';
    b.append(c ? '도전 · ' + c.label + (done ? ' (완료)' : '') : '도전 없이');
    if (c) {
      const small = document.createElement('small');
      small.textContent = '금지: ' + c.ban + ' · 보상: ' + c.reward;
      b.append(small);
    }
    b.disabled = done;
    b.setAttribute('aria-pressed', String((cycleChallenge ?? '') === key));
    b.onclick = () => { cycleChallenge = key || null; hud(true); };
  });
  syncLines(el('self-list'), lines);
}
// Finds kept whole: equipment with durability, unknown materials and items.
// Equipment lives in the cargo section (the stored-items menu is gone):
// fitted pieces with "해제", then pieces that can be fitted with "장착".
// Other finds are cargo rows like any other.
// Empty mounts on the sphere, counting the ones a grown body has added.
const freeMounts = () => (save?.mounts ?? []).filter(p => !p).length + Math.max(0, mountCount(sizeScale(save), mountBonus(save)) - (save?.mounts?.length ?? 0));
function showStored() {
  if (!panel || !save?.front) return;
  const pieces = (save.finds ?? []).filter(p => slotOf(p.kind));
  // How many of the sphere's mounts are taken; more come as the body grows.
  const total = Math.max(save.mounts?.length ?? 0, mountCount(sizeScale(save), mountBonus(save)));
  setText(el('mount-room'), '장착 공간 ' + (total - freeMounts()) + ' / ' + total + ' · 기체가 커지면 늘어남');
  // Fitted pieces first, each with its mount, effect and a button to take it off.
  const fittedRows = fitted(save).map(({at, piece: p}) => [String(at), '칸 ' + (at + 1) + ' · ' + slots[p.kind].label + ' · ' + findLabel(p) + ' · 내구도 ' + p.durability + '% · ' +
    (p.durability > 0 ? slots[p.kind].effect : '고장으로 작동 안 함')]);
  syncRows(el('fitted-list'), fittedRows.map(([key, text]) => ({key, text})), () => {
    const off = Object.assign(document.createElement('button'), {textContent: '해제'});
    const li = actionRow(off);
    off.onclick = () => write({type: 'unequip', mount: Number(li.row.key)}, () => message(li.row.text.split(' · ')[2] + ' 해제'));
    return li;
  }, (li, r) => setText(li.firstChild, r.text));
  const rows = pieces.map(p => [p.id, '장비 · ' + findLabel(p) + (p.durability !== undefined ? ' · 내구도 ' + p.durability + '%' : ''), slotOf(p.kind)]);
  syncRows(el('stored-list'), rows.map(([key, text, slot]) => ({key, text, slot})), row => {
    if (!row.slot) return actionRow();
    const on = document.createElement('button');
    on.dataset.ban = 'equip';
    const li = actionRow(on);
    on.onclick = () => write({type: 'equip', id: li.row.key}, () => {
      const kind = fitted(save).find(f => f.piece.id === li.row.key)?.piece.kind;
      message(li.row.text.split(' · ')[1] + ' 장착 시작 · ' + (mountSeconds[kind] ?? 0) + '초 뒤 작동');
    });
    return li;
  }, (li, r) => {
    setText(li.firstChild, r.text);
    if (r.slot) {
      const room = freeMounts();
      setText(li.lastChild, room ? '장착' : '빈 칸 없음');
      li.lastChild.disabled = !room;
    }
  });
}
function recoverCargo(item, label) {
  const isNew = !save.discoveries.some(entry => entry.item === item);
  write({type:'pickup', item}, () => {
    message(label);
    if (isNew) {
      discoveryNoticeUntil = age + 2;
      el('discovery-notice').textContent = '발견 도감에 기록됨 · ' + cargoNames[item];
    }
  });
}
// The open menu refreshes at most every `menuGap` ms: mining commits several
// times a second, and the sheet need not follow each one. A trailing refresh
// catches the last change; the player's own input refreshes at once.
const menuGap = 200;
let menuAt = -Infinity, menuTimer = 0;
function showMenu() {
  clearTimeout(menuTimer);
  menuTimer = 0;
  menuAt = performance.now();
  showDiscoveries();
  showDecomposer();
  showStored();
  showTrade();
  showGamble();
  showResearch();
  showSelf();
  showArrivals();
  showHistory();
  showLife();
  showUniverse();
  showTree();
  showChallenges();
  showTrain();
  showCraft();
  showHub();
  markBans();
}
// The hub: each tab opens on cards for its systems (title and status from
// the section's summary). A card opens that section alone, under a way back.
// A tab with a single system (settings) opens it directly.
const tabNames = {work: '작업', research: '연구', record: '도감', trade: '거래', settings: '설정'};
const tabSections = tab => [...el('tab-panel').children].filter(n => n.tagName === 'DETAILS' && n.dataset.tab === tab);
function showHub() {
  const panelEl = el('panel'), tab = panelEl.dataset.tab;
  const shown = tabSections(tab).filter(d => !d.hidden);
  let open = panelEl.dataset.section || '';
  if (!shown.some(d => d.id === open)) open = '';
  const single = shown.length === 1;
  if (single) open = shown[0].id;
  if (single && panel) markSeen(open);
  panelEl.dataset.section = open;
  for (const d of [...el('tab-panel').children].filter(n => n.tagName === 'DETAILS')) {
    const current = d.id === open;
    d.classList.toggle('current', current);
    if (current && !d.open) d.open = true;
  }
  el('hub').hidden = !!open;
  const back = el('section-back');
  back.hidden = !open || single;
  const title = open ? document.getElementById(open).querySelector(':scope > summary').firstChild.textContent.trim() : '';
  setText(back, '← ' + tabNames[tab] + (title ? ' · ' + title : ''));
  const named = el('section-title');
  named.hidden = !single;
  if (single) setText(named, title === tabNames[tab] ? title : tabNames[tab] + ' · ' + title);
  if (open) return;
  syncRows(el('hub'), shown.map(d => {
    const summary = d.querySelector(':scope > summary');
    return {key: d.id, title: summary.firstChild.textContent.trim(), status: summary.querySelector('span')?.textContent.replace(/^·\s*/, '') ?? ''};
  }), () => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.append(document.createElement('b'), document.createElement('span'));
    card.onclick = () => openSection(card.row.key);
    return card;
  }, (card, r) => {
    card.id = 'card-' + r.key;
    setText(card.firstChild, r.title);
    setText(card.lastChild, r.status);
    card.lastChild.hidden = !r.status;
    card.classList.toggle('new', fresh.has(r.key));
  });
}
// New sections: a dot on the card, its tab and the menu button until the
// section is first opened. Sections already open the first time this runs
// count as seen, so only what unlocks later is marked. Kept on this device.
const seenKey = 'dig-menu-seen';
let seen = null, fresh = new Set();
function markSeen(id) {
  if (!seen || seen.has(id)) return;
  seen.add(id);
  try { localStorage.setItem(seenKey, JSON.stringify([...seen])); } catch { /* session only */ }
  updateBadges();
}
function updateBadges() {
  const visible = [...el('tab-panel').children].filter(n => n.tagName === 'DETAILS' && !n.hidden);
  if (!seen) {
    let raw = null;
    try { raw = localStorage.getItem(seenKey); } catch { /* storage may be blocked */ }
    seen = new Set(raw ? JSON.parse(raw) : visible.map(d => d.id));
    if (!raw) try { localStorage.setItem(seenKey, JSON.stringify([...seen])); } catch { /* session only */ }
  }
  fresh = new Set(visible.filter(d => !seen.has(d.id)).map(d => d.id));
  const freshTabs = new Set(visible.filter(d => fresh.has(d.id)).map(d => d.dataset.tab));
  for (const b of el('tabs').children) b.classList.toggle('new', freshTabs.has(b.dataset.tab));
  el('menu').classList.toggle('new', fresh.size > 0);
  for (const card of el('hub').children) card.classList.toggle('new', fresh.has(card.row?.key));
}
function openSection(id) {
  orderEpoch++;
  markSeen(id);
  rememberScroll();
  el('panel').dataset.section = id;
  showHub();
  el('tab-panel').scrollTop = 0;
  el('section-back').focus({preventScroll: true});
}
el('section-back').onclick = () => {
  const from = el('panel').dataset.section;
  el('panel').dataset.section = '';
  showHub();
  restoreScroll();
  document.getElementById('card-' + from)?.focus({preventScroll: true});
};
const announced = {capture: null, hazard: ''};
// The first recast is offered once per visit, until one is made.
let recastOffered = false;
function hud(now = false) {
  if (save?.front && !recastOffered && !save.recast?.count && echoGain(save) > 0) {
    recastOffered = true;
    message('재주조할 수 있습니다 · 제작 메뉴의 강화 아래에서 잔향을 미리 볼 수 있습니다');
  }
  // Credits at the top of the screen, once the machine has its drill.
  el('credits-top').hidden = !save?.front;
  // Before the drill, the rock count is the one thing on screen (docs/DIG_unified_design.md §2).
  el('rocks-top').hidden = !save || !!save.front;
  if (save && !save.front) setText(el('rocks-top').firstElementChild, num(save.rocks ?? 0));
  if (save?.front) showTopCredits();
  el('menu').hidden = !save?.front;
  el('menu').setAttribute('aria-expanded', String(panel));
  setText(el('menu'), panel ? '닫기 ✕' : '메뉴');
  el('panel').hidden = !panel;
  el('scrim').hidden = !panel;
  document.body.classList.toggle('sheet-open', panel);
  const wait = menuGap - (performance.now() - menuAt);
  if (!panel || now || wait <= 0) showMenu();
  else if (!menuTimer) menuTimer = setTimeout(showMenu, wait);
  showQuick();
  showViewMode();
  if (save?.front) updateBadges();
  if (!panel) {
    el('reset-prompt').hidden = true;
    el('reset').hidden = false;
  }
  el('confirm-reset').disabled = false;
  if (panel) el('cargo').textContent = (save?.cargo ?? []).map((n,i) => n ? cargoNames[i] + ' × ' + n : '').filter(Boolean).join(' · ');
  if (panel && save.front) {
    const cargo = el('cargo');
    // Hull, drill and energy live in the gauges; the menu keeps only what they don't show.
    const grown = growth(save);
    cargo.textContent = [cargo.textContent, save.drillMax < 100 ? '드릴 최대 내구도 ' + save.drillMax + '%' : '',
      grown >= 1.005 ? '기체 크기 ×' + grown.toFixed(2) + ' (채굴 ' + num(save.blocksMined) + ')' : ''].filter(Boolean).join(' | ');
  }
  const condition = save?.drillCondition ?? 100;
  const ceramic = save?.ceramic ?? 0;
  el('fire-ceramic').hidden = !save?.front || save.rocks < ceramicRocks(save);
  el('fire-ceramic').disabled = !powered('fire-ceramic');
  el('fire-ceramic').firstChild.textContent = powered('fire-ceramic') ? '세라믹 가열 ' : lowPower('fire-ceramic') + ' ';
  el('fire-ceramic').lastElementChild.textContent = '암석 ' + ceramicRocks(save) + '개 · 에너지 ' + energyCost['fire-ceramic'];
  el('repair').hidden = !save?.front || condition >= save.drillMax && save.drillMax > 0 || ceramic < repairCost(save);
  el('repair').disabled = false;
  markBans();
  showDrillDown(condition, ceramic);
  el('emergency').hidden = !save?.front || condition !== 0 || ceramic >= repairCost(save) || save.rocks >= ceramicRocks(save);
  el('emergency').disabled = !!laserJob || (!el('emergency').hidden && !laserHit());
  if (panel && save?.front) {
    el('materials').textContent = '세라믹 ' + ceramic + (condition < 100 && !ceramic ?
      ' · 수리용 세라믹 1개 필요 (암석 ' + save.rocks + '/' + ceramicRocks(save) + ')' : '');
  }
  // The first sensitive find counts down in world time; later ones wait.
  const pending = save?.front && save.captures?.[0];
  const left = pending ? pending.expiresAt - world.elapsed : 0;
  el('capture-alert').hidden = el('capture').hidden = !pending || left <= 0;
  if (pending && left > 0) {
    const rule = captureRule(pending);
    const captureKey = pending.id ?? pending.expiresAt;
    if (announced.capture !== captureKey) {
      announced.capture = captureKey;
      announce(rule.alert + ' · ' + rule.button, true);
    }
    const verb = rule.button.split(' ')[0];
    el('capture-alert').textContent = rule.alert + ' · ' + (verb === '기체' ? '포집' : verb === '냉각' ? '밀봉' : verb) + '까지 ' + Math.ceil(left) + '초' +
      (save.captures.length > 1 ? ' · 대기 ' + (save.captures.length - 1) : '');
    el('capture').textContent = rule.button;
  }
  el('capture').disabled = false;
  const hazard = world.hazard;
  const alerted = hazardVisible && hazard && !hazard.spent;
  // A lava chunk is felt by the sensor even out of sight.
  // An exit onto lava starts pushing it out 20 s after arrival (world.js pourDelay).
  const pouring = !alerted && save?.front && world.portals().some(p => p.exit && p.beyond === 'lava' &&
    Math.hypot(...p.point.map((v, i) => v - pos[i])) <= sensorRange(save));
  const molten = !alerted && (pouring || (sensor && save?.front && world.lavaDistance(pos) <= sensorRange(save)));
  const moltenText = pouring ? (world.elapsed < 20 ? '용암 유입 경고 · ' + Math.ceil(20 - world.elapsed) + '초 · 출구에서 벗어나기' : '용암 유입 중 · 출구 주의') : '고열 감지 · 용암 청크';
  // The accident day's item rain from the arrival exit (docs/dig-time-travel.md §3).
  const raining = !alerted && !molten && !!save?.front && (world.rainLeft?.() ?? 0) > 0 &&
    world.portals().some(p => p.exit && Math.hypot(...p.point.map((v, i) => v - pos[i])) <= sensorRange(save));
  // Depth toward the singularity in the black hole (docs/dig-black-hole.md §3): shown, not announced.
  const depth = !alerted && !molten && !raining && world.depth;
  const edge = depth && depth.deepest < horizon && depth.now === horizon - 1;
  const hazardKey = alerted ? hazard.kind + (hazard.fuse === null ? '' : ':lit') : molten ? 'molten' + Number(pouring) : raining ? 'rain' : edge ? 'horizon' : '';
  if (hazardKey !== announced.hazard) {
    announced.hazard = hazardKey;
    if (alerted) announce(hazard.kind === 'lava' ? '고열 감지 · 방향 전환' : hazard.fuse === null ? '불안정 광물 감지' : '충격 경고', true);
    else if (molten) announce(pouring ? '용암 유입 경고' : '고열 감지 · 용암 청크', true);
    else if (raining) announce('물품 비 · 출구 주의', true);
    else if (edge) announce('사건의 지평선 1청크 앞', true);
  }
  const pressing = save?.front ? pressureDamage(save.layer, sizeScale(save)) : 0;
  el('hazard-alert').hidden = !alerted && !molten && !raining && !depth && !pressing;
  // Only what needs an answer in seconds beeps; standing states (depth, pressure) stay quiet.
  urgentAlert = !!alerted || (pouring && world.elapsed < 20);
  el('hazard-alert').textContent = alerted ? (hazard.kind === 'lava' ? '고열 감지 · 방향 전환' :
    hazard.fuse === null ? '불안정 광물 감지' : '충격 경고 · ' + Math.ceil(hazard.fuse) + '초') : molten ? moltenText :
    raining ? '물품 비 · 출구에서 물건이 쏟아짐 · 남은 ' + world.rainLeft() :
    depth ? (depth.deepest >= horizon ? '지평선 안 · 특이점까지 ' + (singularity - depth.now) + '청크' :
      depth.now === horizon - 1 ? '사건의 지평선 · 1청크 앞 · 넘으면 돌아올 수 없음' :
      '블랙홀 · 특이점 쪽 깊이 ' + depth.now + ' / ' + singularity + (depth.deepest > depth.now ? ' · 최대 ' + depth.deepest : '')) +
      ' · 조석 ' + num(Math.round(tide(sizeScale(save), depth.now) * 100) / 100) + '%/초 · 바깥 시간 ×' + dilation :
    pressing ? '내핵 압력 · 기체 ×' + sizeScale(save).toFixed(2) + ' > 한도 ×' + layers[save.layer].pressure + ' · 손상 ' + pressing.toFixed(1) + '%/초' : '';
  el('stabilize').hidden = !(alerted && hazard.kind === 'volatile' && hazard.fuse !== null && Math.hypot(...hazard.point.map((v,i) => v-pos[i])) <= 2.5);
  el('stabilize').disabled = false;
  const marker = el('sensor');
  const nearest = world.portals().reduce((best, portal) => {
    const distance = Math.hypot(...portal.point.map((v, i) => v - pos[i]));
    return !best || distance < best.distance ? {portal, distance} : best;
  }, null);
  const mouth = nearest?.portal.point;
  marker.hidden =
    !sensor || !mouth || Math.hypot(...mouth.map((v, i) => v - pos[i])) > sensorRange(save);
  // Through the wide lens or on the front monitor the marker follows the
  // renderer's own projection; hidden when the portal is not on screen there.
  const lensView = render.view?.();
  let mark = null;
  if (!marker.hidden && lensView && lensView.mode !== 'perspective') {
    const [x, y, z] = render.project(mouth);
    if (z > 1) marker.hidden = true;
    else mark = {x: (x + 1) / 2 * canvas.clientWidth, y: (1 - y) / 2 * canvas.clientHeight, angle: 0, offscreen: false};
  }
  if (!marker.hidden) {
    mark ??= portalMarker(
      mouth,
      render.eye?.() ?? pos,
      yaw,
      pitch,
      canvas.clientWidth,
      canvas.clientHeight,
      lensView?.focal,
    );
    marker.classList.toggle('offscreen', mark.offscreen);
    // Off screen, the arrow circles the hull toward the portal instead of
    // sitting on the screen's edge.
    if (mark.offscreen) mark = {...mark, ...aroundHull(mark.angle)};
    marker.style.left = mark.x + 'px';
    // Kept clear of the header and quick bar above and the buttons below.
    marker.style.top = (mark.offscreen ? mark.y : Math.min(Math.max(mark.y, 150), canvas.clientHeight - 110)) + 'px';
    marker.style.transform =
      'translate(-50%, -50%) rotate(' + mark.angle + 'rad)';
    marker.classList.toggle('exposed', true);
  }
}

// The drill-mounted notice shows for 3 s. The time is kept for this tab so a
// page reloaded just as the drill went on still shows it.
const mountedKey = 'dig-mounted-at';
function noteMounted(at) {
  // Pending until drawn: on a slow device the first frame after mounting can
  // come later than 3 s, and the notice must still show once.
  installedUntil = at + 3000;
  installedPending = true;
  try { sessionStorage.setItem(mountedKey, String(at)); } catch { /* the notice just shows here */ }
}
function syncSave(force = false) {
  const latest = readSave();
  if (!force && latest.revision === save?.revision) return;
  const mounted = !save?.front && latest.front;
  save = latest;
  loadWorld();
  if (mounted) noteMounted(Date.now());
  if (!save.front) closeMenu({render: false});
}
try {
  save = readSave();
} catch (e) {
  fatal = true;
  message(e.message);
  offerRepair();
}
// An unreadable save: name the one part that breaks it and offer to put just
// that part back to its start (the original is kept as a backup), or copy
// the raw record to send in. Nothing changes without the player's choice.
function offerRepair() {
  const found = diagnoseSave();
  const copy = async () => {
    try { await navigator.clipboard.writeText(localStorage.getItem(saveKey) ?? ''); message('저장 기록을 복사했습니다'); }
    catch { message('복사하지 못했습니다'); }
  };
  el('ask-text').textContent = found
    ? '저장 기록 중 「' + found.name + '」 부분을 읽을 수 없습니다.\n그 부분만 처음 상태로 되돌리면 나머지 진행(광물·연구·강화 등)은 그대로 이어집니다. 원본은 백업해 둡니다.'
    : '저장 기록을 읽을 수 없습니다. 원본은 그대로 보존되어 있습니다.\n저장 기록을 복사해 보내 주시면 원인을 확인할 수 있습니다.';
  el('ask-yes').textContent = found ? '그 부분만 되돌리고 계속' : '저장 기록 복사';
  el('ask-no').textContent = found ? '저장 기록 복사' : '닫기';
  el('ask-yes').onclick = () => {
    if (!found) return copy();
    repairSave(found);
    location.reload();
  };
  el('ask-no').onclick = () => found ? copy() : (el('ask').hidden = true);
  // Starting over: asked twice, the record kept under the backup key first.
  const reset = el('ask-reset');
  reset.hidden = false;
  reset.textContent = '기록 버리고 다시 시작';
  reset.onclick = () => {
    if (!reset.dataset.sure) {
      reset.dataset.sure = '1';
      reset.textContent = '정말 처음부터 시작할까요? 한 번 더 누르세요';
      return;
    }
    discardSave();
    location.reload();
  };
  el('ask').hidden = false;
}
// Camera zoom (docs/dig-360-view.md). Mouse wheel on PC, two-finger pinch on
// touch. Kept on this device. The camera sits at the centre of the hull's
// sphere (first person, 2026-12-11) and never moves for a zoom: zooming in
// narrows the lens (up to 2.5× at zoomFloor), zooming out widens it up to
// the whole sphere at zoomMax; zooming out further opens the nine monitors.
const zoomKey = 'dig-camera-zoom', monitorKey = 'dig-camera-monitors';
const zoomFloor = () => 0.4;
let lens = {zoom: 1, monitors: false, push: 1};
try {
  lens.zoom = Math.min(zoomMax, Math.max(0.01, Number(localStorage.getItem(zoomKey)) || 1));
  lens.monitors = localStorage.getItem(monitorKey) === '1';
} catch { /* storage may be blocked */ }
function keepLens(next) {
  const before = modeOf(lens);
  lens = next;
  try {
    localStorage.setItem(zoomKey, String(lens.zoom));
    localStorage.setItem(monitorKey, lens.monitors ? '1' : '0');
  } catch { /* storage may be blocked */ }
  showViewMode();
  if (modeOf(lens) !== before && modeOf(lens) !== 'default') message('시야 · ' + viewLabels[modeOf(lens)]);
}
// A wheel step or pinch: the zoom it asks for, relative to now.
const setZoom = value => keepLens(zoomTo(lens, value, zoomFloor()));
// The view switch (header button and settings): default → 360° → nine monitors.
function showViewMode() {
  // The 2D fallback renderer has no cube views: no monitors there.
  const mode = modeOf(lens), on = lens.monitors && !!save?.front && !!render.view;
  // Between the default and 360° the label gives the short side's angle.
  const label = mode === 'default' && Math.abs(lens.zoom - 1) > 1e-6 ? render.lensLabel?.(viewAngle(lens.zoom)) ?? Math.round(viewAngle(lens.zoom) * 360 / Math.PI) + '°' : viewLabels[mode];
  setText(el('view-mode'), '시야 · ' + label);
  setText(el('view-setting'), '화면 · ' + label + ' (휠·두 손가락으로도 전환)');
  el('view-mode').hidden = !save?.front;
  el('monitors').hidden = !on;
  document.body.classList.toggle('monitors', on);
  if (on) showStorage();
}
el('view-mode').onclick = el('view-setting').onclick = () => keepLens(nextMode(lens));
// The system log on the monitors: every notice that passes on screen, newest
// last, 40 kept. Read from the notice lines themselves, so nothing that
// writes them has to know about the log.
const systemLog = [];
function logLine(text) {
  text = (text ?? '').trim();
  if (!text || systemLog.at(-1)?.text === text) return;
  const at = new Date();
  systemLog.push({text, at: String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0')});
  if (systemLog.length > 40) systemLog.shift();
  const list = el('system-log');
  const li = document.createElement('li');
  li.append(Object.assign(document.createElement('time'), {textContent: systemLog.at(-1).at}), text);
  list.append(li);
  while (list.children.length > systemLog.length) list.firstElementChild.remove();
  if (!el('monitors').hidden) li.scrollIntoView({block: 'nearest'});
}
for (const id of ['message', 'discovery-notice', 'memory-line', 'story-line', 'fabrication', 'hazard-alert', 'capture-alert']) {
  const node = el(id);
  if (node) new MutationObserver(() => logLine(node.textContent)).observe(node, {childList: true, characterData: true, subtree: true});
}
// Storage on the monitors: rocks, ceramic, minerals by count, pieces found.
let storageKey = '';
function showStorage() {
  if (!save?.front || el('monitors').hidden) return;
  const rows = [['일반 암석', save.rocks ?? 0], ['세라믹', save.ceramic ?? 0],
    ...Object.entries(save.minerals ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([id, n]) => [mineralName(id), n]),
    ['발견물', (save.finds?.length ?? 0) + (save.specimens?.length ?? 0)]].filter(([, n], i) => i < 2 || n > 0);
  rows.unshift(['크레딧', showsEndless(valueCollapse(save), age) ? '∞' : save.credits ?? 0]);
  rows.push(['적재', num(load(save)) + ' / ' + num(capacity(save))]);
  const key = rows.map(r => r.join(':')).join('|');
  if (key === storageKey) return;
  storageKey = key;
  el('storage-list').replaceChildren(...rows.map(([name, n]) => {
    const li = document.createElement('li');
    li.append(Object.assign(document.createElement('span'), {textContent: name}), Object.assign(document.createElement('b'), {textContent: typeof n === 'number' ? num(n) : n}));
    return li;
  }));
}
loadWorld();
// loadWorld clears notices; a drill mounted just before a reload keeps its own.
// A notice not yet drawn still shows once, however long the reload took;
// one drawn under 3 s ago keeps its remainder.
try {
  const at = Number(sessionStorage.getItem(mountedKey)), shown = Number(sessionStorage.getItem(mountedKey + '-shown'));
  if (save?.front && at && !(shown >= at) && Date.now() - at < 15000) {
    installedUntil = at + 3000;
    installedPending = true;
  } else if (save?.front && shown >= at && Date.now() - shown < 3000) installedUntil = shown + 3000;
} catch { /* no carried notice */ }
hud();
// A press that arrives while a save is running waits for it instead of being
// lost; the world's own saves (mining, checkpoints) simply retry next frame.
const worldOps = ['collect', 'drill', 'laser', 'strike', 'crumble', 'checkpoint', 'blast', 'pickup', 'collect-ejected', 'take-stored', 'repair-hull', 'cross-chunk', 'melt-wagon', 'transit', 'reboot'];
let queued = null;
async function write(op, after) {
  if (fatal) return;
  if (busy) {
    if (!worldOps.includes(op?.type ?? op)) queued = [op, after];
    return;
  }
  // A running challenge's ban is told before any save is tried (docs/dig-challenges.md §4).
  const ban = save && banned(save, counterFor(op?.type ?? op, op), op?.type ?? op, op);
  if (ban) { message(ban); return; }
  busy = true;
  hud();
  const type = op?.type ?? op;
  try {
    let session = ['collect','drill','laser','strike','crumble','repair','fire-ceramic','checkpoint','blast','pickup','capture','collect-ejected','take-stored','repair-hull','patch-hull','resonate','bounce','plant-seed','new-world','cross-chunk'].includes(type)
      ? {hull, pos, velocity, drift, yaw, pitch, sensor, entered: world.portals().indexOf(entered), world: world.snapshot()}
      : null;
    // The world halved (or doubled) around the body: built by rescaleWorld.
    if (op?.type === 'rescale') { session = op.session; op = {type: 'rescale', stage: op.stage}; }
    if (op?.type === 'transit') {
      const destination = createWorld(false, undefined, op.radius, op.strength, undefined, undefined, newSeed((save.trips ?? 0) + 1), save.portalTarget, op.beyond, timeless(save.portalTarget) ? 'now' : save.portalEra ?? 'now', formScale(save), save.universe);
      destination.setStage(stageOf(save));
      session = {hull,pos:[0.5,0.5,0.5],velocity:[0,0,0],drift,yaw:0,pitch:0,sensor:false,entered:-1,world:destination.snapshot()};
    }
    const before = save;
    save = await commit(save.revision, op, session);
    // Life creation plays when the third seed is fully grown, whatever the work was.
    if (save.endingsSeen.includes('life') && !before.endingsSeen?.includes('life')) setTimeout(() => playEnding('life'), 1200);
    // Pieces the save flung out of a full train join this world.
    if (save.session?.world) world.syncEjected(save.session.world.chunks);
    if (save.rocks > before.rocks && ['collect','laser','drill'].includes(type)) lastRockGain = age;
    // What the save did, heard: cut stone, goods drawn in, a portal crossed.
    if (['collect','laser','drill','crumble','strike','blast'].includes(type)) cue('cut');
    if (['pickup','take-stored','collect-ejected','capture'].includes(type)) cue('pickup');
    if (type === 'transit') cue('portal');
    const gained = mineralIds.filter(id => (save.minerals?.[id] ?? 0) > (before.minerals?.[id] ?? 0));
    if (gained.length && ['laser','drill'].includes(type)) {
      // The count rises on the recent pickups at the lower left (showRecent);
      // the middle of the screen stays for what needs attention.
      const first = gained.find(id => !before.mineralLog?.includes(id));
      if (first) {
        discoveryNoticeUntil = age + 2;
        el('discovery-notice').textContent = '발견 도감에 기록됨 · ' + mineralName(first);
      }
    }
    // A part of the machine's own body: the recollection shows apart from work messages.
    const regained = (save.selfParts ?? []).filter(id => !(before.selfParts ?? []).includes(id));
    if (regained.length) {
      const part = selfParts.find(p => p.id === regained.at(-1));
      message('몸체 조각 회수 · ' + part.name);
      // With the last part, the death underneath every other memory comes back too.
      el('memory-line').textContent = part.recollection + (finalMemory(save.selfParts.length) ? ' … ' + finalMemory(save.selfParts.length) : '');
      memoryUntil = age + (finalMemory(save.selfParts.length) ? 20 : 10);
      discoveryNoticeUntil = age + 3;
      el('discovery-notice').textContent = '기억 일부 복구 · ' + save.selfParts.length + ' / ' + selfParts.length;
      // With the last memory back, the ending chosen from the player's habits follows it.
      if (save.ending && !before.ending) {
        const won = save.challenge.done.find(id => !before.challenge?.done?.includes(id));
        const closing = won ? '도전 완료 · ' + challenges[won].label + ' · ' + challenges[won].reward : null;
        setTimeout(() => playEnding(save.ending, closing), 8000);
        if (won) message(closing, {hold: true});
        // Seeing the last of the three endings brings the epilogue after it.
        if (allEndingsSeen(save) && !allEndingsSeen(before))
          setTimeout(() => playEnding(epilogue.id), 8000 + ((endingById(save.ending).lines.length + (won ? 1 : 0)) * 4.5 + 5) * 1000);
      }
    }
    // Wagons gone without being uncoupled stayed behind in a collapsed chunk or a small portal.
    if ((save.wagons?.length ?? 0) < (before.wagons?.length ?? 0) && type !== 'remove-wagon') {
      const text = '화물칸 ' + (before.wagons.length - save.wagons.length) + '량 소실 · 광물 ' + (load(before) - load(save)) + (type === 'melt-wagon' ? '개와 함께 용암에 녹음' : type === 'cross-chunk' ? '개 · 화물이 사방으로 튕겨 나감' : '개와 함께 남겨짐');
      message(text);
      // Mining messages follow quickly, so the loss also stays at the top for a while.
      discoveryNoticeUntil = age + 4;
      el('discovery-notice').textContent = text;
    }
    if ((save.leftBehind ?? 0) > (before.leftBehind ?? 0) && !(before.leftBehind > 0 && load(before) >= capacity(before)))
      message('화물칸 가득 · 채굴한 광물과 아이템을 기계 밖으로 튕겨냅니다');
    // A new step of realisation about the trade counterpart shows like a memory.
    if (insightStage(save) > insightStage(before)) {
      el('memory-line').textContent = insightStages[insightStage(save)].text;
      memoryUntil = age + 10;
    }
    // Finished events that may raise a story clue; the director decides whether one shows.
    if (type === 'transit') story.emit('arrival', save.trips);
    // The warehouse clue track: kinds of single-substance chunks seen (docs/dig-pure-chunks.md §8).
    for (const step of [clueSteps.murmur, clueSteps.last])
      if ((save.pureLog?.length ?? 0) >= step && (before.pureLog?.length ?? 0) < step) story.emit('pure_count', step);
    for (const step of [tidySteps.murmur, tidySteps.last])
      if (tidiness(save) >= step && tidiness(before) < step) story.emit('vault_tidy', step);
    if (type === 'decompose' || type === 'decompose-all') noteSorting();
    for (const kind of save.research.filter(k => !before.research?.includes(k))) story.emit('material_identified', kind);
    if ((save.memoryLog?.length ?? 0) > (before.memoryLog?.length ?? 0)) story.emit('memory_recognized', 'film' + save.memoryLog.length);
    for (const id of (save.selfParts ?? []).filter(id => !before.selfParts?.includes(id))) story.emit('memory_recognized', 'part:' + id);
    for (const p of (save.finds ?? []).filter(p => findById(p.kind)?.category === 'alien' && !before.findLog?.includes(p.kind))) story.emit('life_found', p.kind);
    if (['sell', 'buy', 'auction', 'bid', 'cancel-auction'].includes(type)) launchDrone();
    const had = new Set([...(before.specimens ?? []), ...(before.finds ?? [])].map(p => p.id));
    const freshFinds = (save.finds ?? []).filter(p => !had.has(p.id));
    if (freshFinds.length && type !== 'capture') {
      message(freshFinds.map(p => '발견 · ' + findLabel(p) + (findById(p.kind).setting ? ' (' + findById(p.kind).setting + ')' : '') +
        (p.durability !== undefined ? ' · 내구도 ' + p.durability + '%' : '') +
        (baseOf(p.kind) === 'desk_clock' ? ' · ' + clockText(p.stoppedAt) + '에 멈춤' : '')).join(' · '));
      const first = freshFinds.find(p => !before.findLog?.includes(p.kind));
      if (first) {
        discoveryNoticeUntil = age + 2;
        el('discovery-notice').textContent = '발견 도감에 기록됨 · ' + findById(first.kind).name;
        // A first alien piece shows how it was put together, and that the maker is unknown.
        if (alienNotes[baseOf(first.kind)]) {
          el('memory-line').textContent = alienNotes[baseOf(first.kind)];
          memoryUntil = age + 10;
        }
      }
    }
    const fresh = (save.specimens ?? []).filter(p => !had.has(p.id));
    if (fresh.length && type !== 'capture') {
      message(fresh.map(p => p.kind === 'capsule' ? specimenLabel(p.kind, null, p.element, p.form) + ' 회수' : '시료 발견 · ' + specimenLabel(p.kind, p.variant)).join(' · '));
      const first = fresh.find(p => !before.specimenLog?.includes(p.kind));
      if (first) {
        discoveryNoticeUntil = age + 2;
        el('discovery-notice').textContent = '발견 도감에 기록됨 · ' + (first.kind === 'capsule' ? '원소 표본 캡슐' : specimenById(first.kind).name);
      }
    }
    const kept = new Set([...(save.captures ?? []), ...(save.specimens ?? []), ...(save.finds ?? [])].map(p => p.id));
    const lost = (before.captures ?? []).filter(p => !kept.has(p.id));
    if (lost.length && !['transit', 'reboot', 'reset'].includes(type))
      message(lost.map(p => findById(p.kind)?.sensitive ? findLabel(p) + ' 폭발 · 드릴 -' + findById(p.kind).sensitive.damage
        : p.kind === 'capsule' ? specimenLabel(p.kind, null, p.element, p.form) + ' 폭발 · 드릴 -' + captureRule(p).damage
        : specimenLabel(p.kind, p.variant) + ' 소실').join(' · '));
    for (const a of before.auctions ?? []) tradeNames.set(a.id, pieceName(a.piece));
    const settled = (save.tradeLog ?? []).filter(entry => !(before.tradeLog ?? []).includes(entry));
    if (settled.length) message(settled.map(tradeLogText).join(' · '));
    if (type === 'craft') noteMounted(Date.now());
    checkpointAge = 0;
    if (saveFailures && worldOps.includes(type)) message('저장 복구 · 운행을 다시 시작합니다');
    saveFailures = 0;
    after?.();
  } catch (e) {
    try {
      syncSave(true);
    } catch {
      fatal = true;
    }
    // A world save that fails (storage full or blocked, a conflicting write)
    // halts driving and mining; saving is retried at a growing interval.
    if (worldOps.includes(type)) {
      saveFailures++;
      safeStopUntil = age + Math.min(10, 2 * saveFailures);
      message('저장 실패 · 안전 정지 · ' + Math.ceil(safeStopUntil - age) + '초 뒤 다시 저장합니다' + (e.message ? ' (' + e.message + ')' : ''));
    } else message(e.message || '저장 실패 · 다시 시도해 주세요.');
  } finally {
    busy = false;
    hud();
    if (queued) {
      const [next, then] = queued;
      queued = null;
      write(next, then);
    }
  }
}
window.addEventListener('storage', (e) => {
  if (e.key !== saveKey && e.key !== null) return;
  try {
    syncSave();
    message('다른 탭의 진행을 불러왔습니다.');
  } catch (e) {
    fatal = true;
    message(e.message);
  }
  hud();
});
function sound() {
  try {
    if (!audio) {
      audio = sfx.context();
      if (!audio) return;
      osc = audio.createOscillator();
      gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 99;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(sfx.bus());
      osc.start();
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    /* Audio may be unavailable until a user gesture. */
  }
}
sound();
document.addEventListener('pointerdown', sound);
el('stabilize').onclick = () => {
  const h = world.hazard;
  if (busy || fatal || !h || h.spent || h.fuse === null || !world.sense(pos,0).visible ||
      Math.hypot(...h.point.map((v,i) => v-pos[i])) > 2.5) return;
  h.spent = true;
  recoverCargo(2, '밀봉 회수 · 미확인 결정');
};
el('add-wagon').onclick = () => {
  // Past 16 m the first press only warns; the second confirms.
  if (trainLength(save) + 3 > safeLength && !confirmLong) { confirmLong = true; hud(true); return; }
  const confirm = confirmLong;
  confirmLong = false;
  write({type: 'add-wagon', confirm}, () => message('화물칸 연결 · 열차 ' + trainLength(save) + ' m'));
};
el('remove-wagon').onclick = () => write({type: 'remove-wagon'}, () => message('화물칸 분리 · 열차 ' + trainLength(save) + ' m'));
el('ending-skip').onclick = closeEnding;
// Entering the singularity: two of the offered laws, then a new universe (docs/dig-creation.md §4).
let pickedLaws = [];
function showLaws() {
  const offer = lawOffer(save.universe, save.marketSeed), need = pickCount(offer);
  setText(el('law-note'), '새 우주의 법칙을 ' + need + '개 고르세요 · 고른 법칙은 이후 모든 신세계에 쌓입니다');
  syncRows(el('law-list'), offer.map(id => ({key: id})), () => {
    const b = document.createElement('button');
    b.onclick = () => {
      const id = b.row.key;
      pickedLaws = pickedLaws.includes(id) ? pickedLaws.filter(x => x !== id) : [...pickedLaws, id].slice(-need);
      showLaws();
    };
    return b;
  }, (b, {key}) => {
    const n = lawLevel(save.universe, key) + 1;
    setText(b, laws[key].label + ' · ' + laws[key].effect(n) + (n > 1 ? ' · ' + n + '단계' : ''));
    b.setAttribute('aria-pressed', String(pickedLaws.includes(key)));
  });
  el('law-confirm').disabled = pickedLaws.length !== need;
}
el('singularity-enter').onclick = () => {
  pickedLaws = [];
  el('law-pick').hidden = false;
  showLaws();
};
el('law-confirm').onclick = () => {
  const first = save.universe.count === 0;
  write({type: 'new-world', laws: pickedLaws}, () => {
    el('singularity').hidden = true;
    el('law-pick').hidden = true;
    age = 0;
    loadWorld();
    message('새 우주 · ' + save.universe.count + '번째 · ' + pickedLaws.map(id => laws[id].label).join(' · '));
    if (first) setTimeout(() => playEnding('bigbang'), 600);
    else {
      el('memory-line').textContent = '또 하나의 점이 열렸다. 이번 법칙도 내가 정했다.';
      memoryUntil = age + 10;
    }
  });
};
// The singularity's choice (docs/dig-black-hole.md §5).
el('singularity-leave').onclick = () => write({type: 'bounce'}, () => {
  el('singularity').hidden = true;
  age = 0;
  loadWorld();
  message('특이점에서 돌아섬 · 지평선 밖으로 튕겨 나와 재기동 · 화물 유지');
  el('memory-line').textContent = '모든 것이 모인 곳의 가장 안쪽에서, 아직은 아니라고 돌아섰다. … 다시 눈을 뜬다.';
  memoryUntil = age + 10;
});
el('new-cycle').onclick = () => {
  if (!confirmCycle) { confirmCycle = true; cycleChallenge = null; hud(true); return; }
  confirmCycle = false;
  const challenge = cycleChallenge;
  cycleChallenge = null;
  write({type: 'new-cycle', challenge}, () => {
    if (challenge) message('도전 시작 · ' + challenges[challenge].label + ' · 금지: ' + challenges[challenge].ban, {hold: true});
    el('memory-line').textContent = '기억이 다시 흩어진다. 이번이 몇 번째인지는 알 수 없다.';
    memoryUntil = age + 10;
    message('새 회차 · 작업 기록은 남아 있다');
  });
};
function startStudy(kind) {
  write({type: 'research', kind}, () => message('분석 시작 · ' + findById(kind).name));
}
el('read-film').onclick = () => write({type: 'read-film'}, () => {
  // The fragment appears apart from ordinary messages and fades after a while.
  el('memory-line').textContent = fragments[save.memoryLog.at(-1)];
  memoryUntil = age + 8;
});
el('gamble-category').onchange = el('gamble-target').onchange = el('gamble-multiple').oninput = () => hud(true);
el('auction-source').onchange = () => hud(true);
// The multiple: a stepper for small changes, presets for the big jumps.
function setMultiple(n) {
  const input = el('gamble-multiple');
  input.value = String(Math.max(1, Math.min(maxMultiple, Math.round(n) || 1)));
  input.dispatchEvent(new Event('input'));
}
el('gamble-less').onclick = () => setMultiple(Number(el('gamble-multiple').value) - 1);
el('gamble-more').onclick = () => setMultiple(Number(el('gamble-multiple').value) + 1);
for (const b of document.querySelectorAll('.presets [data-multiple]')) b.onclick = () => setMultiple(Number(b.dataset.multiple));
el('build-portal').onclick = () => withElements(portalCost.elements, energyCost['build-portal'], '포탈 제작',
  () => write({type: 'build-portal'}, () => {
    message('포탈 제작 완료');
    setTimeout(() => playEnding('portal'), 1200);
  }));
el('gamble-draw').onclick = () => {
  const c = gambleChoice();
  if (!c.ok) return;
  write({type: 'gamble', category: c.category, id: c.id, multiple: c.multiple}, () => {
    const e = save.gambleLog[0];
    message((e.win ? '당첨 · ' + targetName(e.category, e.id) + ' × ' + e.multiple : '낙첨 · 담보 ' + credit(e.stake) + ' 소실'));
  });
};
el('auction').onclick = () => {
  const value = el('auction-source').value;
  if (value) auctionValue(value);
};
el('capture').onclick = () => {
  const pending = save?.captures?.[0];
  if (!pending) return;
  write({type: 'capture', id: pending.id}, () =>
    message((findById(pending.kind) ? findLabel(pending) : specimenLabel(pending.kind, pending.variant, pending.element, pending.form)) + ' 회수'));
};
el('refire-shards').onclick = () => write('refire-shards', () => message('세라믹 파편 재소성 · 세라믹 1개'));
el('patch-hull').onclick = () => write({type: 'patch-hull'}, () => {
  hull = Math.min(100, hull + plateHull);
  message('경량 판재로 기체 보강 · 기체 ' + Math.ceil(hull) + '%');
});
el('fire-ceramic').onclick = () => write('fire-ceramic', () => message('암석 가열 완료 · 세라믹 1개'));
// Buttons a running challenge forbids (docs/dig-challenges.md §4).
for (const [id, ban] of [['repair', 'repair'], ['read-film', 'research'], ['build-portal', 'research']]) el(id).dataset.ban = ban;
el('universe-reroll').onclick = () => write('reroll-laws', () => message('법칙 후보를 다시 뽑았습니다'));
el('repair').onclick = () => { const before = save.drillMax; write('repair', () => {
  laserJob = null;
  contact = null;
  timer = 0;
  message(repairText(before));
}); };
// A broken drill with no repair automation running: the repair waits on an
// action card, low in the middle of the screen. Ceramic is fired first when only rocks are there.
function showDrillDown(condition, ceramic) {
  const box = el('drill-down'), b = el('drill-fix');
  // One action card at a time: a pending confirmation takes the place first.
  box.hidden = !save?.front || panel || condition !== 0 || isOn(save, 'repair') || !allowed('repair') || !el('ask').hidden;
  if (box.hidden) return;
  const cost = repairCost(save), verb = save.drillMax <= 0 ? '드릴 재조립 ' : '드릴 수리 ';
  const fire = ceramic < cost && save.rocks >= ceramicRocks(save) && cost - ceramic === 1;
  // Short of materials the card says why and points at the emergency laser,
  // instead of a greyed button (docs/dig-4d-contextual-menu-ui-detail-20261125.md §2).
  const short = ceramic < cost && !fire;
  b.hidden = short;
  el('drill-need').hidden = !short;
  if (short) setText(el('drill-need'), '세라믹 ' + ceramic + '/' + cost + ' · 암석 ' + save.rocks + '/' + ceramicRocks(save) +
    ' · 긴급 레이저로 암석을 모으면 수리할 수 있습니다');
  b.disabled = busy || (ceramic < cost && !(fire && powered('fire-ceramic')));
  setText(b.firstChild, ceramic >= cost ? verb : fire ? '세라믹 가열 후 수리 ' : '세라믹 부족 ');
  setText(b.lastElementChild, ceramic >= cost ? '세라믹 ' + cost + '개' : fire ?
    (powered('fire-ceramic') ? '암석 ' + ceramicRocks(save) + '개' : lowPower('fire-ceramic')) :
    '세라믹 ' + ceramic + '/' + cost + ' · 암석 ' + save.rocks + '/' + ceramicRocks(save));
}
el('drill-fix').onclick = () => {
  if (busy || save?.drillCondition !== 0) return;
  if ((save.ceramic ?? 0) >= repairCost(save)) return el('repair').onclick();
  write('fire-ceramic', () => {
    message('암석 가열 완료 · 세라믹 1개');
    if ((save.ceramic ?? 0) >= repairCost(save)) setTimeout(() => el('repair').onclick());
  });
};
el('emergency').onclick = () => {
  if (busy || laserJob || save?.drillCondition !== 0) return;
  const hit = laserHit();
  if (hit) {
    laserJob = {cell:[hit.x,hit.y,hit.z], elapsed:0};
    message('긴급 레이저 채굴 중');
    hud();
  }
};
// Opening and closing the menu go through one place, so every way out
// (menu button, outside tap, Escape, Android back) leaves the same state:
// focus back on the menu button and no stray history entry.
// Back and Escape use CloseWatcher where the browser has it; elsewhere one
// history entry stands for the open menu and Escape is heard directly.
let closer = null;
// While the menu is open the scene behind it is out of reach for keys and
// assistive tech too, except the alerts and the action bar.
const behindMenu = () => [el('scene'), document.querySelector('header'), el('quick'), document.querySelector('aside'),
  el('story-line'), el('sensor'), document.querySelector('.scene-overlay')].filter(Boolean);
// What happened while the menu was open, said once when it closes.
let openedWith = null;
// Fitting a piece moves it from storage to a slot; it is still a find.
const tally = () => ({rocks: save.rocks, load: load(save), credits: save.credits, finds: save.finds.length + save.specimens.length + fitted(save).length});
function closingSummary() {
  if (!openedWith || !save?.front) return '';
  const now = tally(), parts = [];
  const add = (label, d, f = num) => { if (d) parts.push(label + ' ' + (d > 0 ? '+' : '−') + f(Math.abs(d))); };
  add('암석', now.rocks - openedWith.rocks);
  add('화물', now.load - openedWith.load);
  add('크레딧', now.credits - openedWith.credits);
  add('발견', now.finds - openedWith.finds);
  return parts.length ? '메뉴를 연 동안 · ' + parts.join(' · ') : '';
}
function openMenu() {
  if (panel) return;
  orderEpoch++;
  panel = true;
  openedWith = save?.front ? tally() : null;
  for (const n of behindMenu()) n.inert = true;
  if (window.CloseWatcher) {
    try {
      closer = new CloseWatcher();
      closer.onclose = () => { closer = null; closeMenu(); };
    } catch { closer = null; }
  }
  if (!closer) {
    try { history.pushState({digMenu: true}, ''); closer = 'history'; } catch { closer = null; }
  }
  hud(true);
  restoreScroll();
  // Focus lands on the chosen tab, without scrolling the page.
  el('tabs').querySelector('[aria-selected="true"]')?.focus({preventScroll: true});
}
function closeMenu({render = true} = {}) {
  if (!panel) return;
  rememberScroll();
  panel = false;
  const watcher = closer;
  closer = null;
  if (watcher === 'history') { if (history.state?.digMenu) history.back(); }
  else watcher?.destroy?.();
  for (const n of behindMenu()) n.inert = false;
  if (el('panel').contains(document.activeElement)) el('menu').focus({preventScroll: true});
  const summary = render ? closingSummary() : '';
  openedWith = null;
  if (render) hud(true);
  if (summary) { message(summary, {hold: true}); announce(summary); }
}
// Back (or forward past it) while open closes the menu; the entry is already gone.
window.addEventListener('popstate', () => {
  if (closer !== 'history' || !panel) return;
  closer = null;
  closeMenu();
});
window.addEventListener('keydown', e => {
  // A CloseWatcher hears Escape itself.
  const watched = closer && closer !== 'history';
  if (e.key === 'Escape' && panel && !watched) { e.preventDefault(); closeMenu(); }
});
el('menu').onclick = () => panel ? closeMenu() : openMenu();
// Sheet height: half or full, remembered on this device. The handle drags
// the height live; on release it snaps to the nearer one, or closes the menu
// when pulled below a third of half height. A tap or Enter toggles.
const heightKey = 'dig-sheet-height';
function setSheetHeight(h) {
  el('panel').dataset.height = h;
  try { localStorage.setItem(heightKey, h); } catch { /* session only */ }
}
try { setSheetHeight(localStorage.getItem(heightKey) === 'full' ? 'full' : 'half'); } catch { setSheetHeight('half'); }
{
  const handle = el('sheet-handle'), sheet = el('panel');
  let drag = null;
  const toggle = () => setSheetHeight(sheet.dataset.height === 'full' ? 'half' : 'full');
  handle.addEventListener('pointerdown', e => {
    const box = sheet.getBoundingClientRect();
    // The sheet's bottom edge stays put; full height reaches just under the top.
    drag = {id: e.pointerId, y: e.clientY, h: box.height, max: box.bottom - 24, moved: 0};
    handle.setPointerCapture(e.pointerId);
    sheet.classList.add('dragging');
  });
  handle.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.abs(dy));
    sheet.style.height = Math.max(60, Math.min(drag.max, drag.h - dy)) + 'px';
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    sheet.classList.remove('dragging');
    const now = sheet.getBoundingClientRect().height;
    sheet.style.height = '';
    if (was.moved < 6) { toggle(); return; }
    // Snap to the nearer height (half is 48dvh); far below half closes.
    const halfPx = Math.min(window.innerHeight * 0.48, was.max);
    if (now < halfPx / 3) { closeMenu(); return; }
    setSheetHeight(Math.abs(now - halfPx) <= Math.abs(now - was.max) ? 'half' : 'full');
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSheetHeight('full'); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSheetHeight('half'); }
  });
}
// Each tab keeps its own scroll position for the session.
const tabScroll = {};
function rememberScroll() { tabScroll[el('panel').dataset.tab] = el('tab-panel').scrollTop; }
function restoreScroll() { el('tab-panel').scrollTop = tabScroll[el('panel').dataset.tab] ?? 0; }
// Menu tabs: the panel shows only the sections of the chosen tab. The choice
// is remembered on this device.
// Tabs follow the ARIA tabs pattern: only the chosen tab is in the Tab
// order, arrow keys (and Home/End) move between tabs and choose at once,
// and the one panel is labelled by the chosen tab.
function chooseTab(tab) {
  el('panel').dataset.tab = tab;
  for (const b of el('tabs').children) {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  el('tab-panel').setAttribute('aria-labelledby', 'tab-' + tab);
  try { localStorage.setItem('dig-menu-tab', tab); } catch { /* session only */ }
}
el('tabs').addEventListener('keydown', e => {
  const tabs = [...el('tabs').children], i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[e.key];
  if (next === undefined) return;
  e.preventDefault();
  const b = tabs[(next + tabs.length) % tabs.length];
  b.focus();
  b.click();
});
for (const b of el('tabs').children) b.onclick = () => {
  orderEpoch++;
  rememberScroll();
  chooseTab(b.dataset.tab);
  el('panel').dataset.section = '';
  showHub();
  restoreScroll();
};
try { chooseTab(localStorage.getItem('dig-menu-tab') || 'work'); } catch { chooseTab('work'); }
// A click anywhere outside the menu closes it; the menu button toggles it itself.
// Checked while capturing, before any handler can rebuild the clicked element.
document.addEventListener('click', e => {
  if (!panel || el('panel').contains(e.target) || el('menu').contains(e.target) || el('alerts').contains(e.target)) return;
  closeMenu();
}, {capture: true});
// Share codes: progress another person can play from (the world in play is
// rebuilt). Restoring first copies this browser's progress to the clipboard;
// if that copy fails, nothing is replaced.
el('share-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(await shareCode(save));
    message('진행 공유 코드를 복사했습니다');
  } catch { message('복사하지 못했습니다'); }
};
el('share-open').onclick = () => {
  el('share-prompt').hidden = !el('share-prompt').hidden;
  if (!el('share-prompt').hidden) el('share-input').focus();
};
el('share-restore').onclick = async () => {
  let shared;
  // A code of an earlier edition is restored in its preserved edition.
  const old = legacyCode(el('share-input').value);
  if (old) { message(old.label + '입니다 · 보존판에서 복원하세요'); showLegacy(old); return; }
  try { shared = await readShareCode(el('share-input').value); }
  catch (e) { message(e.message); return; }
  const stats = '광물 ' + num(load(shared)) + ' · 크레딧 ' + num(shared.credits ?? 0) + ' · 채굴 ' + num(shared.blocksMined ?? 0) + '블록';
  ask('공유 코드의 진행으로 바꿉니다 (' + stats + ').\n지금 진행은 먼저 클립보드에 공유 코드로 백업합니다. 백업 복사가 안 되면 바꾸지 않습니다.', async () => {
    try { await navigator.clipboard.writeText(await shareCode(save)); }
    catch { message('백업을 복사하지 못해 지금 진행을 유지합니다'); return; }
    restoreShare(shared);
    location.reload();
  }, {yes: '백업 후 복원', no: '취소'});
};
// Earlier editions' records in this browser, each with its preserved edition.
function showLegacy(extra) {
  let found = [];
  try { found = legacyFound(localStorage); } catch { /* storage blocked */ }
  if (extra && !found.some(f => f.url === extra.url)) found = [...found, extra];
  el('legacy').hidden = !found.length;
  el('legacy-list').replaceChildren(...found.map(f => {
    const li = document.createElement('li');
    li.append(Object.assign(document.createElement('a'), {href: editionHref(f.url, location.pathname), textContent: f.label + ' · 보존판 열기'}));
    return li;
  }));
}
showLegacy();
el('reset').onclick = () => {
  el('reset').hidden = true;
  el('reset-prompt').hidden = false;
};
el('confirm-reset').onclick = () => {
  write('reset', () => {
    story.reset();
    loadWorld();
    releaseLook();
    closeMenu({render: false});
    age = 0;
    message('');
  });
};
const touches = new Map();
let pinch = 0;
// A double click or double tap brings the camera back to the default view.
function defaultView() {
  keepLens({zoom: 1, monitors: false, push: 1});
  [yaw, pitch] = upright(yaw, pitch);
  message('기본 시야');
}
canvas.addEventListener('dblclick', defaultView);
let lastTap = null;
canvas.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch' || touches.size > 1) return;
  const now = performance.now();
  if (lastTap && now - lastTap.at < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
    lastTap = null;
    defaultView();
  } else lastTap = {at: now, x: e.clientX, y: e.clientY};
});
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  setZoom(lens.zoom * Math.exp(e.deltaY * 0.0015));
}, {passive: false});
canvas.onpointerdown = (e) => {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  if (touches.size === 2) {
    pointer = null;
    pinch = Math.hypot(...[...touches.values()].reduce((a, b) => [a[0] - b[0], a[1] - b[1]]));
    return;
  }
  if (touches.size === 1) pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, travel: 0 };
};
canvas.onpointermove = (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && pinch) {
    const spread = Math.hypot(...[...touches.values()].reduce((a, b) => [a[0] - b[0], a[1] - b[1]]));
    if (spread > 0) setZoom(lens.zoom * pinch / spread);
    pinch = spread;
    return;
  }
  if (!pointer || pointer.id !== e.pointerId) return;
  // Sideways drags turn the view the other way (reversed, 2026-11-29).
  const k = 0.008 * (save?.front ? turnBoost(save) : 1);
  [yaw, pitch] = steer(yaw, pitch, -(e.clientX - pointer.x) * k, -(e.clientY - pointer.y) * k, 'drag');
  pointer.travel += Math.abs(e.clientX - pointer.x) + Math.abs(e.clientY - pointer.y);
  pointer.x = e.clientX;
  pointer.y = e.clientY;
};
// Continuous turning: a drag held in the screen's edge band, or arrow keys.
const heldKeys = new Set();
window.addEventListener('keydown', e => {
  if (!turnKeys[e.key] || e.target.closest?.('input, select, textarea, #panel')) return;
  heldKeys.add(e.key);
  e.preventDefault();
});
window.addEventListener('keyup', e => heldKeys.delete(e.key));
window.addEventListener('blur', () => heldKeys.clear());
// Turning goes through the renderer when it has its own rule (2d/view2d.js).
// `source` tells a drag (and a drag held at the edge) from the arrow keys.
const steer = (y, p, dx, dy, source) => (render.steer ? render.steer(y, p, dx, dy, source) : turn(y, p, dx, dy));
function keepTurning(dt) {
  let rx = 0, ry = 0, kx = 0, ky = 0;
  // Only a real drag turns at the edge, so a tap near the edge never spins the view.
  if (pointer && pointer.travel > 12) {
    const box = canvas.getBoundingClientRect();
    [rx, ry] = edgeRate(pointer.x - box.left, pointer.y - box.top, box.width, box.height);
    // Held at an edge, it keeps turning the way a drag toward that edge does.
    rx = -rx;
    ry = -ry;
  }
  for (const k of heldKeys) { kx += turnKeys[k][0]; ky += turnKeys[k][1]; }
  const boost = save?.front ? turnBoost(save) : 1, k = edge.speed * boost * dt;
  if (!render.steer) {
    if (rx + kx || ry + ky) [yaw, pitch] = turn(yaw, pitch, (rx + kx) * k, (ry + ky) * k);
    return;
  }
  // A renderer that steers by itself (2D) also keeps the heading in its
  // plane when nothing is held.
  if (rx || ry) [yaw, pitch] = steer(yaw, pitch, rx * k, ry * k, 'drag');
  [yaw, pitch] = steer(yaw, pitch, kx * k, ky * k, 'keys');
}
function releaseLook() {
  pointer = null;
}
canvas.onpointerup = canvas.onpointercancel = (e) => {
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch = 0;
  releaseLook();
};
window.addEventListener('orientationchange', releaseLook);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    noteSeen();
    releaseLook();
    previous = 0;
    if (audio) audio.suspend().catch(() => {});
  } else {
    welcomeBack();
    if (audio) audio.resume().catch(() => {});
  }
});
// Time away (offline.js): when the page was last seen, and the banked
// fast-forward, both kept on this device.
const lastSeenKey = 'dig-last-seen', boostKey = 'dig-boost';
let boostLeft = 0;
try { boostLeft = bank(localStorage.getItem(boostKey), 0, longRestCap); } catch { /* storage may be blocked */ }
function noteSeen() {
  try { localStorage.setItem(lastSeenKey, String(Date.now())); localStorage.setItem(boostKey, String(Math.round(boostLeft))); } catch { /* storage may be blocked */ }
}
function welcomeBack() {
  let last = 0;
  try { last = Number(localStorage.getItem(lastSeenKey)) || 0; } catch { /* storage may be blocked */ }
  noteSeen();
  if (!last || !save?.front) return;
  const away = (Date.now() - last) / 1000;
  // Running research moves on by the real time away.
  if (away >= 1 && (save.researchJob || save.automation.job || save.topics.job))
    write({type: 'time-away', seconds: Math.min(86400, away)}, () => hud(true));
  const before = boostLeft;
  boostLeft = bank(boostLeft, away, bankCapOf(save));
  if (boostLeft - before >= 1) {
    message('자리를 비운 동안 운행 시간 ' + clock(boostLeft - before) + ' 적립 · 2배속으로 진행합니다', {hold: true});
    showBoost();
  }
}
// The running challenge's name, small, under the top gauges (docs/dig-challenges.md §4).
function showChallenge() {
  const out = el('challenge-badge'), id = save?.challenge?.active;
  out.hidden = !id;
  const text = id ? '도전 중 · ' + challenges[id].label : '';
  if (out.textContent !== text) out.textContent = text;
}
function showBoost() {
  const out = el('boost');
  out.hidden = !(boostLeft > 0);
  const text = '2배속 · 남은 ' + clock(boostLeft);
  if (out.textContent !== text) out.textContent = text;
}
setInterval(() => { if (!document.hidden) noteSeen(); }, 5000);
window.addEventListener('pagehide', noteSeen);
// Reopening the page counts the time it was closed.
welcomeBack();
// Chains shoot from the hull to where they strike solid rock; the anchor holds
// at once, and the drawn chain flies out over a quarter second. Released
// chains reel back in. Only the drawing is animated; the hold is not delayed.
const chainOut = 0.25, chainIn = 0.2;
function holdChains() {
  if (anchors.length || !save?.front) return;
  // Each fitted chain shoots along its own mount, fixed to the machine's
  // heading (docs/dig-sphere-mounts.md §3): chains do not orbit.
  const f = forward(yaw, pitch), right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const dirs = mountDirections(save.mounts.length);
  for (const {at} of fitted(save).filter(({at, piece}) => piece.kind === 'anchor_chain' && fittedAndWorking(save, at))) {
    const dir = toWorld(dirs[at], right, up, f);
    const hit = world.trace(pos, ...dir, 6);
    if (!hit) continue;
    const to = offset(pos, dir, hit.t);
    anchors.push(to);
    chainShots.push({from: offset(pos, dir, Math.min(hit.t, bodyRadius(save) * 0.9)), to, side: dirs[at][0] < 0 ? -1 : 1, at: age});
  }
}
function releaseChains() {
  anchors = [];
  for (const c of chainShots) c.off ??= age;
}
// How far each chain reaches now, from 0 at the hull to 1 at the rock.
function chainReach() {
  chainShots = chainShots.filter(c => c.off === undefined || age - c.off < chainIn);
  return chainShots.map(c => ({from: c.from, to: c.to, side: c.side,
    reach: Math.min(1, (age - c.at) / chainOut) * (c.off === undefined ? 1 : Math.max(0, 1 - (age - c.off) / chainIn))}));
}
const blocking = blockingCells;
// Metres within which a block counts as touching the hull.
const hullContact = 0.05;
function move(dt, speed = velocity) {
  const next = offset(pos, speed, dt);
  if (blocking(world.blockers(next), pos, speed).length) {
    velocity = [0, 0, 0];
    return false;
  }
  for (const portal of world.portals()) {
    // Past the event horizon no portal lets the machine through (docs/dig-black-hole.md §4).
    if (portal.exit || world.sealed) continue;
    // The portal's working radius grows with the machine; it may face any way.
    if (crossesOpening(portal, pos, next, bodyRadius(save), world.portalRadius(portal))) {
      if (entered !== portal) fx.add('portalIn', age, {seed: Math.floor(age * 10)});
      entered = portal;
    }
  }
  pos = next;
  // Crossing into another chunk resets the far ones; only the wagons that
  // sit in a reset chunk are lost with it, wherever they are in the train.
  const reset = world.stream(pos);
  if (reset.length && save?.front && save.wagons?.length) {
    const spots = wagonSpots(), lost = wagonsInReset(save, spots, reset, world.chunkKey);
    if (lost.length) {
      // The cargo flies out where the path leaves the kept chunks: the dug
      // tunnel point nearest the first lost wagon that is still loaded.
      const gone = new Set(reset), first = spots[save.wagons.indexOf(lost[0])];
      const away = p => Math.hypot(...p.map((v, i) => v - first[i]));
      if (!crossAt || gone.has(world.chunkKey(crossAt)))
        crossAt = [pos, ...trail].filter(p => !gone.has(world.chunkKey(p))).reduce((best, p) => away(p) < away(best) ? p : best, pos);
      crossLost = [...new Set([...crossLost, ...lost])];
    }
  }
  if (entered && portalSide(entered, pos) < 0) entered = false;
  if (entered && portalSide(entered, pos) >= bodyRadius(save) && !busy) {
    velocity = [0, 0, 0];
    // The view dims as the machine goes through and comes back on arrival.
    if (!reducedMotion) {
      el('transit-fade').classList.add('on');
      // Never left dark if the save fails.
      setTimeout(() => el('transit-fade').classList.remove('on'), 3000);
    }
    // The arrival keeps the portal's own radius; wagons pass by its working (grown) opening.
    write({type: 'transit', radius: entered.radius, opening: world.portalRadius(entered), strength: entered.strength, beyond: entered.beyond ?? inferBeyond(entered.strength)}, () => {
      loadWorld();
      fx.add('portalOut', age);
      setTimeout(() => el('transit-fade').classList.remove('on'), reducedMotion ? 0 : 200);
      const depth = layerDepth(save.layer, world.seed);
      message('포탈 통과 완료' + (save.era !== 'now' ? ' · ' + eras[save.era].label : '') + (depth ? ' · ' + layers[save.layer].label + ' · 깊이 ' + num(depth) + ' km' : timeless(save.layer) ? ' · ' + layers[save.layer].label : '') + ' · ' + beyondNames[save.arrivalBeyond ?? 'rock']);
      // The clock cannot tell whether this is the past or the future.
      el('memory-line').textContent = arrivalReading(save.marketSeed, save.trips, save.era).line;
      memoryUntil = age + 8;
    });
  }
  return true;
}
// Stone and minerals as effect colours (0-255).
const stoneColor = [150, 132, 108];
const tintOf = mineral => mineralTint(mineral).map((v, i) => stoneColor[i] * v);
// Cuts like world.cut and throws chips from the first few blocks taken,
// in the colour of their mineral once a drill shows minerals.
function mineCut(cells) {
  const shown = 6, tints = new Map();
  for (const c of cells.slice(0, shown * 2)) {
    const found = save?.front ? world.mineralAt(...c) : null;
    tints.set(c.join(), found ? tintOf(found.base) : stoneColor);
  }
  const cut = world.cut(cells);
  for (const c of cut.slice(0, shown))
    fx.add('mine', age, {point: c.map(v => v + 0.5), tint: tints.get(c.join()) ?? stoneColor, seed: c[0] * 73 + c[1] * 151 + c[2] * 283});
  return cut;
}
const pieceTint = item => item.mineral ? tintOf(item.mineral) : [180, 165, 210];
// A piece new among the flung ones pops in; a fresh world counts as seen.
function noticeDrops() {
  const fresh = dropWorld === world, seen = new Set();
  for (const {item} of world.ejected()) {
    const id = item.id ?? item;
    seen.add(id);
    if (fresh && !dropSeen.has(id)) fx.add('drop', age, {point: item.point.slice(), item, tint: pieceTint(item)});
  }
  dropSeen = seen;
  dropWorld = world;
}
function laserHit(direction = forward(yaw, pitch)) {
  const hit = world.trace(pos, ...direction, 32, intersectStone);
  if (hit && world.portals().some(portal => Number.isFinite(portalRayDistance(portal, pos, direction, hit.t)))) return null;
  return hit;
}
function heatStone(hit, direction, elapsed, operation) {
  const point = offset(pos, direction, hit.t);
  contact = {point, x:hit.x, y:hit.y, z:hit.z, heat:Math.min(1, elapsed / 1.35)};
  if (elapsed < 1.35) return false;
  const [cell] = mineCut([[hit.x, hit.y, hit.z]]);
  if (!cell) return false;
  contact = null;
  write({type: operation, cell}, () => {
    fracture = {point, at:age};
    if (operation === 'laser' && lastRockGain === age) message('긴급 채굴 완료 · 일반 암석 1개');
  });
  return true;
}
// Remote devices fire on their own (docs/dig-survivor-loop.md §2): a weapon
// at the best block in range every period, a bomb dropped behind that goes
// off after its fuse. Shots are drawn for a moment; blasts shake the view.
// Per mount number: each fitted device keeps its own period.
const deviceClock = {};
// Weapons outline their target for a moment before they fire.
const aimSeconds = 0.5;
const aims = [];
let reachTimer = 0, reachScanAge = -1, reachCells = [], reachScanAt = [0, 0, 0];
const bombs = [];
let strikes = [];
// Missiles in flight hit when they arrive; the last shot of each slot drives
// the turret's recoil and flash (next/turret.js).
const flights = [];
let flightCount = 0;
const lastShot = {};
// Flares hanging in the air: where they were shot from, where they stop, when.
let flares = [];
// The blocks a cut will take, one entry per block (a large block once):
// its lowest corner and size, for outlining. At most 24.
// Only blocks with an open face are drawn; a cell buried behind others would
// show its outline over the rock in front with no block of its own.
const exposed = cell => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  .some(([a, b, c]) => !world.solid(cell[0] + a, cell[1] + b, cell[2] + c));
function strokeTargets(cells) {
  const seen = new Set(), out = [];
  for (const cell of cells) {
    const whole = bigBlock(world.solid, world.seed, cell, blockOptions());
    const corner = whole ? whole.anchor : cell, key = corner.join() + ':' + (whole?.k ?? 1);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!(whole ? whole.cells : [cell]).some(exposed)) continue;
    out.push({corner, size: whole?.k ?? 1});
    if (out.length >= 24) break;
  }
  return out;
}
function fireDevices(dt) {
  let waiting = false;
  strikes = strikes.filter(s => s.until > age);
  for (const b of bombs.filter(b => age >= b.at)) {
    bombs.splice(bombs.indexOf(b), 1);
    const piece = fittedAndWorking(save, b.mount);
    if (piece?.kind === 'time_bomb' && !busy && save.energy >= devices.time_bomb.energy)
      strike('time_bomb', blastCells(world.solid, b.point, devices.time_bomb.radius), b.point, b.point, b.mount);
  }
  flares = flares.filter(f => age - f.start < devices.flare.flight + devices.flare.life);
  for (let slot = 0; slot < (save.mounts?.length ?? 0); slot++) {
    const piece = fittedAndWorking(save, slot), spec = piece && devices[piece.kind];
    if (!spec) { delete deviceClock[slot]; continue; }
    // Staggered start: two devices never fire in the same frame, where the
    // second shot's save would be dropped while the first one writes.
    deviceClock[slot] ??= -0.35 * (slot % 5);
    deviceClock[slot] += dt;
    if (deviceClock[slot] < spec.period) continue;
    // A device waits while the buffer is at the reserve; it fires again once it recovers.
    if (!spare(save.energy, spec.energy, energyReserve)) { waiting = true; continue; }
    if (busy) continue;
    deviceClock[slot] = 0;
    if (piece.kind === 'flare') {
      // Shot ahead and a little up; it stops short of the first rock in its way.
      const f = forward(yaw, pitch), up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
      const dir = f.map((v, i) => v + up[i] * 0.35), n = Math.hypot(...dir), unit = dir.map(v => v / n);
      const hit = world.trace(pos, ...unit, spec.range);
      const reach = Math.max(1.5, (hit ? hit.t : spec.range) - 0.6);
      const to = pos.map((v, i) => v + unit[i] * reach), from = pos.slice();
      lastShot[slot] = age;
      write({type: 'fire-device', device: 'flare', mount: slot}, () => flares.push({from, to, start: age}));
      continue;
    }
    if (piece.kind === 'time_bomb') {
      // Left behind the machine; it goes off after its fuse.
      const back = forward(yaw, pitch).map((v, i) => pos[i] - v * (bodyRadius(save) + 0.6));
      bombs.push({point: back, at: age + spec.fuse, placed: age, mount: slot});
      lastShot[slot] = age;
      continue;
    }
    const near = bodyRadius(save) + 1.2;
    const isMineral = (x, y, z) => { const m = world.mineralAt(x, y, z); return !!m && (m.base !== 'rock' || !!m.companion); };
    // Several weapons each take a block no other is already aiming at.
    const taken = new Set(aims.map(a => a.target.join()));
    const cells = exposedCells(world, pos, Math.ceil(spec.range)), open = [], listed = new Set(taken);
    // On a flat (2D) world every depth is the same map cell: each is taken
    // once, on the plane, so two weapons never aim at the one cell.
    for (let i = 0; i < cells.length; i += 3) {
      const c = world.plane([cells[i], cells[i + 1], cells[i + 2]]), key = c.join();
      if (!listed.has(key)) { listed.add(key); open.push(...c); }
    }
    // A ringing block in range is the first target (docs/dig-resonance.md).
    const ring = resonantNow(save) && save.resonance.cell, ringKey = ring && ring.join();
    const ringOk = ring && !taken.has(ringKey) && world.solid(...ring) &&
      Math.hypot(...ring.map((v, i) => v + 0.5 - pos[i])) <= spec.range;
    const target = ringOk ? ring.slice() : pickTarget(open, pos, spec.range, near, isMineral);
    if (!target) continue;
    // A weapon locks on first: the target is outlined for a moment, then hit.
    const whole = bigBlock(world.solid, world.seed, target, blockOptions());
    aims.push({kind: piece.kind, mount: slot, target, corner: whole ? whole.anchor : target, size: whole?.k ?? 1, start: age, at: age + aimSeconds});
  }
  for (const aim of aims.filter(a => age >= a.at && !busy)) {
    aims.splice(aims.indexOf(aim), 1);
    const piece = fittedAndWorking(save, aim.mount), spec = piece && devices[piece.kind];
    if (piece?.kind !== aim.kind || !world.solid(...aim.target) || save.energy < spec.energy) continue;
    lastShot[aim.mount] = age;
    if (aim.kind === 'mining_laser') {
      strike(aim.kind, laserCells(world.solid, pos, aim.target, spec.pierce, spec.range), pos.slice(), aim.target.map(v => v + 0.5), aim.mount);
      continue;
    }
    // A missile leaves the pod now and breaks the rock when it gets there.
    flights.push({id: ++flightCount, target: aim.target, from: pos.slice(), start: age, at: age + flightSeconds, mount: aim.mount});
  }
  for (const f of flights.filter(f => age >= f.at && !busy)) {
    flights.splice(flights.indexOf(f), 1);
    const spec = devices.micro_missile;
    if (save.energy < spec.energy) continue;
    strike('micro_missile', blastCells(world.solid, f.target.map(v => v + 0.5), spec.radius), f.from, f.target.map(v => v + 0.5), f.mount);
  }
  deviceWaiting = waiting;
}
// Resonant veins (docs/dig-resonance.md): when the save's time comes, a solid
// block 4-10 m out and 20-60° off the heading starts to ring for 13 s.
let resonanceTry = -Infinity, resonanceSeen = null;
function resonate() {
  const r = save.resonance;
  if (r && resonanceSeen !== null && r.caught > resonanceSeen) {
    discoveryNoticeUntil = age + 3;
    el('discovery-notice').textContent = '공명 광맥 포착 · 순물질 덩어리';
  }
  resonanceSeen = r?.caught ?? 0;
  if (!r || busy || resonantNow(save) || (save.marketTime ?? 0) < r.nextAt || age - resonanceTry < 5) return;
  resonanceTry = age;
  const f = forward(yaw, pitch);
  const u = Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const dot = u.reduce((n, v, i) => n + v * f[i], 0);
  const a = u.map((v, i) => v - dot * f[i]), an = Math.hypot(...a), ua = a.map(v => v / an);
  const ub = [f[1] * ua[2] - f[2] * ua[1], f[2] * ua[0] - f[0] * ua[2], f[0] * ua[1] - f[1] * ua[0]];
  const reach = Math.max(resonanceNear, bodyRadius(save) + 2);
  for (let i = 0; i < 12; i++) {
    const dir = offPath(f, ua, ub, Math.random(), Math.random());
    const d = reach + Math.random() * Math.max(0, resonanceFar - reach);
    const cell = pos.map((v, k) => Math.floor(v + dir[k] * d));
    // On a flat renderer's plane, so a 2D view can reach it.
    const plane = render.flat?.();
    if (plane) cell[plane.axis] = Math.floor(plane.at);
    if (!world.solid(...cell)) continue;
    write({type: 'resonate', cell}, () => {
      discoveryNoticeUntil = age + 3;
      el('discovery-notice').textContent = '공명 광맥 · ' + resonanceSecondsOf(save) + '초 안에 깨면 덩어리 ' + num(lumpSize(cellsPerStroke(save), save)) + '개';
    });
    return;
  }
}
// A point on a ring around the hull as seen on screen, at `angle` (screen
// radians, y down): just past the hull's projected rim when the camera is
// behind it, else on a fixed ring around the screen's centre.
function aroundHull(angle) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  let x = w / 2, y = h / 2, hull = 0;
  const r = save?.front ? bodyRadius(save) : 0.92;
  const eye = render.eye?.() ?? pos;
  const outside = Math.hypot(...eye.map((v, i) => v - pos[i])) > r;
  const [px, py, pz] = outside ? render.project(pos) : [0, 0, 2];
  if (pz <= 1 && Math.abs(px) <= 1 && Math.abs(py) <= 1) {
    x = (px + 1) / 2 * w; y = (1 - py) / 2 * h;
    const side = pos.map((v, i) => v + [Math.cos(yaw), 0, -Math.sin(yaw)][i] * r);
    const [sx, sy, sz] = render.project(side);
    if (sz <= 1 && Number.isFinite(sx + sy)) hull = Math.hypot((sx - px) / 2 * w, (sy - py) / 2 * h);
  }
  // From inside the hull (cockpit) it surrounds the view: a fixed ring.
  const ring = hull ? Math.max(56, Math.min(hull + 22, Math.min(w, h) / 2 - 24)) : Math.min(w, h) * 0.3;
  const m = 24;
  return {x: Math.min(w - m, Math.max(m, x + Math.cos(angle) * ring)), y: Math.min(h - m, Math.max(m, y + Math.sin(angle) * ring))};
}
// The open window: time left, and an arrow at the screen edge when the block is off screen.
const arrows = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
function showResonance() {
  const out = el('resonance'), on = !!save?.front && resonantNow(save);
  out.hidden = !on;
  if (!on) return;
  const left = Math.max(0, Math.ceil(save.resonance.until - save.marketTime));
  // The fallback 2D view (view.js) has no projection: no arrow there.
  const [x, y, z] = render.project?.(save.resonance.cell.map(v => v + 0.5)) ?? [0, 0, 0];
  const behind = z > 1, off = behind || Math.abs(x) > 0.85 || Math.abs(y) > 0.85;
  const angle = Math.atan2(behind ? -y : y, behind ? -x : x);
  const arrow = off ? ' ' + arrows[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8] : '';
  const text = '공명 광맥 · ' + left + '초' + arrow;
  if (out.textContent !== text) out.textContent = text;
}
// Snake: a nearly full hold adds a wagon by itself, at most one every three
// seconds, when the materials are there.
let lastGrowth = -Infinity;
function growTrain() {
  if (busy || age - lastGrowth < 3 || load(save) < capacity(save) * 0.9) return;
  if ((save.minerals.iron ?? 0) < wagonCost.iron || save.rocks < wagonCost.rock) return;
  lastGrowth = age;
  write({type: 'add-wagon', snake: true}, () => message('화물칸이 자라남 · ' + save.wagons.length + '량'));
}
// Territory: lumps a cut leaves loose break apart. They are found right
// after the cut and broken on the next free save, so that save pays them
// (a cell already open in the saved world would be paid nothing).
const crumbling = [];
function crumbleAround(cut) {
  const queued = new Set(crumbling.map(c => c.join()));
  crumbling.push(...looseLumps(world.solid, cut).filter(c => !queued.has(c.join())));
}
function flushCrumble() {
  if (!crumbling.length || busy) return;
  const cells = mineCut(crumbling.splice(0, 64));
  if (!cells.length) return;
  if (!reducedMotion) trauma = Math.min(1, trauma + 0.15);
  write({type: 'crumble', cells}, () => message('덩어리 붕괴 · ' + cells.length + '칸'));
}
// What the renderer needs of each fitted device: how far mounting has come
// (1 when ready, 0 when broken), the time since its last shot and, for a
// weapon, the point it is turning to.
function weaponPoses() {
  if (!save?.front) return [];
  return fitted(save).filter(({piece}) => devices[piece.kind]).map(({at: slot, piece: p}) => {
    const left = mounting(save, slot), whole = mountSeconds[p.kind] || 1;
    const aim = aims.find(a => a.mount === slot);
    return {slot, kind: p.kind, mount: p.durability > 0 ? 1 - Math.min(1, left / whole) : 0, broken: p.durability <= 0,
      since: age - (lastShot[slot] ?? -Infinity), target: aim ? aim.corner.map(v => v + aim.size / 2) : null,
      aim: aim ? Math.min(1, (age - aim.start) / aimSeconds) : 0};
  });
}
function strike(kind, cells, from, to, mount) {
  // One strike saves at most 64 cells; a larger block waits for the drills.
  const cut = mineCut(expandCut(world.solid, world.seed, cells, blockOptions(), 64));
  if (!cut.length) return;
  crumbleAround(cut);
  strikes.push({kind, from, to, start: age, until: age + (kind === 'mining_laser' ? 0.25 : 0.45)});
  if (kind !== 'mining_laser' && !reducedMotion) trauma = Math.min(1, trauma + 0.3);
  write({type: 'strike', device: kind, mount, cells: cut.slice(0, 64)});
}
// Entering a pure vein (docs/dig-pure-chunks.md §3): a notice once per chunk
// and a story clue; the dust takes its colour while inside.
let pureHere = null;
const pureNoticed = new Set();
// A store's one kind, as named in notices and the discovery book.
const storeName = store => store.type === 'capsules' ? '원소 캡슐 ' + store.element : findById(store.kind).name;
const pureName = key => key[0] === 'm' ? mineralName(key.slice(2)) : key[0] === 'c' ? '원소 캡슐 ' + key.slice(2) : findById(key.slice(2))?.name ?? key;
function notePure() {
  const vein = world.pureAt(pos), store = world.storeAt(pos), chunk = pos.map(v => Math.floor((Math.floor(v) + 15) / 32)).join();
  pureHere = vein?.mineral ?? null;
  if ((!vein && !store) || pureNoticed.has(chunk)) return;
  pureNoticed.add(chunk);
  discoveryNoticeUntil = age + 3;
  el('discovery-notice').textContent = '단일 물질 청크 · ' + (vein ? mineralName(vein.mineral) + '(' + variantName(vein.mineral, vein.variant) + ')'
    : storeName(store) + ' ' + store.count + '개');
  story.emit('pure_chunk', (save.marketSeed ?? 0) + ':' + chunk);
}
function tick(dt) {
  if (fatal || document.hidden) return;
  // Time stands still at the singularity until a choice is made (docs/dig-black-hole.md §5).
  if (!el('singularity').hidden) return;
  if (save?.front && !busy && (world.depth?.now ?? 0) >= singularity) {
    el('singularity').hidden = false;
    // Entering needs a grown life (docs/dig-creation.md §4-1).
    const ready = grownCount(save) >= 1;
    el('singularity-enter').disabled = !ready;
    setText(el('singularity-enter'), ready ? '들어간다 · 새 우주의 법칙을 고름' : '들어간다 · 다 자란 생명이 필요함');
    el('law-pick').hidden = true;
    el('singularity-leave').focus();
    return;
  }
  age += dt;
  world.advance(dt);
  world.setTrips(save?.trips ?? 0);
  world.setSwallow(swallowing(save));
  world.setLaws(save?.universe);
  if (save?.front) emitFluid();
  if (save?.front) notePure();
  if (save?.front) fireDevices(dt);
  if (save?.front) growTrain();
  if (save?.front) resonate();
  if (save?.front) flushCrumble();
  const d = forward(yaw, pitch);
  if (!save.front) {
    if (busy) return;
    if (save.rocks >= 3) {
      contact = null;
      if (!save.craftReadyAt) write('begin-craft');
      // The notice is noted before the save: a reload in between still shows it.
      else if (Date.now() >= save.craftReadyAt) { noteMounted(Date.now()); write('craft'); }
      return;
    }
    const hit = laserHit(d);
    if (!hit) { contact = null; timer = 0; return; }
    const tag = [hit.x,hit.y,hit.z].join(',');
    if (targetTag !== tag) { targetTag = tag; timer = 0; }
    timer += dt;
    if (heatStone(hit, d, timer, 'collect')) timer = 0;
    return;
  }
  if (busy) return;
  // Physics that produced a non-finite value returns to the last save and waits.
  if (![...pos, ...velocity, ...drift].every(Number.isFinite)) {
    loadWorld();
    safeStopUntil = age + 2;
    message('물리 값 오류 · 마지막 저장 위치로 돌아가 안전 정지');
    return;
  }
  // Safe stop: nothing drives or mines; only the retried save runs.
  if (age < safeStopUntil) return;
  if (saveFailures) {
    write('checkpoint');
    return;
  }
  // Wagons follow the machine's path; one left in molten rock for 3 s melts
  // with its cargo (docs/dig-portal-gravity-lava.md §4).
  if (save.front && save.wagons?.length) {
    if (!trail.length || Math.hypot(...pos.map((v, i) => v - trail[0][i])) >= 0.25) {
      trail.unshift([...pos]);
      // Train lengths are in metres; a cell is half a metre.
      trail.length = Math.min(trail.length, Math.ceil(trainLength(save) * cellsPerMetre * bodyScale(save) / 0.25) + 8);
    }
    const spots = pointsBack([pos, ...trail], wagonOffsets(save).map(d => d * cellsPerMetre * bodyScale(save)));
    const heat = save.wagons.map((_, i) => spots[i] && world.lavaTouch(spots[i], wagonRadius) ? (wagonHeat[i] ?? 0) + dt : 0);
    const started = heat.findIndex((h, i) => h > 0 && !(wagonHeat[i] > 0));
    if (started >= 0) message('화물칸 ' + (started + 1) + ' 용암 접촉 · ' + wagonMeltSeconds + '초 머물면 녹음');
    wagonHeat = heat;
    const melt = heat.findIndex(h => h >= wagonMeltSeconds);
    if (melt >= 0) {
      write({type: 'melt-wagon', wagon: save.wagons[melt]}, () => { wagonHeat = []; });
      return;
    }
  }
  const {push,damage,impactPoint,swallowed} = world.hullContacts(dt,pos,velocity.map((v,i) => v+drift[i]),anchors.length > 0 && anchorMass(save));
  if (swallowed.length) message('튕겨낸 조각 ' + swallowed.length + '개가 포탈로 빨려 들어갔습니다');
  const hazard = world.sense(pos,dt,damage > 0);
  hazardVisible = hazard.visible;
  // Studying portal emissions predicts debris paths and softens impacts.
  for (const [loss,cause,origin] of [[damage * impactShare(save),'impact',impactPoint],
    [hazard.damage,hazard.blast ? 'blast' : 'lava',world.hazard?.point],
    // A lava chunk's molten core burns the hull on contact (docs/dig-portal-gravity-lava.md §3).
    [save.front && world.lavaTouch(pos, bodyRadius(save) + 0.2) ? 42 * (studied(save, heatShield) ? 0.5 : 1) * dt : 0, 'lava', pos],
    // The inner core presses on a body grown past its limit (docs/dig-world-expansion.md §3-2).
    [save.front ? pressureDamage(save.layer, sizeScale(save)) * dt : 0, 'pressure', pos],
    // Tidal stretch in the black hole grows with the body and the depth (docs/dig-black-hole.md §4).
    [save.front && world.depth ? tide(sizeScale(save), world.depth.now) * dt : 0, 'tide', pos]]) {
    if (loss <= 0) continue;
    // A thud that grows with the hull lost; lava and pressure pulse while they last.
    cue('hit', loss / 15);
    hull = Math.max(0,hull-loss);
    // Collisions and blasts shake the camera in proportion to the damage; lava burns without a jolt.
    if (cause !== 'lava' && cause !== 'tide' && cause !== 'pressure') {
      trauma = Math.min(1, trauma + loss / 15);
      // Sparks where it hit and a red edge, at most four times a second.
      hitPending += loss;
      if (hitPending >= 0.5 && age - lastHitFx > 0.25) {
        fx.add('hit', age, {point: origin?.slice(), power: hitPending / 15, seed: Math.floor(age * 10)});
        hitPending = 0;
        lastHitFx = age;
      }
    }
    if (!hull) {
      const eternal = save.endingsSeen.includes('eternal');
      write({type:'reboot',loss:cargoLoss(cause,origin,pos,yaw,pitch)}, () => {
        age = 0;
        loadWorld();
        message('기체 파손 · 재기동' + (studied(save, 'continuous_mind') ? ' · 연속 의식: 손실 없음' : ''));
        // The death ending, told in text only; play goes on after it.
        el('memory-line').textContent = deathEnding(cause);
        memoryUntil = age + 12;
        // The tenth death after continuous mind is eternal life (docs/dig-creation.md §2).
        if (!eternal && save.endingsSeen.includes('eternal')) setTimeout(() => playEnding('eternal'), 1500);
      });
      return;
    }
    const label = {impact:'충격·압착',blast:'광물 폭발',lava:'용암 접촉',tide:'조석 손상',pressure:'압력 손상'}[cause];
    message(label + ' · 기체 ' + Math.ceil(hull) + '%');
  }
  if (hazard.blast) {
    if (world.hazard?.point) fx.add('blast', age, {point: world.hazard.point.slice(), seed: Math.floor(age * 10)});
    write({type:'blast', wear:Math.ceil(hazard.damage/8)});
    return;
  }
  drift = drift.map((v,i) => (v+push[i])*Math.exp(-1.2*dt));
  if (Math.hypot(...drift) > 0.001) {
    if (!move(dt,drift)) drift = [0,0,0];
    if (busy) return;
  }
  if (crossLost.length && !busy) {
    const wagons = crossLost, at = crossAt && [...crossAt];
    crossLost = [];
    crossAt = null;
    // On the 2D map the cargo spreads over the map's own plane.
    const plane = render.flat?.()?.axis;
    write({type: 'cross-chunk', wagons, ...(at ? {at} : {}), ...([0, 1, 2].includes(plane) ? {plane} : {})});
    return;
  }
  // Researched automations press their buttons, twice a second.
  if (age >= nextAutomation) {
    nextAutomation = age + 0.5;
    if (automate()) return;
  }
  // The hull mends itself from collected minerals, about once a second.
  const repair = hull > 0 && hull < hullRepairBelow && age >= nextHullRepair && hullRepairFor(save);
  if (repair) {
    nextHullRepair = age + 1;
    write({type: 'repair-hull'}, () => {
      hull = Math.min(100, hull + repair.gain);
      message('기체 자동 수리 · ' + Object.entries(repair.cost).map(([id, n]) => mineralName(id) + ' ' + n).join(' · ') +
        ' → 기체 ' + Math.ceil(hull) + '%');
    });
    return;
  }
  checkpointAge += dt;
  // Save as soon as a capture deadline passes so the loss is settled once.
  if (checkpointAge >= 1 || world.elapsed >= (save.captures?.[0]?.expiresAt ?? Infinity)) {
    write('checkpoint');
    return;
  }
  if (laserJob) {
    const hit = laserHit(d);
    if (!hit || ![hit.x,hit.y,hit.z].every((v,i) => v === laserJob.cell[i])) {
      laserJob = null;
      contact = null;
      message('조준이 변경되었습니다.');
    } else {
      laserJob.elapsed += dt;
      if (heatStone(hit, d, laserJob.elapsed, 'laser')) laserJob = null;
      return;
    }
  }
  const pull = entered ? [0, 0, 0] : world.gravity(pos);
  // The drive holds half of a planet's weight (docs/dig-exoplanets.md §4).
  if (!entered) pull[1] += world.planetPull / 2;
  // The probe extends beyond one integration step so the entire body fits.
  if (rescaleWorld()) return;
  world.setBody(bodyRadius(save));
  const probe = offset(pos, d, 0.7 * bodyRadius(save) / baseRadius);
  // A body snagged on a side wall (pulled sideways by portal or micro gravity)
  // has nothing in the forward probe; then the drills cut what holds the body.
  const ahead = world.blockers(probe);
  // With reach upgrades the drills also touch blocks further ahead.
  const extra = drillReach(save);
  // The drills reach as far to the sides as ahead, so blocks beside the hull
  // are cut while moving instead of snagging it (the scan is refreshed ten
  // times a second; cut cells drop out at once).
  if (extra && (!(age >= reachScanAge && age < reachScanAge + 0.1) || Math.hypot(...pos.map((v, i) => v - reachScanAt[i])) > 0.5)) {
    reachScanAge = age;
    reachScanAt = pos.slice();
    // Only the nearest few strokes' worth are kept: a high reach level holds
    // thousands of cells, and every tick filters, sorts and merges the list
    // (2026-12-17: the page froze black on load with reach 20).
    reachCells = nearestCells(notBehind(world.blockers(pos, reachDistance(bodyRadius(save), 0.7 * bodyRadius(save) / baseRadius, extra)), pos, d, bodyRadius(save)),
      probe, reachKeep(cellsPerStroke(save)));
  }
  const farther = extra ? reachCells.filter(c => world.solid(...c)) : [];
  const byProbe = (a, b) => Math.hypot(...a.map((v, i) => v + 0.5 - probe[i])) - Math.hypot(...b.map((v, i) => v + 0.5 - probe[i]));
  // The machine stops to drill only for a block its hull touches: one a short
  // step ahead would run into, or the wall a sideways pull pressed it against.
  // Blocks the forward probe sees further off are driven up to.
  const front = blocking(world.blockers(offset(pos, d, hullContact)), pos, d);
  const near = front.length ? front : snagged ? blocking(world.blockers(snagged), pos, snagged.map((v, i) => v - pos[i])) : [];
  // The drill layout adds side or rear blocks and sets the cut order; the
  // block that stops the machine always goes first.
  const layout = save.drillLayout ?? {dir: 'front', shape: 'line'};
  const rightAxis = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const upAxis = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const beside = near.length ? layoutProbes(pos, d, rightAxis, bodyRadius(save), layout.dir).flatMap(p => world.blockers(p, bodyRadius(save) * 0.7)) : [];
  const pool = near.length ? uniqueCells([...near, ...ahead, ...farther, ...beside]) : [];
  const blocks = pool.length ? orderCells(pool, near.slice().sort(byProbe)[0], pos, d, rightAxis, upAxis, layout.shape) : [];
  // The block already being cut stays first while it is still in the pool: a
  // debris knock shifts the hull a little and reorders the nearest blocks,
  // which used to restart the cut on another block every few frames.
  const held = targetTag ? blocks.findIndex(c => c.join(',') === targetTag) : -1;
  if (held > 0) blocks.unshift(...blocks.splice(held, 1));
  if (blocks.length) {
    velocity = [0, 0, 0];
    touchedAt = age;
    if (save.drillCondition === 0) { releaseChains(); return; }
    holdChains();
    const target = blocks[0],
      tag = target.join(',');
    if (targetTag !== tag) {
      timer = 0;
      targetTag = tag;
    }
    timer += dt;
    // A large block takes as many times longer as it is cells across.
    const whole = bigBlock(world.solid, world.seed, target, blockOptions());
    const size = whole?.k ?? 1;
    // Every block this stroke will take is outlined, not only the first.
    mining = {targets: strokeTargets(blocks.slice(0, cellsPerStroke(save))), progress: Math.min(1, timer / (drillInterval(save) * size))};
    if (timer >= drillInterval(save) * size) {
      timer = 0;
      // Every drill, and every bore level, cuts one more of the nearest blocks;
      // a cell of a large block takes the whole block.
      const cut = mineCut(expandCut(world.solid, world.seed, blocks.slice(0, cellsPerStroke(save)), blockOptions()));
      if (!cut.length) return;
      crumbleAround(cut);
      lastCut = age;
      write({type: 'drill', cell: cut[0], cells: cut}, () => {
        releaseChains();
        if (save.drillCondition === 0) message('드릴 파손 · 긴급 레이저 또는 메뉴에서 수리');
      });
    }
    return;
  }
  // Knocked off the face by debris (or pushed back by a hit): the target and
  // its progress wait while the drive brings the hull back, instead of
  // blinking out and starting over (2026-12-20: after the first portal the
  // exit's debris kept the ore from ever being cut).
  const knocked = targetTag && age - touchedAt < contactGrace && world.solid(...targetTag.split(',').map(Number));
  if (!knocked) {
    releaseChains();
    timer = 0;
    targetTag = '';
    mining = null;
  }
  // Nothing in the way, but blocks within reach ahead: the drills cut them
  // while the machine keeps moving.
  reachTimer += dt;
  // The next block within reach is outlined while the moving cut builds up.
  if (!knocked && farther.length && save.drillCondition !== 0) {
    mining = {targets: strokeTargets(farther.slice().sort(byProbe).slice(0, cellsPerStroke(save))), progress: Math.min(1, reachTimer / drillInterval(save))};
  }
  if (farther.length && save.drillCondition !== 0 && !busy && reachTimer >= drillInterval(save)) {
    reachTimer = 0;
    const cut = mineCut(expandCut(world.solid, world.seed, farther.sort(byProbe).slice(0, cellsPerStroke(save)), blockOptions()));
    if (cut.length) {
      crumbleAround(cut);
      lastCut = age;
      write({type: 'drill', cell: cut[0], cells: cut});
    }
  }
  // A planet may weigh the drive down or make the hull slide (docs/dig-exoplanets.md §4).
  const env = layerEnv(save?.layer);
  velocity = velocity.map(
    (n, i) => n + ((d[i] * 1.9 * speedFactor(save) * (save?.front ? thrust(save) : 1) * env.thrust - n) * env.grip + pull[i]) * dt,
  );
  // Turning redirects propulsion. Inertia and portal pull may deflect the hull
  // sideways, but never translate it behind its current heading.
  const along = velocity.reduce((sum, v, i) => sum + v * d[i], 0);
  if (along < 0) velocity = velocity.map((v, i) => v - along * d[i]);
  // The 2D side view keeps the hull in its plane (2d/view2d.js constrain).
  if (render.constrain) velocity = render.constrain(pos, velocity);
  const tried = offset(pos, velocity, dt);
  const moved = move(dt);
  // Where the body tried to go when a wall stopped it.
  snagged = moved ? null : tried;
  if (moved && !busy) {
    // Goods are drawn in from the collector's range, never less than just outside the hull.
    let takenAt = null;
    const type = world.takeNearby(pos, velocity.map((v,i) => v+drift[i]), Math.max(bodyRadius(save) + 0.6, collectorRange(save)), p => { takenAt = p; });
    if (type !== null && takenAt) fx.add('pickup', age, {point: takenAt, tint: type?.stored ? [216, 210, 196] : [170, 190, 205]});
    if (type?.stored) {
      const store = world.storeAt(pos);
      write({type: 'take-stored', chunk: type.chunk, id: type.id}, () => message('회수 · ' + (store ? storeName(store) : '보관 물품')));
    }
    else if (type !== null) recoverCargo(type, cargoNames[type] + ' 회수');
    // With room again, flung pieces are gathered back on passing close by.
    else if (save.front && load(save) < capacity(save)) {
      // The collector draws in any drop within its range.
      const piece = world.takeEjected(pos, velocity.map((v,i) => v+drift[i]), collectorRange(save));
      if (piece) fx.add('pickup', age, {point: piece.point.slice(), tint: pieceTint(piece)});
      if (piece) write({type: 'collect-ejected', id: piece.id}, () =>
        message('흡입 · ' + (piece.piece ? pieceName(piece.piece) : variantName(piece.mineral, piece.variant))));
    }
  }
  if (moved && !sensor) {
    sensor = true;
    hud();
  }
}
function frame(time) {
  const dt = previous ? Math.min(0.075, (time - previous) / 1000) : 0;
  previous = time;
  tick(dt * (panel ? paces[pace].rate : 1));
  // Banked time runs the game at double speed until it is spent.
  if (boostLeft > 0 && save?.front && !fatal && !document.hidden && dt > 0) {
    tick(dt * (panel ? paces[pace].rate : 1));
    boostLeft = Math.max(0, boostLeft - dt);
    showBoost();
  }
  // Draw every frame the browser offers; a fixed 33 ms gate skipped to every
  // third frame at 60 Hz and flickered between 30 and 20 fps.
  {
    const drawDt = Math.min(0.1, (time - lastDraw) / 1000);
    // A flat renderer (2D) puts portals and loose items on its plane.
    if (render.flat) { const f = render.flat(); world.setFlat(f ? f.axis : null, f?.at); }
    if (save?.front) keepTurning(drawDt);
    trauma = Math.max(0, trauma - drawDt * 1.2);
    if (save?.front) noticeDrops();
    lastDraw = time;
    showMicro();
    showMounting();
    showStory(drawDt);
    if (save?.front && valueCollapse(save) >= 2) { showTopCredits(); if (panel) showCredits(); }
    // At most two notices at once: the story line steps back while a
    // discovery and a work message are both up.
    const discoveryShown = age < discoveryNoticeUntil, messageShown = age < messageUntil && !!el('message').textContent;
    fade(el('discovery-notice'), discoveryShown);
    fade(el('memory-line'), age < memoryUntil && !(discoveryShown && messageShown));
    fade(el('message'), messageShown);
    // The intro opens in the dark and the lamps come on one by one
    // (docs/DIG_unified_design.md §2); later starts light up at once.
    const intro = !save?.front;
    const light = (intro ? [1.2, 2.1, 3] : [0, 0.5, 1]).map((delay) =>
      Math.max(0, Math.min(1, (age - delay) * (intro ? 1.4 : 1.7))),
    );
    el('rocks-top').classList.toggle('gained', age - lastRockGain < 1.2);
    const working = !fatal && (!!contact || !!laserJob || anchors.length > 0);
    render(
      {
        world,
        pos,
        yaw,
        pitch,
        light,
        anchors,
        chains: chainReach(),
        drones: dronePoints(),
        wagons: wagonPoses(),
        contact, fracture, age, fx: fx.live(age),
        trauma, sinceCut: age - lastCut, reduced: reducedMotion, dust: showDust,
        mounted: !!save?.front && save.drillCondition !== 0,
        minerals: !!save?.front,
        working,
        // Forward speed as a share of full thrust, for the exhaust.
        speed: Math.max(0, velocity.reduce((n, v, i) => n + v * forward(yaw, pitch)[i], 0)) / 1.9,
        dt: drawDt,
        blockOptions: save?.front ? blockOptions() : [1],
        mining: save?.front && save.drillCondition !== 0 ? mining : null,
        aims: aims.map(a => ({corner: a.corner, size: a.size, progress: Math.min(1, (age - a.start) / aimSeconds)})),
        resonance: save?.front && resonantNow(save) ? save.resonance.cell : null,
        lives: save?.front ? livesHere(save.seeds, world.seed, save.layer).map(p => ({id: p.id, pos: p.at.pos, growth: seedGrowth(p, save.marketTime ?? 0), harvested: p.harvested})) : [],
        // The lamps reach as far as the body is large, so halving the world at a
        // new stage (rescaleWorld) leaves the view as it was.
        viewReach: save?.front ? viewReach(save) * bodyScale(save) : 15,
        sideLamps: save?.front ? lampCount(save) : 0,
        glow: save?.front ? level(save, 'glow') : 0,
        pure: pureHere,
        // A planet's sky shows from the surface (docs/dig-exoplanets.md §5).
        sky: isPlanet(save?.layer) && save?.transited ? save.layer : null,
        // The black hole hangs inward, nearer with depth (docs/dig-black-hole.md §8).
        hole: isVoid(save?.layer) && save?.transited && world.depth ? {...voidAxis(world.seed), depth: world.depth.now} : null,
        strikes, bombs: bombs.map(b => ({point: b.point, left: b.at - age, since: age - b.placed})),
        flares: flares.map(f => ({from: f.from, to: f.to, age: age - f.start})),
        flights: flights.map(f => ({id: f.id, to: f.target.map(v => v + 0.5), t: (age - f.start) / flightSeconds})),
        weapons: weaponPoses(),
        // The other fitted pieces (drills, lamps, thrusters, chains) by mount.
        pieces: save?.front ? fitted(save).filter(({piece}) => !devices[piece.kind]).map(({at, piece}) => ({slot: at, kind: piece.kind})) : [],
        micro: microField,
        portalPull: save?.front ? portalPull(pos, world.portals(), n => Math.floor((n + 15) / 32), !!entered, bodyRadius(save) / baseRadius) : 0,
        // The camera stays at the hull's centre: no distance behind it.
        body: save?.front ? {radius: bodyRadius(save), scale: bodyScale(save), mounts: mountCount(sizeScale(save), mountBonus(save)), drills: drillCount(save), size: drillSize(save),
          distance: 0} : null,
        // The lens: half the angle the short side spans, or the nine monitors.
        lens: {alpha: viewAngle(lens.zoom), monitors: lens.monitors && !!save?.front},
      },
      time / 1000,
    );
    showResonance();
    showChallenge();
    const now = Date.now();
    const notice = save?.craftReadyAt ? (now < save.craftReadyAt-fabricationMs+950 ?
      '기본 드릴 제작 시작' : '기본 드릴 제작중') : installedPending || now < installedUntil ? '기본 드릴 장착함' : '';
    const toast = el('fabrication');
    if (toast.textContent !== notice) {
      // The mounted notice stays 3 s from when it is first drawn: on a slow
      // device the first frames after a reload can outlast the whole window.
      if (notice === '기본 드릴 장착함') installedUntil = Math.max(installedUntil, now + 3000);
      toast.textContent = notice;
      toast.hidden = !notice;
      if (notice) toast.animate([{opacity:0},{opacity:1}],{duration:160});
    }
    // Once on screen the pending notice runs on its 3 s from then.
    if (installedPending && toast.textContent === '기본 드릴 장착함') {
      installedPending = false;
      installedUntil = Math.max(installedUntil, now + 3000);
      try { sessionStorage.setItem(mountedKey + '-shown', String(now)); } catch { /* shown here anyway */ }
    }
    // A warning that needs an answer in seconds beeps for as long as it shows.
    if (urgentAlert || !el('capture-alert').hidden) cue('warn');
    if (osc && audio) osc.frequency.setTargetAtTime(contact ? 110+contact.heat*145 : 99,audio.currentTime,0.07);
    if (gain)
      gain.gain.setTargetAtTime(
        working ? Math.min(0.045, age * 0.012) : 0,
        audio.currentTime,
        0.14,
      );
    if (save?.drillCondition === 0 || sensor || hazardVisible || !el('hazard-alert').hidden || save?.captures?.length) hud();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

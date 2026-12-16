import { roll } from './roll.js';
import { specimenById, capsuleOnly } from './specimens.js';
import { findById } from './finds.js';
import { parts } from './parts.js';
import { baseOf, sizeFactor } from './tiers.js';
// Drone trade with mining machines of other times (docs/dig-4d-trade-implementation-detail-20261125.md).
// Every price, rate and duration here is a trial value.
export const currency = '크레딧';
export const cycleSeconds = 300;        // market cycle in game seconds
export const auctionSeconds = 120;      // auction length in game seconds
export const auctionFee = 0.1;          // taken from a winning sale only
export const unsoldChance = 0.3;
export const maxMultiple = 10;
const mineralValue = {rock: 2, coal: 4, iron: 6, gold: 40, quartz: 5, kaolinite: 4, copper_ore: 10, graphite: 8,
  pyrite: 6, nickel_ore: 14, chromite: 16, silver_ore: 25, ilmenite: 30, wolframite: 45, platinum: 120, diamond: 200,
  moissanite: 100, water_ice: 4, methane_ice: 10, molten_lump: 18};
const tierValue = {common: 15, uncommon: 30, rare: 70, scarce: 150};
const equipmentValue = {mining_laser: 140, micro_missile: 160, time_bomb: 90, flare: 70, mount_drill: 120, mount_lamp: 60, thruster: 80, anchor_chain: 40};
const householdValue = {desk_fan: 18, spoon: 6, lunch_box: 8, teacup: 5, brown_bottle: 4, desk_clock: 25,
  handkerchief: 3, earphones: 9};
const alienValue = {alien_limb: 60, alien_eye: 45, alien_nerve: 50, alien_shell: 55, alien_heart: 80, alien_bone: 40};
const settingValue = {생활: 20, 공장: 40, 의료: 60, 연구: 120};
const unknownEstimate = {layered_foil: 90, afterglow_fiber: 110, sealing_ceramic: 120, echo_crystal: 100,
  tilt_glass: 150, pressure_capsule: 180, heat_crystal: 160, memory_film: 200};
// Other-time machines the drone can reach; one answers per market cycle.
export const traders = [
  {id: 'collector', name: '수집형 채굴기', likes: {specimen: 1.3, artifact: 1.2}},
  {id: 'smelter', name: '제련형 채굴기', likes: {mineral: 1.3}},
  {id: 'mechanic', name: '정비형 채굴기', likes: {equipment: 1.3, household: 1.15}},
];
export const marketCycle = time => Math.floor(time / cycleSeconds);
// What the counterpart sends each cycle, in its own manner, and a clue to
// the time it sends from (docs/dig-4d-trade-implementation-detail-20261125.md
// "아직 없는 것"). Text only: the machines speak in text since the neural link.
export const voices = {
  collector: ['표본 상태 양호하면 값 더 쳐줌.', '이번 묶음 출처 기록 있으면 첨부 바람.', '깨진 건 사양. 온전한 것만.', '같은 종류 또 있으면 다음 주기에도.'],
  smelter: ['광석. 무게. 순도. 그것만.', '녹이면 다 같다. 빨리 보내라.', '철 남으면 전부 받는다.', '불순물 많으면 깎는다.'],
  mechanic: ['부품 맞는지 먼저 볼게요. 규격이 익숙하네요.', '쓰던 장비면 정비 기록도 주세요.', '나사산 방향이 우리 쪽이랑 같아요. 신기하네.', '고장 난 거라도 괜찮아요. 고쳐 쓰면 돼요.'],
};
export const eraClues = [
  '송신 시각이 수신 시각보다 늦게 찍혀 있다.',
  '날짜 표기가 아직 쓰이지 않은 달력을 따른다.',
  '포장 표식이 사고 전 공장 규격이다.',
  '서명 아래 기록 번호가 내 다음 번호다.',
  '시각 칸이 비어 있다. 지우다 만 흔적이 있다.',
  '같은 문장이 두 시각에 두 번 도착했다.',
];
export function traderVoice(seed, cycle, traderId) {
  const lines = voices[traderId] ?? voices.collector;
  return {line: lines[Math.floor(roll(seed, 'voice:' + cycle) * lines.length)],
    clue: eraClues[Math.floor(roll(seed, 'era-clue:' + cycle) * eraClues.length)]};
}
export function traderOf(seed, cycle) {
  const t = traders[Math.floor(roll(seed, 'trader:' + cycle) * traders.length)];
  return {...t, signal: 1000 + Math.floor(roll(seed, 'signal:' + cycle) * 9000)};
}
// What a sellable thing is: its value class and base value, or null when it
// has no price and can only go to auction.
// A sized find (tiers.js) is worth its base times 8 per size.
export function valueOf(thing) {
  const v = plainValue(thing), k = thing.kind ? sizeFactor(thing.kind) : 1;
  return v && k > 1 ? {...v, base: v.base * k} : v;
}
function plainValue(thing) {
  if (thing.mineral) return {group: 'mineral', base: mineralValue[thing.mineral] * (thing.count ?? 1)};
  if (thing.ceramic) return {group: 'equipment', base: 12};
  // A salvaged part is worth its share of the item it came from.
  if (thing.part) return parts[thing.part] ? {group: 'household', base: Math.max(1, Math.round(householdValue[parts[thing.part].item] * parts[thing.part].share))} : null;
  // Capsules and unknown materials sell at a little over a third of their auction estimate.
  if (thing.kind === 'capsule') return {group: 'specimen', base: Math.round(auctionEstimate(thing) * 0.35)};
  const id = baseOf(thing.kind);
  if (specimenById(thing.kind)) return {group: 'specimen', base: tierValue[specimenById(thing.kind).tier]};
  const f = findById(thing.kind);
  if (!f) return null;
  if (f.category === 'unknown') return {group: 'artifact', base: Math.round(unknownEstimate[id] * 0.35)};
  // A cause of the accident has no price (docs/dig-time-travel.md §4).
  if (f.category === 'cause') return null;
  if (f.category === 'equipment') return {group: 'equipment', base: equipmentValue[id] * (thing.durability ?? 100) / 100};
  // An intact original from before the accident sells for twice as much (docs/dig-time-travel.md §2).
  const whole = thing.intact ? 2 : 1;
  if (f.category === 'household') return {group: 'household', base: householdValue[id] * whole};
  if (f.category === 'alien') return {group: 'specimen', base: alienValue[id]};
  return {group: 'artifact', base: (id === 'superheavy_vessel' ? 300 : settingValue[f.setting]) * whole};
}
// The offer the answering machine makes this cycle for selling one piece.
// Selling much of one mineral in a market cycle lowers its price: units past
// the 50th fetch 0.4% less each, down to 60% at the 150th (docs/dig-pure-chunks.md §4).
export const volumeFree = 50;
export const volumeFactor = unit => unit <= volumeFree ? 1 : Math.max(0.6, 1 - 0.004 * (unit - volumeFree));
export function sellQuote(seed, cycle, thing, key) {
  const v = valueOf(thing);
  if (!v) return null;
  const t = traderOf(seed, cycle);
  const swing = 0.75 + 0.5 * roll(seed, 'sell:' + cycle + ':' + key);
  return Math.max(1, Math.round(v.base * (t.likes[v.group] ?? 1) * swing));
}
// Goods the drone can bring in this cycle.
export const mineralPrice = (seed, cycle, id) => Math.max(2, Math.round(mineralValue[id] * 1.25 * (1.15 + 0.3 * roll(seed, 'buy:' + cycle + ':' + id))));
export function marketStock(seed, cycle, mineralIds = Object.keys(mineralValue), name = id => id) {
  return [
    ...mineralIds.map(id => ({item: 'm:' + id, mineral: id, name: name(id), price: mineralPrice(seed, cycle, id)})),
    {item: 'ceramic', name: '세라믹 부품', price: Math.round(18 * (1.15 + 0.3 * roll(seed, 'buy:' + cycle + ':ceramic')))},
  ];
}
// Starting estimate the drone shows for something without a price.
// Any piece goes to auction: unknowns and capsules at their fixed estimates,
// everything else (mineral bundles included) at its base value.
export function auctionEstimate(piece) {
  if (piece.kind === 'capsule') return capsuleOnly.includes(piece.element) ? 150 : 40;
  if (unknownEstimate[baseOf(piece.kind)]) return unknownEstimate[baseOf(piece.kind)] * sizeFactor(piece.kind);
  const v = valueOf(piece);
  return v?.base ? Math.max(1, Math.round(v.base)) : null;
}
// Fixed when the auction ends from the seed stored at listing: unsold, or a
// winning price between one and ten times the listed estimate.
export function auctionOutcome(seed, id, estimate) {
  if (roll(seed, 'auction:' + id) < unsoldChance) return {sold: false};
  const price = Math.round(estimate * (1 + (maxMultiple - 1) * roll(seed, 'auction-price:' + id) ** 3));
  const fee = Math.round(price * auctionFee);
  return {sold: true, price, fee, net: price - fee};
}

// Auctions listed by the answering machine (trade design section 6). Each
// market cycle brings two lots that close when the cycle ends. Other bidders'
// visible top bid climbs over the cycle toward a hidden ceiling; the player
// wins by bidding at least that ceiling when the lot closes. Lots, estimates
// and ceilings follow from the market seed and cycle, so reopening changes nothing.
export const lotsPerCycle = 2;
const lotPool = [
  ...['Tc', 'Pm', 'At', 'Fr', 'Np', 'Pu', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm', 'Md', 'No', 'Lr']
    .map(e => ({kind: 'capsule', element: e})),
  ...['layered_foil', 'afterglow_fiber', 'sealing_ceramic', 'echo_crystal', 'tilt_glass', 'memory_film']
    .map(kind => ({kind, variant: 'standard'})),
  ...['beryl', 'hafnon', 'gallite', 'argyrodite', 'roquesite', 'rubicline', 'laurite', 'rheniite'].map(kind => ({kind, variant: kind})),
];
function lotEstimate(piece) {
  if (piece.kind === 'capsule') return 150;
  return auctionEstimate(piece) ?? valueOf(piece)?.base ?? 50;
}
export function lotsFor(seed, cycle) {
  return Array.from({length: lotsPerCycle}, (_, n) => {
    const id = 'c' + cycle + '-' + n, key = 'lot:' + id + ':';
    const base = lotPool[Math.floor(roll(seed, key + 'item') * lotPool.length)];
    const piece = {...base, id: 'lot:' + id};
    const estimate = lotEstimate(base);
    // A fifth of lots draw no other bidder; the rest top out between 0.8 and 10 times the estimate.
    const rival = roll(seed, key + 'rival') < 0.2 ? 0 : Math.round(estimate * (0.8 + 9.2 * roll(seed, key + 'ceiling') ** 3));
    return {id, piece, estimate, rival, endsAt: (cycle + 1) * cycleSeconds};
  });
}
// Other bidders' top bid as the cycle runs, climbing to their ceiling at the close.
export function visibleRival(lot, time) {
  if (!lot.rival) return 0;
  const start = lot.endsAt - cycleSeconds;
  const p = Math.max(0, Math.min(1, (time - start) / cycleSeconds));
  return Math.round(Math.min(lot.rival, lot.estimate * 0.5 + (lot.rival - lot.estimate * 0.5) * p ** 2));
}
// The least the player can bid now: above the visible top, and at least 5%
// of the estimate above their own bid.
export function minimumBid(lot, time, own = 0) {
  const step = Math.max(1, Math.round(lot.estimate * 0.05));
  return Math.max(Math.round(lot.estimate * 0.5), visibleRival(lot, time) + 1, own ? own + step : 0);
}
export const lotById = (seed, id) => {
  const cycle = Number(/^c(\d+)-\d+$/.exec(id)?.[1]);
  return Number.isSafeInteger(cycle) ? lotsFor(seed, cycle).find(l => l.id === id) ?? null : null;
};

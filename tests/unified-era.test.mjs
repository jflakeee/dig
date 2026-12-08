import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { terrainKind } from '../next/chunk-terrain.js';
import { yieldAt, pureVein } from '../next/pure.js';
import { blockYield } from '../next/minerals.js';
import { rollFind, findById, findLabel } from '../next/finds.js';
import { valueOf } from '../next/trade.js';
import { arrivalReading } from '../next/arrival.js';
import { roll } from '../next/roll.js';
import { createWorld } from '../next/world.js';

function mockStorage(t) {
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(k,f)=>f()}}});
  return data;
}
const start = extra => ({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null, ...extra});

test('the sorted future takes warehouses out of open space; now is unchanged', () => {
  assert.deepEqual([0.5, 0.78, 0.85, 0.92, 0.98].map(r => terrainKind(r)), ['rock', 'lava', 'cave', 'empty', 'warehouse']);
  assert.deepEqual([0.5, 0.78, 0.85, 0.92, 0.98].map(r => terrainKind(r, 'after')), ['rock', 'lava', 'cave', 'warehouse', 'warehouse']);
  assert.equal(terrainKind(0.905, 'after'), 'empty');
  assert.equal(terrainKind(0.92, 'before'), 'empty');
});

test('before the accident the heap is still crust; other layers and now are unchanged', () => {
  for (let i = 0; i < 40; i++) {
    const chunk = [1 + i, 0, 0];
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'dump', 'before'), pureVein(7, chunk, 0, 0, 'dump', 'before') ? yieldAt(7, chunk, 0, i * 97, 0, 'crust') : blockYield(7, chunk, 0, i * 97, undefined, 'crust'));
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'dump', 'now'), yieldAt(7, chunk, 0, i * 97, 0, 'dump'));
    assert.deepEqual(yieldAt(7, chunk, 0, i * 97, 0, 'mantle', 'before'), yieldAt(7, chunk, 0, i * 97, 0, 'mantle'));
  }
});

test('the sorted future holds about three times the pure chunks', () => {
  const count = era => Array.from({length: 3000}, (_, i) => pureVein(11, [i + 1, 2, 0], 0, 0, 'dump', era)).filter(Boolean).length;
  const now = count('now'), after = count('after');
  assert.ok(now > 10 && after > now * 2.4 && after < now * 3.6, now + ' / ' + after);
});

test('before the accident goods are rarer but whole, and sell for twice as much', () => {
  const everyday = p => ['household', 'artifact'].includes(findById(p.kind).category);
  const draw = boost => Array.from({length: 4000}, (_, i) => rollFind(k => roll(3, i + ':' + k), 'f:', boost));
  const now = draw(1).filter(everyday).length, before = draw({goods: 0.3, intact: true});
  const share = before.filter(everyday).length / now;
  assert.ok(share > 0.24 && share < 0.36, String(share));
  assert.ok(before.filter(everyday).every(p => p.intact) && !before.some(p => !everyday(p) && p.intact));
  assert.ok(draw(1).every(p => !p.intact), 'now draws are unchanged');
  const cup = {kind: 'teacup', variant: findById('teacup').variants[0].variant};
  assert.equal(valueOf({...cup, intact: true}).base, valueOf(cup).base * 2);
  assert.match(findLabel({...cup, intact: true}), /원형$/);
});

test('the clock settles on one time once an era is chosen', () => {
  assert.match(arrivalReading(5, 2, 'before').line, /^도착 · 사고 [\d,]+일 전$/);
  assert.match(arrivalReading(5, 2, 'accident').line, /오작동 \d+분 후/);
  assert.match(arrivalReading(5, 2, 'after').line, /사고 후 [\d,]+년 · 분류 완료/);
  assert.equal(arrivalReading(5, 2).line, arrivalReading(5, 2, 'now').line);
  assert.match(arrivalReading(5, 2).line, /시간대 판정 불가/);
});

test('the dial needs tuning IV; a transit takes the era on Earth, a planet and a reboot are now', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({})));
  await assert.rejects(commit(readSave().revision, {type: 'set-portal-era', era: 'before'}), /시대/);
  data.set(saveKey, JSON.stringify(start({topics: {done: ['mineral_assay', 'portal_emission', 'portal_tuning', 'portal_tuning_deep', 'portal_tuning_era'], job: null}})));
  await assert.rejects(commit(readSave().revision, {type: 'set-portal-era', era: 'someday'}), /시대/);
  let s = await commit(readSave().revision, {type: 'set-portal-era', era: 'before'});
  assert.deepEqual([s.portalEra, s.era], ['before', 'now']);
  s = await commit(s.revision, {type: 'transit', radius: 2, opening: 2, strength: 3, beyond: 'rock'});
  assert.equal(s.era, 'before');
  s = await commit(s.revision, {type: 'reboot'});
  assert.equal(s.era, 'now');
  data.set(saveKey, JSON.stringify({...s, portalTarget: 'iron_world', topics: {...s.topics, done: [...s.topics.done, 'portal_tuning_far']}}));
  s = await commit(readSave().revision, {type: 'transit', radius: 2, opening: 2, strength: 3, beyond: 'rock'});
  assert.deepEqual([s.layer, s.era, s.portalEra], ['iron_world', 'now', 'before']);
});

test('v44 saves are now', () => {
  assert.deepEqual(migrations[44]({}), {era: 'now', portalEra: 'now'});
});

test('a world before the accident snapshots its era and uses the crust table', () => {
  const w = createWorld(false, () => 0, 1.64, 2.8, undefined, undefined, 9, 'dump', 'rock', 'before');
  assert.equal(w.snapshot().era, 'before');
});

// Stage 2: the accident day's item rain (docs/dig-time-travel.md §3).
import { rainPiece, rainHeavy, rainMax } from '../next/beyond.js';

test('the rain is everyday goods and Earth objects, fixed by the seed', () => {
  const pieces = Array.from({length: 200}, (_, n) => rainPiece(17, n));
  assert.deepEqual(rainPiece(17, 3), pieces[3]);
  assert.ok(pieces.every(p => ['household', 'artifact'].includes(findById(p.kind).category) && p.kind !== 'desk_clock' && !findById(p.kind).sensitive));
  assert.ok(pieces.some(rainHeavy) && pieces.some(p => !rainHeavy(p)));
  assert.ok(pieces.filter(rainHeavy).every(p => findById(p.kind).grams >= 500));
});

const rainy = era => createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 31, 'dump', 'rock', era);
const pieces = w => w.ejected().filter(e => e.item.id.startsWith('rain:'));

test('the exit rains a piece every 2 s from 5 s on, at most 40, only on the accident day', () => {
  const w = rainy('accident');
  w.stream([0.5, 0.5, 0.5]);
  w.advance(4.9);
  assert.equal(pieces(w).length, 0);
  w.advance(0.4);
  assert.equal(pieces(w).length, 1);
  assert.equal(w.rainLeft(), rainMax - 1);
  w.advance(10);
  assert.equal(pieces(w).length, 6);
  w.advance(200);
  assert.equal(w.rainLeft(), 0);
  assert.equal(w.snapshot().chunks.find(c => !c.x && !c.y && !c.z).rained, rainMax);
  const now = rainy('now');
  now.advance(30);
  assert.equal(pieces(now).length, 0);
  assert.equal(now.rainLeft(), 0);
});

test('a piece of the rain taken before the first save is collected once', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({era: 'accident', transited: true})));
  const w = rainy('accident');
  w.advance(6);
  const rain = pieces(w)[0].item;
  rain.cooldown = 0;
  assert.equal(w.takeEjected(rain.point, [0, 0, 0], 1), rain);
  const session = {hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: w.snapshot()};
  let s = await commit(readSave().revision, {type: 'collect-ejected', id: rain.id}, session);
  assert.ok(s.finds.some(p => p.id === rain.id && p.kind === rain.piece.kind));
  await assert.rejects(commit(s.revision, {type: 'collect-ejected', id: rain.id}, session), /조각이 없습니다/);
  // Not on another day, nor past the 40.
  data.set(saveKey, JSON.stringify(start({era: 'now', transited: true, finds: []})));
  await assert.rejects(commit(readSave().revision, {type: 'collect-ejected', id: rain.id}, session), /조각이 없습니다/);
  data.set(saveKey, JSON.stringify(start({era: 'accident', transited: true, finds: []})));
  await assert.rejects(commit(readSave().revision, {type: 'collect-ejected', id: 'rain:40'}, session), /조각이 없습니다/);
});

test('a heavy piece strikes the hull once; light ones do not', () => {
  const seed = Array.from({length: 200}, (_, i) => i).find(s => rainHeavy(rainPiece(s, 0)));
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, seed, 'dump', 'rock', 'accident');
  w.advance(5.1);
  const [{item}] = pieces(w);
  assert.ok(item.heavy);
  // The machine sits just ahead of the mouth, where the piece flies.
  const pos = item.point.map((v, i) => v + item.speed[i] * 0.15);
  let damage = 0;
  for (let i = 0; i < 20; i++) damage += w.hullContacts(0.05, pos, [0, 0, 0], false).damage;
  assert.ok(damage > 0, 'struck');
  assert.equal(item.heavy, undefined, 'only once');
});

// Stage 3: changing history (docs/dig-time-travel.md §4).
import { causeIds, causeChance, goodsCut, wearScale, filmBonus, formScale } from '../next/era.js';
import { selfParts } from '../next/self.js';
import { insightStage } from '../next/insight.js';
import { sellPrice } from '../next/save.js';

const cellAt = index => [(index >> 10) - 15, ((index >> 5) & 31) - 15, (index & 31) - 15];
const causeCells = seed => Array.from({length: 32768}, (_, i) => i).filter(i => roll(seed, '0,0,0:0:cell' + i + ':cause') < causeChance).map(cellAt);
const session = world => ({hull: 100, pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], drift: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world: world.snapshot()});

test('before the accident the heap holds the causes, one block in about 400', async t => {
  const cells = causeCells(9).filter(c => Math.max(...c.map(Math.abs)) > 2);
  assert.ok(cells.length > 40 && cells.length < 130, String(cells.length));
  const data = mockStorage(t);
  const mine = async (extra, cell = cells[0]) => {
    data.set(saveKey, JSON.stringify(start({era: 'before', layer: 'dump', finds: [], findLog: [], ...extra})));
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 9, 'dump', 'rock', 'before');
    assert.ok(w.dig(...cell));
    return commit(readSave().revision, {type: 'drill', cell}, session(w));
  };
  let s = await mine({});
  const cause = s.finds.find(p => causeIds.includes(p.kind));
  assert.ok(cause, 'a cause turned up');
  // A kind held or in history never comes again; none at all now or after.
  s = await mine({history: {changes: causeIds.filter(id => id !== cause.kind), destroyed: [], paradoxes: 0}, finds: [cause]});
  assert.ok(!s.finds.some(p => p.id !== cause.id && causeIds.includes(p.kind)));
  data.set(saveKey, JSON.stringify(start({era: 'now', layer: 'dump', finds: []})));
  const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 9, 'dump', 'rock', 'now');
  w.dig(...cells[0]);
  s = await commit(readSave().revision, {type: 'drill', cell: cells[0]}, session(w));
  assert.ok(!s.finds.some(p => causeIds.includes(p.kind)));
});

const piece = (kind, n = 0) => ({id: 'cause-' + n, kind, variant: 'standard'});

test('a cause is kept or destroyed; it is never sold', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({finds: causeIds.map(piece), findLog: [...causeIds]})));
  let s = await commit(readSave().revision, {type: 'keep-cause', id: 'cause-0'});
  assert.deepEqual(s.history.changes, ['proto_coil']);
  assert.ok(s.finds.some(p => p.kind === 'proto_coil'), 'a kept cause stays as a keepsake');
  await assert.rejects(commit(s.revision, {type: 'destroy-cause', id: 'cause-0'}), /원인이 없습니다/);
  s = await commit(s.revision, {type: 'destroy-cause', id: 'cause-1'});
  assert.deepEqual([s.history.destroyed, s.finds.some(p => p.kind === 'phase_board')], [['phase_board'], false]);
  assert.equal(sellPrice(s, {source: 'f', id: 'cause-2'}), null);
  assert.equal(insightStage(s) >= 0, true);
});

test('destroying all four folds the world: a reboot, a paradox, the changes kept', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({era: 'before', transited: true, layer: 'crust', drillCondition: 100,
    finds: causeIds.map(piece), findLog: [...causeIds], history: {changes: [], destroyed: [], paradoxes: 0}})));
  let s = readSave();
  for (const [i] of causeIds.entries()) s = await commit(s.revision, {type: 'destroy-cause', id: 'cause-' + i});
  assert.deepEqual(s.history, {changes: [], destroyed: [], paradoxes: 1});
  assert.deepEqual([s.layer, s.era, s.transited, s.session, s.drillCondition, s.insight.rebirth], ['dump', 'now', false, null, 40, true]);
  // With one kept, the rest can all go without a fold.
  data.set(saveKey, JSON.stringify(start({finds: causeIds.map(piece), findLog: [...causeIds], history: {changes: [], destroyed: [], paradoxes: 0}})));
  s = await commit(readSave().revision, {type: 'keep-cause', id: 'cause-3'});
  for (const i of [0, 1, 2]) s = await commit(s.revision, {type: 'destroy-cause', id: 'cause-' + i});
  assert.equal(s.history.paradoxes, 0);
});

test('kept changes: fewer goods in the heap, sooner portals, an extra fragment, less wear', () => {
  const kept = id => ({history: {changes: [id], destroyed: [], paradoxes: 0}, era: 'now'});
  assert.deepEqual([goodsCut(kept('proto_coil'), 'dump'), goodsCut(kept('proto_coil'), 'crust'), goodsCut(kept('spare_cell'), 'dump')], [0.7, 1, 1]);
  assert.deepEqual([formScale(kept('phase_board')), formScale(kept('spare_cell'))], [0.7, 1]);
  assert.deepEqual([wearScale(kept('spare_cell')), wearScale({})], [0.8, 1]);
  assert.deepEqual([filmBonus(kept('lab_journal')), filmBonus({era: 'before'}), filmBonus({era: 'now'})], [1, 1, 0]);
  // The phase board opens random portals sooner in a new world.
  const faces = scale => {
    const w = createWorld(false, undefined, 1.64, 2.8, undefined, undefined, 21, 'dump', 'rock', 'now', scale);
    for (let x = 1; x < 6; x++) w.stream([x * 32, 0, 0]);
    return w.snapshot().chunks.flatMap(c => c.faces.filter(f => f.cause === 'random').map(f => f.ready));
  };
  const [slow, fast] = [faces(1), faces(0.7)];
  assert.ok(slow.length && slow.length === fast.length && fast.every((r, i) => Math.abs(r - slow[i] * 0.7) < 1e-6), JSON.stringify([slow, fast]));
});

test('a film read before the accident or with the journal kept gives one more fragment', async t => {
  const data = mockStorage(t);
  const film = {id: 'film-1', kind: 'memory_film', variant: findById('memory_film').variants[0].variant};
  data.set(saveKey, JSON.stringify(start({era: 'before', research: ['memory_film'], finds: [film], findLog: ['memory_film'], memoryLog: []})));
  const s = await commit(readSave().revision, {type: 'read-film'});
  assert.deepEqual(s.memoryLog, [0, 1]);
});

test('a new cycle takes the held causes and the destroyed list; kept changes stay', async t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify(start({ending: 'portal', endingsSeen: ['portal'], selfParts: selfParts.map(p => p.id), finds: [piece('spare_cell', 3), piece('lab_journal', 2)], findLog: ['spare_cell', 'lab_journal'],
    history: {changes: ['spare_cell'], destroyed: ['proto_coil'], paradoxes: 2}})));
  const s = await commit(readSave().revision, {type: 'new-cycle'});
  assert.deepEqual(s.history, {changes: ['spare_cell'], destroyed: [], paradoxes: 2});
  assert.ok(!s.finds.some(p => causeIds.includes(p.kind)));
});

test('v46 saves gain an empty history', () => {
  assert.deepEqual(migrations[46]({}).history, {changes: [], destroyed: [], paradoxes: 0});
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commit, readSave, saveKey, migrations } from '../next/save.js';
import { topicShown } from '../next/research.js';
import { endingById, eternalEnding, eternalDeaths, endingCount } from '../next/endings.js';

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
const start = (data, extra) => data.set(saveKey, JSON.stringify({...readSave(), front: 'drill-1', drills: ['drill-1'], variants: {}, session: null, transited: true, ...extra}));

test('continuous mind shows after an ending', () => {
  assert.equal(topicShown({endingsSeen: []}, 'continuous_mind'), false);
  assert.equal(topicShown({endingsSeen: ['made']}, 'continuous_mind'), true);
  assert.equal(endingById('eternal'), eternalEnding);
  assert.equal(endingCount, 6);
});

test('without continuous mind death costs drill and cargo; with it, nothing', async t => {
  const data = mockStorage(t);
  start(data, {cargo: [1, 1, 1], drillCondition: 80, deaths: 0});
  let s = await commit(readSave().revision, {type: 'reboot', loss: [1, 0, 0]});
  assert.deepEqual([s.cargo, s.drillCondition, s.deaths, s.layer, s.transited], [[0, 1, 1], 32, 1, 'dump', false]);
  start(data, {cargo: [1, 1, 1], drillCondition: 80, deaths: 0, endingsSeen: ['made'], topics: {done: ['continuous_mind'], job: null}});
  s = await commit(readSave().revision, {type: 'reboot', loss: [1, 1, 0]});
  assert.deepEqual([s.cargo, s.drillCondition, s.deaths], [[1, 1, 1], 80, 1]);
  await assert.rejects(commit(s.revision, {type: 'reboot', loss: [2, 0, 0]}), /화물 기록/);
});

test('the tenth death after continuous mind brings eternal life, once', async t => {
  const data = mockStorage(t);
  start(data, {deaths: eternalDeaths - 2, endingsSeen: ['made'], topics: {done: ['continuous_mind'], job: null}});
  let s = await commit(readSave().revision, {type: 'reboot'});
  assert.equal(s.endingsSeen.includes('eternal'), false);
  s = await commit(s.revision, {type: 'reboot'});
  assert.deepEqual(s.endingsSeen, ['made', 'eternal']);
  s = await commit(s.revision, {type: 'reboot'});
  assert.deepEqual(s.endingsSeen, ['made', 'eternal']);
  // Deaths before the research count too, but the ending waits for it.
  start(data, {deaths: 20, endingsSeen: ['made'], topics: {done: [], job: null}});
  s = await commit(readSave().revision, {type: 'reboot'});
  assert.equal(s.endingsSeen.includes('eternal'), false);
  assert.equal(migrations[49]({version: 49}).deaths, 0);
});

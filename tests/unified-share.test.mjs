import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, saveKey, shareCode, readShareCode, restoreShare } from '../next/save.js';
import { createWorld } from '../next/world.js';

function mockStorage(t) {
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  return data;
}

test('a share code carries progress, not the world in play, and restores it', async t => {
  const data = mockStorage(t);
  const world = createWorld(true, () => 0, undefined, undefined, undefined, undefined, 5).snapshot();
  const progress = {...readSave(), front: 'drill-1', drills: ['drill-1'], rocks: 40, credits: 1234, minerals: {iron: 7},
    research: ['tilt_glass'], upgrades: {...readSave().upgrades, body: 2, glow: 3}, blocksMined: 900,
    session: {pos: [0.5, 0.5, 0.5], velocity: [0, 0, 0], yaw: 0, pitch: 0, sensor: false, entered: -1, world}};
  const code = await shareCode(progress);
  assert.match(code, /^DIG1\.[zr]\.[A-Za-z0-9_-]+$/);
  assert.ok(!code.includes('iron'), 'not readable at a glance');
  const back = await readShareCode('  ' + code + '\n');
  assert.equal(back.session, null);
  assert.deepEqual([back.rocks, back.credits, back.minerals.iron, back.research, back.upgrades.glow, back.blocksMined],
    [40, 1234, 7, ['tilt_glass'], 3, 900]);
  data.set(saveKey, JSON.stringify({...readSave(), revision: 12}));
  restoreShare(back);
  const s = readSave();
  assert.deepEqual([s.credits, s.revision, s.session], [1234, 13, null]);
});

test('broken, foreign or invalid codes are refused', async () => {
  for (const bad of ['', 'hello', 'DIG1.z.', 'DIG2.r.abc', 'DIG1.z.!!!!', 'DIG1.r.' + Buffer.from('{"version":1').toString('base64url')])
    await assert.rejects(readShareCode(bad), /공유 코드를 읽을 수 없습니다/);
  const invalidSave = 'DIG1.r.' + Buffer.from(JSON.stringify({version: 33, revision: -1})).toString('base64url');
  await assert.rejects(readShareCode(invalidSave), /공유 코드를 읽을 수 없습니다/);
});

test('a code from an older save version is migrated on restore', async t => {
  mockStorage(t);
  const {sold, pureLog, ...rest} = readSave();
  const old = {...rest, version: 30, upgrades: (({glow, ...u}) => u)(rest.upgrades)};
  const code = 'DIG1.r.' + Buffer.from(JSON.stringify(old)).toString('base64url');
  const back = await readShareCode(code);
  assert.deepEqual([back.sold, back.pureLog, back.upgrades.glow], [{cycle: -1, counts: {}}, [], 0]);
});

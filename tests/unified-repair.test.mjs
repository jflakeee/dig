import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, saveKey, diagnoseSave, repairSave } from '../next/save.js';

function mockStorage(t) {
  const data = new Map();
  const original = ['navigator','localStorage'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['navigator','localStorage'].forEach((k,i) => {
    if (original[i]) Object.defineProperty(globalThis,k,original[i]); else delete globalThis[k];
  }));
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  return data;
}

test('a readable save needs no repair', t => {
  const data = mockStorage(t);
  data.set(saveKey, JSON.stringify({...readSave(), rocks: 5}));
  assert.equal(diagnoseSave(), null);
});

test('one broken part is named, put back to its start, and the rest kept', t => {
  const data = mockStorage(t);
  const good = {...readSave(), rocks: 7, credits: 321, minerals: {iron: 4}};
  for (const [key, broken, name] of [['sold', {cycle: 0, counts: {unobtainium: 3}}, '이번 주기 판매 기록'],
    ['pureLog', ['nonsense key!'], '단일 물질 도감'], ['upgrades', {...good.upgrades, glow: 99}, '강화']]) {
    data.set(saveKey, JSON.stringify({...good, [key]: broken}));
    assert.throws(readSave, /읽을 수 없습니다/);
    const found = diagnoseSave();
    assert.equal(found.key, key);
    assert.equal(found.name, name);
    repairSave(found);
    const s = readSave();
    assert.deepEqual([s.rocks, s.credits, s.minerals.iron], [7, 321, 4]);
    assert.ok(data.get(saveKey + '-backup').includes(key === 'pureLog' ? 'nonsense key!' : '99') || key === 'sold');
  }
});

test('a broken world in play is dropped first, keeping everything else', t => {
  const data = mockStorage(t);
  const good = {...readSave(), rocks: 9, front: 'drill-1', drills: ['drill-1']};
  data.set(saveKey, JSON.stringify({...good, session: {pos: 'nowhere'}}));
  const found = diagnoseSave();
  assert.equal(found.key, 'session');
  repairSave(found);
  const s = readSave();
  assert.deepEqual([s.session, s.rocks, s.front], [null, 9, 'drill-1']);
});

test('nothing to offer when no single part explains it or the text is not JSON', t => {
  const data = mockStorage(t);
  const clean = readSave();
  data.set(saveKey, '{not json');
  assert.equal(diagnoseSave(), null);
  data.set(saveKey, JSON.stringify({...clean, revision: -1}));
  assert.equal(diagnoseSave(), null);
});

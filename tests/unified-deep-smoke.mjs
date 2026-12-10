// Browser smoke for the deep features (PR #226, #227): a running challenge
// shows its name and locks its banned buttons; the inner core's pressure shows in the hazard
// line; a portal tilted off every axis still takes the machine through.
// Wagon melting and the black hole's view are covered by unit tests.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.DIG_BASE || 'http://127.0.0.1:4173/dig/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const key = 'dig-unified-v1';
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  page.on('pageerror', e => errors.push(e.message));
  const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const edit = async f => {
    await page.evaluate(([k, src]) => {
      const s = JSON.parse(localStorage.getItem(k));
      new Function('s', src)(s);
      s.revision++;
      localStorage.setItem(k, JSON.stringify(s));
    }, [key, f]);
    await page.reload();
    await page.locator('#menu').waitFor({timeout: 60000}).catch(async e => {
      await page.screenshot({path: '/tmp/deep-fail.png'});
      console.log(await page.evaluate(() => document.body.innerText.slice(0, 600)));
      throw e;
    });
  };
  await page.goto(base + 'next/?seed=1854');
  await page.locator('#menu').waitFor({timeout: 60000});
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.session, key);

  // A bare-hands challenge (no_equip) marks the upgrade buttons as banned.
  await edit(`s.challenge = {...s.challenge, active: 'no_equip'};`);
  await page.locator('#challenge-badge', {hasText: '도전 중 · 맨몸'}).waitFor({timeout: 10000});
  await page.locator('#menu').click();
  await page.waitForFunction(() => document.querySelector('button[data-ban="equip"][data-banned]'), null, {timeout: 10000});
  await page.locator('#menu').click();
  await edit(`s.challenge = {...s.challenge, active: null};`);

  // The inner core presses a body grown past ×3.
  await edit(`s.layer = 'inner_core';
    s.blocksMined = 127500; s.upgrades.body = 2;`);
  await page.locator('#hazard-alert', {hasText: '내핵 압력'}).waitFor({timeout: 20000});
  await edit(`s.layer = 'dump'; s.blocksMined = 0; s.upgrades.body = 0;`);

  // A portal tilted 35° off the heading, just ahead, is crossed.
  const trips = (await read()).trips ?? 0;
  await edit(`
    const w = s.session.world, pos = s.session.pos, yaw = s.session.yaw ?? 0, pitch = s.session.pitch ?? 0;
    const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const r = [Math.cos(yaw), 0, -Math.sin(yaw)], t = 35 * Math.PI / 180;
    const normal = f.map((v, i) => v * Math.cos(t) + r[i] * Math.sin(t));
    const len = Math.hypot(...normal), n = normal.map(v => v / len);
    const axis = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
    const point = pos.map((v, i) => v + f[i] * 1.2);
    const owner = point.map(v => Math.floor((Math.floor(v) + 15) / 32));
    const chunk = w.chunks.find(c => c.x === owner[0] && c.y === owner[1] && c.z === owner[2]);
    chunk.faces = [...chunk.faces.slice(0, 5), {point, axis, sign: n[axis] < 0 ? -1 : 1, normal: n, chunk: owner, exit: false,
      radius: 3, strength: 0, beyond: 'empty', ready: w.elapsed, cleared: w.elapsed, cause: 'random'}];`);
  await page.waitForFunction(([k, n]) => (JSON.parse(localStorage.getItem(k)).trips ?? 0) > n, [key, trips], {timeout: 120000});
  if (process.env.DIG_SHOT) await page.screenshot({path: process.env.DIG_SHOT});

  assert.deepEqual(errors, []);
  console.log('Challenge badge and locked buttons, inner-core pressure alert, tilted portal crossed: passed.');
} finally {
  await browser.close();
}

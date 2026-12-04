// Browser smoke for the forward-mining loop (docs/dig-survivor-loop.md):
// a fitted laser mounts, then fires by itself and wears; a sideways drag
// turns the view the reversed way; the drill layout is chosen from the craft
// screen. The collector's range and drops are covered by unit tests.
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
  const edit = f => page.evaluate(([k, src]) => {
    const s = JSON.parse(localStorage.getItem(k));
    new Function('s', src)(s);
    s.revision++;
    localStorage.setItem(k, JSON.stringify(s));
  }, [key, f]);
  await page.goto(base + 'next/?seed=1854');
  // The first drill is made and fitted on its own.
  await page.locator('#menu').waitFor({timeout: 60000});
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.session, key);

  // A laser fitted now mounts for its seconds of game time, then fires.
  await edit(`s.mounts = Array(6).fill(null); s.mounts[0] = {id: 'smoke-laser', kind: 'mining_laser', variant: 'standard', durability: 100,
    readyAt: s.marketTime + 5}; s.findLog.push('mining_laser');
    s.topics = {done: ['mineral_assay', 'part_structure', 'drill_direction', 'drill_shape'], job: null};`);
  await page.reload();
  await page.locator('#mounting').filter({hasText: '장착 중'}).waitFor({timeout: 20000});
  await page.locator('#mounting').waitFor({state: 'hidden', timeout: 30000});
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).mounts[0].durability < 100, key, {timeout: 60000});
  const fired = await read();
  assert.ok(fired.blocksMined > 0);

  // Reversed sideways drag: dragging right turns the heading the other way.
  const yaw = async () => (await read()).session.yaw;
  const before = await yaw();
  await page.mouse.move(150, 420);
  await page.mouse.down();
  await page.mouse.move(250, 420, {steps: 6});
  await page.mouse.up();
  await page.waitForFunction(([k, y]) => JSON.parse(localStorage.getItem(k)).session.yaw !== y, [key, before], {timeout: 20000});
  const turned = await yaw();
  const delta = Math.atan2(Math.sin(turned - before), Math.cos(turned - before));
  assert.ok(delta < 0, 'drag right turns left: ' + delta);

  // The drill layout, once studied, is chosen in the craft screen.
  await page.locator('#menu').click();
  await page.locator('#tab-work').click();
  await page.locator('#card-workshop').click();
  await page.locator('#layout-dir button', {hasText: '전방+측면'}).click();
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).drillLayout.dir === 'side', key);
  await page.locator('#layout-shape button', {hasText: '고리'}).click();
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).drillLayout.shape === 'ring', key);
  await page.locator('#menu').click();

  assert.deepEqual(errors, []);
  console.log('Laser mounts then fires and wears, reversed drag, drill layout chosen: passed.');
} finally {
  await browser.close();
}

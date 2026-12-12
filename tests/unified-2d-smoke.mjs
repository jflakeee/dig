// Browser smoke for the 2D build (docs/dig-2d-view.md): it starts, the plane
// and view switches work, and a resonant vein's countdown runs. The HUD asks
// the renderer to project the vein's block (game.js showResonance): a
// renderer without `project` once threw there every frame and froze the game
// for good, since the frozen vein never ran out.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.DIG_BASE || 'http://127.0.0.1:4173/dig/';
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN, headless: true});
const errors = [];
const key = 'dig-unified-v1';
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '2d/?seed=1854');
  await page.locator('#menu').waitFor({timeout: 60000});
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.session, key);

  await page.locator('#plane-mode', {hasText: '측면'}).click();
  await page.locator('#plane-mode', {hasText: '평면'}).waitFor();
  await page.locator('#plane-mode').click();
  await page.locator('#view-mode').click();
  await page.locator('#view-mode', {hasText: '광역'}).waitFor();
  await page.locator('#view-mode').click();
  await page.locator('#view-mode').click();

  await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k));
    s.resonance.nextAt = s.marketTime;
    s.revision++;
    localStorage.setItem(k, JSON.stringify(s));
  }, key);
  await page.reload();
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).resonance.count === 1, key, {timeout: 30000});
  const first = await page.locator('#resonance', {hasText: '공명 광맥'}).textContent({timeout: 10000});
  // The countdown moves on: the frame loop is still running.
  await page.waitForFunction(t => document.getElementById('resonance').textContent !== t, first, {timeout: 5000});

  assert.deepEqual(errors, []);
  console.log('2D build: plane and view switches, resonance countdown: passed.');
} finally {
  await browser.close();
}

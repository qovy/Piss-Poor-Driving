// Install, offline play, updates, upright phones and safe areas, on the production build.
// Serves copies of dist/ so an update can be simulated without touching the real one.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
/** Must be what dist/ was built with. */
const BASE = process.env.PPD_BASE ?? '/piss-poor-driving/', PORT = 4183, SHOTS = new URL('./shots/', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'ppd-'));
cpSync(new URL('../../dist', import.meta.url).pathname, dir, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const missing = [];
// Behaves like GitHub Pages: static files, ten minutes of browser caching.
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  try {
    if (!path.startsWith(BASE)) throw new Error('outside base');
    const file = path.slice(BASE.length) || 'index.html';
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'max-age=600' }).end(readFileSync(join(dir, file)));
  } catch { missing.push(path); res.writeHead(404).end(); }
}).listen(PORT);
const url = `http://localhost:${PORT}${BASE}?debug`;
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${info}`); };
const browser = await chromium.launch();
const errors = [];
const phone = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ready = (p) => p.waitForFunction(() => window.ppd?.sim, null, { timeout: 30000 });
/** Leaves the garage, which the game opens in. */
const drive = async (p) => { await ready(p); await p.click('.garage footer .primary:not(.unlock)'); await p.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible); };
try {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels')) errors.push(m.text()); });
  await page.goto(url);
  await ready(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
  const cdp = await ctx.newCDPSession(page);
  const m = await cdp.send('Page.getAppManifest');
  const manifest = JSON.parse(m.data);
  check('manifest loads without errors', m.errors.length === 0 && manifest.orientation === 'landscape' && manifest.display === 'fullscreen', JSON.stringify(m.errors));
  const install = await cdp.send('Page.getInstallabilityErrors');
  check('browser says it can be installed', install.installabilityErrors.filter((e) => e.errorId !== 'in-incognito').length === 0, JSON.stringify(install.installabilityErrors));
  const icons = await page.evaluate(async () => Promise.all([...document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]')].map(async (l) => (await createImageBitmap(await (await fetch(l.href)).blob())).width)));
  check('page icons load', icons.join() === '48,180', icons.join());
  await page.evaluate(() => { window.ppd.save.data.coins = 321; window.ppd.save.write(); });

  await ctx.setOffline(true);
  server.closeAllConnections();
  await page.reload();
  await ready(page);
  await drive(page);
  check('lettering works offline', await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.status === 'loaded'); }));
  await page.evaluate(() => { window.ppd.controls.touch.gas = true; });
  await page.waitForFunction(() => window.ppd.sim.distance > 10, null, { timeout: 30000 });
  await page.screenshot({ path: `${SHOTS}offline.png` });
  check('starts and drives offline, with progress kept', await page.evaluate(() => window.ppd.save.data.coins >= 321));
  await ctx.setOffline(false);

  // Publish a "new version".
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
  const old = sw.match(/PREFIX \+ '(\w+)'/)[1];
  writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8').replace('<body>', '<body data-build="two">'));
  writeFileSync(join(dir, 'sw.js'), sw.replace(old, 'newversion12'));
  await page.evaluate(() => caches.open('someone-elses-cache'));
  const before = await page.evaluate(() => window.ppd.sim.distance);
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await page.waitForFunction(async () => (await caches.keys()).filter((k) => k.startsWith('piss')).join() === 'piss-poor-driving-newversion12', null, { timeout: 20000 });
  const mid = await page.evaluate(() => [document.body.dataset.build, window.ppd.sim.distance]);
  check('an update never interrupts a run', mid[0] === undefined && mid[1] >= before);
  await page.evaluate(() => { window.ppd.controls.touch.gas = false; window.ppd.restart(false); });
  await page.waitForFunction(() => document.body.dataset.build === 'two', null, { timeout: 20000 });
  await ready(page);
  check('the next run is the new version, straight on the road', !await page.locator('.garage').isVisible());
  check('only our old cache is removed', (await page.evaluate(() => caches.keys())).sort().join() === 'piss-poor-driving-newversion12,someone-elses-cache');
  await ctx.setOffline(true);
  await page.reload();
  await ready(page);
  check('the new version works offline too', await page.evaluate(() => document.body.dataset.build) === 'two');
  await drive(page);
  await ctx.setOffline(false);

  // An upright phone, as when rotation is locked: the game lies on its side and still plays.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.documentElement.classList.contains('turned'));
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
  await page.waitForTimeout(300);
  const shape = await page.evaluate(() => { const { width, height } = window.ppd.game.canvas, r = window.ppd.game.canvas.getBoundingClientRect(); return [width > height, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
  check('upright phone: a wide picture fills the screen', shape.join() === 'true,0,0,390,844', shape.join());
  const clear = await page.evaluate(() => ['.pedal.gas', '.pedal.brake', '.hud-distance', '.hud-right'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= 59 && b.bottom <= innerHeight - 34 && b.left >= 0 && b.right <= innerWidth; }));
  check('upright phone: nothing under the notch', clear.every(Boolean), clear.join());
  const pedal = await page.locator('.pedal.gas').boundingBox(), from = await page.evaluate(() => window.ppd.sim.car.position.x);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 }] });
  await page.waitForFunction((x) => window.ppd.sim.car.position.x > x + 5, from, { timeout: 20000 });
  await page.screenshot({ path: `${SHOTS}portrait.png` });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('upright phone: the gas pedal drives', true);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => !document.documentElement.classList.contains('turned'));
  check('turning the phone puts it back the normal way', await page.evaluate(() => { const r = window.ppd.game.canvas.getBoundingClientRect(); return Math.round(r.width) === 844 && Math.round(r.height) === 390; }));

  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 59, right: 59, bottom: 21 } });
  await page.waitForTimeout(200);
  const boxes = await page.evaluate(() => ['.pedal.gas', '.pedal.brake', '.hud-distance', '.hud-coins'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.left >= 59 && b.right <= innerWidth - 59 && b.bottom <= innerHeight - 21; }));
  await page.screenshot({ path: `${SHOTS}notch.png` });
  check('buttons and numbers stay clear of the notch', boxes.every(Boolean), boxes.join());
  check('nothing missing under the Pages base path', missing.length === 0, missing.join());
  check('console is clean', errors.length === 0, errors.join(' | '));
} finally { await browser.close(); server.close(); rmSync(dir, { recursive: true }); }
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);

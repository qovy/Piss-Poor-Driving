// The police chase in a real browser: started from the garage, seen, lost, and repeated. Usage: npm run build, then node tests/play/chase.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = await preview({ preview: { port: 4193, strictPort: true }, logLevel: 'error' });
const url = `http://localhost:4193${server.config.base}`;
const browser = await chromium.launch();
let failed = false;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) failed = true; };

async function open(options, query) {
  const ctx = await browser.newContext(options), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + query);
  await page.waitForFunction(() => window.ppd?.ready, null, { timeout: 30000 });
  return { ctx, page, errors };
}

/** Garage, chase, stop, busted, go again, and back to a quiet drive. */
async function phone() {
  const { ctx, page, errors } = await open({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, '?debug&seed=2');
  await page.waitForSelector('.garage');
  await page.screenshot({ path: `${SHOTS}chase-garage.png` });
  await page.tap('.garage .chase');
  await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible && window.ppd.sim.police);
  check('the police are announced', await page.locator('.wanted:visible').count() === 1);
  const cdp = await ctx.newCDPSession(page), b = await page.locator('.pedal.gas').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  await page.waitForFunction(() => window.ppd.sim.distance > 1, null, { timeout: 30000 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => window.ppd.sim.police.gap < 5, null, { timeout: 40000 });
  await page.screenshot({ path: `${SHOTS}chase-phone.png` });
  await page.waitForFunction(() => window.ppd.sim.police.grip > 0.4, null, { timeout: 30000 });
  await page.screenshot({ path: `${SHOTS}chase-grip.png` });
  await page.waitForFunction(() => window.ppd.sim.state === 'busted', null, { timeout: 30000 });
  await page.waitForSelector('.over:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}chase-busted.png` });
  check('the report says so', /busted/i.test(await page.locator('.stamp').innerText()));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')));
  check('a chase keeps its own best', saved.chase.country >= 1 && saved.maps.country === 0, JSON.stringify([saved.chase, saved.maps]));
  await page.tap('.over .primary');
  await page.waitForFunction(() => window.ppd.ready && window.ppd.sim.state === 'driving');
  check('go again is another chase', await page.evaluate(() => !!window.ppd.sim.police));
  await page.evaluate(() => { window.ppd.garage.open(); });
  await page.tap('.garage footer .primary:not(.unlock)');
  await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible);
  check('drive is a quiet drive', await page.evaluate(() => !window.ppd.sim.police) && await page.locator('.wanted:visible').count() === 0);
  check('phone console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** A police car that lands on its roof is a wreck, pays, and leaves nothing behind. */
async function desktop() {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } }, '?debug&seed=2&play&chase');
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.ppd.sim.distance > 1, null, { timeout: 30000 });
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => window.ppd.sim.police.gap < 4, null, { timeout: 40000 });
  await page.screenshot({ path: `${SHOTS}chase-desktop.png` });
  await page.evaluate(() => {
    const { chassis } = window.ppd.sim.police.cops[0].car, { x, y } = chassis.body.getPosition();
    window.ppd.sim.police.cops[0].car.forEachBody((b) => { const p = b.body.getPosition(); b.body.setTransform({ x: x - (p.x - x), y: y - (p.y - y) + 0.3 }, b.body.getAngle() + Math.PI); });
  });
  await page.waitForFunction(() => window.ppd.sim.police.cops[0]?.wrecked, null, { timeout: 20000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SHOTS}chase-wreck.png` });
  check('a written-off police car pays', await page.evaluate(() => window.ppd.sim.trickCoins > 0));
  check('desktop console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** The police sign keeps clear of everything else. */
async function sizes() {
  const { ctx, page } = await open({ viewport: { width: 844, height: 390 } }, '?debug&seed=2&play&chase');
  const bad = [];
  await page.evaluate(() => { window.ppd.sim.stunts.combo = 0; });
  for (const nitro of [false, true]) for (const [width, height] of [[568, 320], [667, 375], [844, 390], [600, 500], [562, 700], [780, 650], [1280, 720], [400, 820], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const hits = await page.evaluate((n) => {
      const q = (s) => document.querySelector(s);
      q('.nitro-button').hidden = !n;
      const a = q('.wanted').getBoundingClientRect();
      return ['.nitro-button', '.combo', '.pedal.brake', '.hud-speed', '.odometer', '.hud-right'].filter((s) => { const o = q(s).getBoundingClientRect(); return o.width && a.left < o.right && o.left < a.right && a.top < o.bottom && o.top < a.bottom; });
    }, nitro);
    if (hits.length) bad.push(`${width}x${height}${nitro ? ' nitro' : ''}: ${hits}`);
  }
  check('the police sign overlaps nothing at 9 sizes', bad.length === 0, bad.join('; '));
  await ctx.close();
}

try { await Promise.all([phone(), desktop(), sizes()]); } catch (e) { check('ran to the end', false, String(e)); }
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

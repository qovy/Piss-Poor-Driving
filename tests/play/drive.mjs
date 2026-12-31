// Plays the production build in a local headless browser. Run `npm run build` first.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { openPage } from './menu.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');

const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
const url = `http://localhost:4179${server.config.base}?debug&play&seed=3`;
const browser = await chromium.launch();
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${info}`); };
const state = (page) => page.evaluate(() => {
  const s = window.ppd.sim, c = s.car;
  return { x: c.position.x, d: s.distance, v: c.velocity.x, angle: c.angle, air: c.airTime, state: s.state, bodies: s.world.getBodyCount(), seed: s.seed };
});
/** Waits in game time, so a slow machine drawing in software gets a fair test. */
async function until(page, fn, ms) {
  const wall = Date.now() + 60000;
  const now = () => page.evaluate(() => window.ppd.sim.time * 1000);
  const start = await now();
  for (;;) { const s = await state(page); if (fn(s) || await now() - start > ms || Date.now() > wall) return s; await page.waitForTimeout(40); }
}
async function open(options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    // Headless driver notice caused by taking screenshots, not by the game.
    if (m.text().includes('GPU stall due to ReadPixels')) return;
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));
  await page.goto(url);
  await page.waitForFunction(() => window.ppd?.sim);
  return { ctx, page, errors };
}

async function desktop() {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}desktop-start.png` });
  await page.keyboard.down('ArrowRight');
  const fast = await until(page, (s) => s.x > 25, 15000);
  await page.screenshot({ path: `${SHOTS}desktop-drive.png` });
  check('right arrow drives forward', fast.x > 25, `x=${fast.x.toFixed(1)}`);
  const air = await until(page, (s) => s.air > 0.15 || s.state === 'crashed', 25000);
  await page.screenshot({ path: `${SHOTS}desktop-air.png` });
  check('gets airborne', air.air > 0.15, JSON.stringify(air));
  // Holding gas over hills must eventually end in a crash. A huge tank, as running dry would end it first.
  await page.evaluate(() => { const { fuel, tuning } = window.ppd.sim; tuning.fuel.capacity = fuel.level = 1e4; });
  const crash = await until(page, (s) => s.state === 'crashed', 45000);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}ragdoll-1.png` });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}desktop-crash.png` });
  await page.keyboard.up('ArrowRight');
  check('holding gas forever crashes', crash.state === 'crashed', `at ${crash.d.toFixed(0)} m`);
  await page.waitForSelector('.over:not([hidden])');
  await page.screenshot({ path: `${SHOTS}desktop-notice.png` });
  check('old chunks removed', crash.bodies <= 140, `bodies=${crash.bodies}`);
  await page.waitForTimeout(100);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')));
  check('run is saved', saved.maps.country === Math.floor(crash.d) && saved.coins > 0, JSON.stringify(saved));
  const joke = await page.locator('.joke').innerText();
  check('one-liner shown', joke.length > 10, joke);
  await page.keyboard.press('Enter');
  const again = await state(page);
  check('Enter restarts at once', again.state === 'driving' && again.d < 2 && again.seed !== crash.seed);
  await page.keyboard.down('KeyA');
  const back = await until(page, (s) => s.v < -1.5, 4000);
  await page.keyboard.up('KeyA');
  check('A reverses', back.v < -1.5, `v=${back.v.toFixed(1)}`);
  await page.reload();
  await page.waitForFunction(() => window.ppd?.sim);
  await page.waitForTimeout(300);
  check('progress survives a reload', await page.locator('.hud-distance span').innerText() === `Best ${saved.maps.country} m`);
  // Debug panel changes physics live.
  await page.click('.tune-toggle');
  await page.click('.debug summary:text("world")');
  const g = await page.evaluate(() => {
    const l = [...document.querySelectorAll('.debug label')].find((n) => n.textContent.startsWith('gravity'));
    const i = l.querySelector('input'); i.value = '5'; i.dispatchEvent(new Event('input'));
    return window.ppd.sim.world.getGravity().y;
  });
  check('debug panel changes gravity live', g === -5, `g=${g}`);
  await page.screenshot({ path: `${SHOTS}desktop-debug.png` });
  await page.click('.debug button:text("Reset all")');
  check('reset restores gravity', await page.evaluate(() => window.ppd.sim.world.getGravity().y) === -12);
  check('desktop console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function fuel() {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await page.waitForTimeout(800);
  check('fuel waits for the first pedal', await page.evaluate(() => window.ppd.sim.fuel.share === 1));
  // Shorten the wait: leave a few drops, then drive for real.
  await page.evaluate(() => { window.ppd.sim.fuel.level = 6; });
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => window.ppd.sim.fuel.empty, null, { timeout: 45000 });
  await page.screenshot({ path: `${SHOTS}fuel-empty.png` });
  await page.keyboard.up('KeyD');
  const end = await until(page, (s) => s.state !== 'driving', 30000);
  check('running dry ends the run once stopped', end.state === 'stopped' && Math.abs(end.v) < 1, `${end.state} at ${end.d.toFixed(0)} m`);
  await page.waitForSelector('.over:not([hidden])');
  await page.screenshot({ path: `${SHOTS}fuel-over.png` });
  await page.click('.over .primary');
  const s2 = await state(page);
  check('Go again button restarts at once', s2.state === 'driving' && s2.d < 2 && !(await page.locator('.over').isVisible()));
  // Earn-and-buy, with the coins topped up to skip the grind.
  await page.evaluate(() => { const s = window.ppd; s.save.data.coins = 260; s.sim.fuel.level = 0.01; });
  await page.keyboard.down('KeyD');
  await page.waitForSelector('.over:not([hidden])', { timeout: 40000 });
  await page.keyboard.up('KeyD');
  await page.click('.over button:text("Garage")');
  await page.screenshot({ path: `${SHOTS}garage-before.png` });
  await openPage(page, 'upgrades');
  await page.click('[data-upgrade=engine] .buy');
  await page.click('[data-upgrade=engine] .buy');
  const bought = await page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')));
  check('buying upgrades spends coins and is saved', bought.cars.banger.engine === 2 && bought.coins < 130, JSON.stringify(bought));
  check('cannot buy what you cannot afford', await page.locator('[data-upgrade=engine] .buy').isDisabled());
  await page.screenshot({ path: `${SHOTS}garage.png` });
  await page.click('.garage footer .primary:not(.unlock)');
  const torque = await page.evaluate(() => window.ppd.sim.tuning.engine.torque);
  check('the next run uses the upgrade', torque > 500, `torque ${torque.toFixed(0)}`);
  check('fuel console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function phone() {
  const { ctx, page, errors } = await open({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  const mid = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const gas = { ...(await mid('.pedal.gas')), id: 1 }, brake = { ...(await mid('.pedal.brake')), id: 2 };
  const pressed = () => page.evaluate(() => ({ g: window.ppd.controls.gas, b: window.ppd.controls.brake }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas] });
  const go = await until(page, (s) => s.x > 25, 15000);
  check('gas pedal drives', go.x > 25);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, brake] });
  let p = await pressed();
  await page.screenshot({ path: `${SHOTS}phone-both.png` });
  check('both pedals at once', p.g && p.b, JSON.stringify(p));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [gas] });
  p = await pressed();
  check('lifting gas keeps brake', !p.g && p.b, JSON.stringify(p));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  p = await pressed();
  check('all released', !p.g && !p.b);
  // DevTools lists the lifted fingers in touchEnd.
  // A finger that slides off the pedal, then lifts, must not leave it stuck.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...gas, x: 400, y: 100 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  p = await pressed();
  check('slide off and lift releases', !p.g);
  check('page did not scroll or zoom', await page.evaluate(() => scrollY === 0 && visualViewport.scale === 1));
  await page.evaluate(() => { window.ppd.save.data.coins = 1234; window.ppd.garage.open(); });
  await page.screenshot({ path: `${SHOTS}phone-garage.png` });
  await openPage(page, 'upgrades');
  await page.tap('[data-upgrade=tank] .buy');
  check('garage works by touch', await page.evaluate(() => window.ppd.save.data.cars.banger.tank === 1));
  check('garage fits the phone', await page.evaluate(() => { const c = document.querySelector('.upgrades:not([hidden]), .picks:not([hidden])'); return c.scrollHeight <= c.clientHeight + 1; }));
  // Unlock a car and a map by touch, then drive them.
  await openPage(page, 'cars');
  check('cannot unlock what you cannot afford', await page.locator('[data-pick=car-icecream] .buy').isDisabled());
  await page.tap('[data-pick=car-icecream] .face');
  check('a locked car can be looked at without buying it', await page.locator('.nameplate h2').textContent() === 'The Meltdown' && await page.evaluate(() => window.ppd.save.data.car === 'banger' && !window.ppd.save.data.cars.icecream));
  check('and driving off gives way to buying it', await page.locator('.garage .unlock').isDisabled() && !await page.locator('.garage footer .primary:not(.unlock)').isVisible());
  await page.screenshot({ path: `${SHOTS}phone-look.png` });
  await page.evaluate(() => { window.ppd.save.data.coins = 9000; window.ppd.garage.open(); });
  await page.tap('[data-pick=car-bathtub] .buy');
  await page.screenshot({ path: `${SHOTS}phone-cars.png` });
  check('cars page scrolls to the last car', await page.evaluate(() => { const c = document.querySelector('.picks.cars'); c.scrollTop = 1e4; const a = c.lastElementChild.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.bottom <= b.bottom + 1 && c.scrollWidth <= c.clientWidth; }));
  await openPage(page, 'maps');
  await page.tap('[data-pick=map-snow] .buy');
  await page.screenshot({ path: `${SHOTS}phone-maps.png` });
  check('maps page scrolls to the last map', await page.evaluate(() => { const c = document.querySelector('.picks.maps'); c.scrollTop = 1e4; const a = c.lastElementChild.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.bottom <= b.bottom + 1 && c.scrollWidth <= c.clientWidth; }));
  const owned = await page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')));
  check('unlocking spends coins and is saved', owned.coins === 3000 && owned.car === 'bathtub' && owned.map === 'snow', JSON.stringify(owned));
  await page.tap('.garage footer .primary:not(.unlock)');
  await page.waitForFunction(() => window.ppd.ready);
  const ride = await page.evaluate(() => { const { wheels, terrain } = window.ppd.sim.tuning; return [wheels.radius, terrain.maxSlopeEnd]; });
  check('the next run uses the new car and map', ride[0] === 0.66 && ride[1] < 0.8, ride.join());
  const cost = await page.evaluate(() => {
    const s = window.ppd.sim; const t = performance.now();
    for (let i = 0; i < 1200; i++) s.step({ gas: false, brake: false });
    return (performance.now() - t) / 600;
  });
  check('physics cost per 60fps frame under 2 ms here', cost < 2, `${cost.toFixed(3)} ms`);
  check('phone console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

try { await Promise.all([desktop(), phone(), fuel()]); } finally { await browser.close(); await server.close(); }
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);

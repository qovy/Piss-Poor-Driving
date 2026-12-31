// Nitro, trick chains, jobs and medals, played by touch and by keyboard in the built game.
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { bot } from './bot.mjs';
import { openPage } from './menu.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
const server = await preview({ preview: { port: 4191, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${info}`); };
const url = `http://localhost:4191${server.config.base}?debug&play&seed=5`;
async function open(options) {
  const ctx = await browser.newContext(options), page = await ctx.newPage(), errors = [];
  page.on('console', (m) => { if (!m.text().includes('GPU stall') && ['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(bot);
  await page.goto(url);
  await page.waitForFunction(() => window.ppd?.sim && window.ppd.ready);
  return { ctx, page, errors };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')));

async function phone() {
  const { ctx, page, errors } = await open({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await page.evaluate(() => { const s = window.ppd; s.save.data.boosts.banger.nitro = 3; s.sim.fuel.started = true; s.restart(false); });
  await page.waitForFunction(() => window.ppd.ready && window.ppd.sim.nitroLevel === 3);
  await page.waitForSelector('.nitro-button:not(.jump-button):not([hidden])');
  const cdp = await ctx.newCDPSession(page);
  const mid = async (sel, id) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }; };
  const gas = await mid('.pedal.gas', 1), nitro = await mid('.nitro-button:not(.jump-button)', 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, nitro] });
  await page.waitForFunction(() => window.ppd.sim.nitroActive && window.ppd.sim.nitroCharge < 0.9, null, { timeout: 20000 });
  await page.screenshot({ path: `${SHOTS}nitro-phone.png` });
  check('nitro burns with the gas held', await page.locator('.nitro-button:not(.jump-button).active').count() === 1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('phone console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function desktop() {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  // Really driven, so that jobs, tricks and coins come from play.
  await page.evaluate(() => { const s = window.ppd, f = () => { if (s.sim.state !== 'driving' || s.sim.distance > 170) { s.controls.touch.gas = s.controls.touch.brake = false; return; } Object.assign(s.controls.touch, ppdBot.botControls(s.sim)); requestAnimationFrame(f); }; f(); });
  await page.waitForFunction(() => window.ppd.sim.distance > 160 || window.ppd.sim.state !== 'driving', null, { timeout: 60000 });
  await page.screenshot({ path: `${SHOTS}job-desktop.png` });
  let save = await saved(page);
  const job = save.jobs.active.find((j) => j.kind === 'distance');
  check('driving far enough finishes a job, pays and is saved', job?.have >= 150 && save.coins >= 100, JSON.stringify(save.jobs));
  // A medal, once and never again.
  const medal = () => page.evaluate(() => { const g = window.ppd; g.sim.distance = 505; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(g.bonuses)))); });
  const before = await page.evaluate(() => window.ppd.bonuses), after = await medal();
  check('500 m earns a medal', after - before >= 200, `${before} to ${after}`);
  // A chain of tricks shows its multiplier.
  await page.evaluate(() => { const { stunts } = window.ppd.sim; stunts.combo = 3; stunts.left = 5; });
  await page.waitForSelector('.combo.on');
  check('the chain is shown', (await page.locator('.combo b').innerText()) === '×3');
  await page.keyboard.press('Escape');
  check('the pause card lists three jobs', await page.locator('.pause .job').count() === 3);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.ppd.sim.headHit = true; });
  await page.waitForSelector('.over:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${SHOTS}report-jobs.png` });
  check('the report leads with the distance', (await page.locator('.far b').innerText()).replace(/\D/g, '') === String(await page.evaluate(() => Math.floor(window.ppd.sim.distance))));
  save = await saved(page);
  const total = Number((await page.locator('.total').innerText()).replace(/\D/g, ''));
  check('the report adds up to what was saved', total > 0 && total === save.coins, `${total} and ${save.coins}`);
  check('the finished job is ticked off', await page.locator('.over .job.done').count() >= 1);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.ppd.sim.distance < 5);
  check('a new job takes its place', !(await saved(page)).jobs.active.some((j) => j.kind === 'distance') || (await page.evaluate(() => window.ppd.jobs.views.every((j) => !j.done))));
  check('no second medal for the same distance', await medal() === 0);
  await page.evaluate(() => window.ppd.garage.open());
  await openPage(page, 'maps');
  check('the map shows its medal', await page.locator('[data-pick=map-country] .medals .bronze').count() === 1);
  await openPage(page, 'jobs');
  check('the garage lists three jobs', await page.locator('.jobs .job').count() === 3);
  // Coming in from the report's savings card, buying, and finding the way back out.
  await page.keyboard.press('Escape');
  check('Escape closes the page', !await page.locator('.garage .card').isVisible() && await page.locator('.garage').isVisible());
  check('one car needs no arrows', await page.locator('.swap:visible').count() === 0);
  await page.evaluate(() => { window.ppd.save.data.coins = 1500; });
  await page.click('.garage footer .primary:not(.unlock)');
  await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible);
  check('the bar counts down to the next medal', /to silver/.test(await page.locator('.journey').innerText()));
  await page.evaluate(() => { window.ppd.sim.headHit = true; });
  await page.waitForSelector('.over:not([hidden])', { timeout: 20000 });
  await page.click('.over .goal');
  const wanted = await page.locator('.looking').getAttribute('data-pick');
  check('the savings card opens the thing it shows', wanted !== null && await page.locator('.garage .unlock').isEnabled(), wanted);
  await page.evaluate(() => { window.ppd.save.data.coins = 5000; window.ppd.garage.offer('cars', 'trolley'); });
  await page.click('.garage .unlock');
  check('unlocking works from there', await page.evaluate(() => window.ppd.save.data.car === 'trolley' && window.ppd.save.data.coins === 3800));
  await page.click('.shut');
  await page.click('.swap.next');
  check('the arrows change car', await page.evaluate(() => window.ppd.save.data.car === 'banger' && JSON.parse(localStorage.getItem('piss-poor-driving.save')).car === 'banger'));
  check('desktop console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** The nitro button and the chain keep clear of everything else, at any size. */
async function sizes() {
  const { ctx, page } = await open({ viewport: { width: 844, height: 390 } });
  await page.evaluate(() => { document.querySelector('.nitro-button:not(.jump-button)').hidden = false; });
  const bad = [];
  for (const [width, height] of [[568, 320], [667, 375], [844, 390], [932, 430], [600, 500], [562, 700], [700, 510], [780, 650], [1280, 720], [1920, 1080], [400, 820], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const hits = await page.evaluate(() => {
      document.querySelector('.nitro-button:not(.jump-button)').hidden = false;
      const all = ['.nitro-button:not(.jump-button)', '.combo', '.journey', '.pedal.brake', '.pedal.gas', '.hud-speed', '.hud-fuel', '.odometer', '.hud-right'].map((q) => [q, document.querySelector(q).getBoundingClientRect()]);
      return all.slice(0, 3).flatMap(([q, a], i) => all.slice(i + 1).filter(([, o]) => a.left < o.right && o.left < a.right && a.top < o.bottom && o.top < a.bottom).map(([w]) => `${q} on ${w}`));
    });
    if (hits.length) bad.push(`${width}x${height}: ${hits}`);
  }
  check('nitro, chain and medal bar overlap nothing at 12 sizes', bad.length === 0, bad.join('; '));
  await ctx.close();
}

try { await Promise.all([phone(), desktop(), sizes()]); } catch (e) { failed++; console.log('FAIL', String(e)); } finally { await browser.close(); await server.close(); }
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);

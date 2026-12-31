// Crates, gadgets, trophies, the daily dare and the ghost in a real browser. Usage: npm run build, then node tests/play/loot.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { openPage } from './menu.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname, KEY = 'piss-poor-driving.save';
mkdirSync(SHOTS, { recursive: true });
const server = await preview({ preview: { port: 4197, strictPort: true }, logLevel: 'error' });
const url = `http://localhost:4197${server.config.base}`;
const browser = await chromium.launch();
let failed = false;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) failed = true; };
const LEVELS = { engine: 2, suspension: 1, tyres: 2, tank: 1 };
const CARS = 'banger trolley bathtub roadster icecream shark evader truck van bubble frank skipper mortgage flightrisk hotrod jet monster armoured rocket golden'.split(' ');
const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };

async function open(options, query, save, when) {
  const ctx = await browser.newContext(options), page = await ctx.newPage(), errors = [];
  if (when) await page.clock.setFixedTime(when);
  if (save) await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify({ version: 3, car: 'evader', map: 'country', cars: { banger: LEVELS, evader: LEVELS }, maps: { country: 20 }, crates: {}, ...save })]);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + query);
  await page.waitForFunction(() => window.ppd?.ready, null, { timeout: 30000 });
  return { ctx, page, errors, shot: (n) => page.screenshot({ path: `${SHOTS}loot-${n}.png` }), saved: () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY) };
}
const wrecked = (page) => page.waitForSelector('.over:not([hidden])', { timeout: 45000 }).then(() => page.waitForTimeout(700));

/** Something legendary: the hole, the bang and the prize, seen through once and skipped once. Then without any of it. */
async function show() {
  const { ctx, page, errors, shot } = await open(PHONE, '?debug&seed=3', { crates: { lost: 9 } });
  await openPage(page, 'crates');
  await page.evaluate(() => { Math.random = () => 0.9999; });
  await page.tap('[data-crate=lost] .buy');
  await page.waitForSelector('.opening.doom.legendary .rift:not([hidden])', { timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot('hole');
  await page.waitForSelector('.hero.legendary:not([hidden])', { timeout: 40000 });
  await page.waitForTimeout(900);
  await shot('hero');
  await page.waitForSelector('.opening .buttons:not(.later)', { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('.rift').hidden, null, { timeout: 8000 });
  check('everything swallowed is put back', await page.evaluate(() => document.querySelectorAll('.debris img').length === 0 && document.querySelector('.opening').style.translate === '' && document.querySelector('.crates .crate').getAnimations().length === 0));
  await page.tap('.opening .primary');
  await page.waitForSelector('.opening.doom', { timeout: 15000 });
  const from = Date.now();
  await page.touchscreen.tap(60, 200);
  await page.waitForSelector('.hero:not([hidden])', { timeout: 8000 });
  await page.touchscreen.tap(60, 200);
  await page.waitForSelector('.opening .buttons:not(.later)', { timeout: 8000 });
  check('two taps skip all of it', Date.now() - from < 5000, `${Date.now() - from} ms`);
  await page.tap('.opening .big:not(.primary)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.tap('[data-crate=lost] .buy');
  await page.waitForSelector('.opening .buttons:not(.later)', { timeout: 3000 });
  check('people who want less motion get no black hole', await page.evaluate(() => document.querySelector('.rift').hidden && document.querySelectorAll('.thing.legendary').length === 1));
  check('the show console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** A new player's free crate, a bought one, fitting what was in it, and a trophy. */
async function shop() {
  const { ctx, page, errors, shot, saved } = await open(PHONE, '?debug&seed=3');
  await openPage(page, 'crates');
  check('a new player has a crate waiting', await page.locator('[data-crate=lost] .buy').innerText() === 'Open it');
  check('dear crates cannot be bought without coins', await page.locator('[data-crate=auction] .buy').isDisabled());
  await shot('crates');
  await page.tap('[data-crate=lost] .buy');
  await page.waitForSelector('.opening .buttons:not(.later)', { timeout: 60000 });
  await shot('opened');
  check('one thing comes out', await page.locator('.opening .thing').count() === 1);
  check('a gadget says which car it is for', await page.locator('.opening .thing').evaluateAll((all) => all.every((t) => !!t.querySelector('.owner') || /car/i.test(t.textContent))));
  check('nothing was charged for it', (await saved()).coins === 0 && !(await saved()).crates.lost);
  check('another cannot be opened without coins', !(await page.locator('.opening .primary').isVisible()));
  await page.tap('.opening .big:not(.primary)');
  await page.evaluate(() => { const d = window.ppd.save.data; d.coins = 60100; d.gizmos = { [d.car]: { magnet: 1, glider: 1, boing: 1, goose: 1 } }; d.trophies.tally.wrecks = 1; });
  await openPage(page, 'jobs');
  await openPage(page, 'crates');
  await page.tap('[data-crate=auction] .buy');
  await page.waitForSelector('.opening .buttons:not(.later)', { timeout: 60000 });
  await shot('auction');
  check('three things come out of the dear one', await page.locator('.opening .thing').count() === 3);
  const after = await saved();
  check('it cost what it said, less spares', after.coins >= 100 && after.coins < 60100, after.coins);
  await page.tap('.opening .big:not(.primary)');
  await page.evaluate(() => { window.ppd.save.data.fitted = {}; }); // New finds go straight on while there is room.
  await openPage(page, 'upgrades');
  await page.tap('[data-subtab=gizmos]');
  for (const g of ['magnet', 'glider', 'boing', 'goose']) await page.tap(`[data-gizmo=${g}]`);
  check('three gadgets fit and no more', (await saved()).fitted.banger.join() === 'magnet,glider,boing', (await saved()).fitted);
  await page.tap('[data-gizmo=magnet]');
  await page.tap('[data-gizmo=goose]');
  check('one can be swapped for another', (await saved()).fitted.banger.join() === 'glider,boing,goose');
  await shot('gadgets');
  await openPage(page, 'jobs');
  await page.tap('[data-subtab=trophies]');
  await shot('trophies');
  const before = (await saved()).coins;
  await page.locator('.trophy.ready .buy').first().tap();
  check('a trophy pays once', (await saved()).coins > before && (await saved()).trophies.got.length === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await shot('home');
  check('the garage console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** The jump button by touch, then the same road again with the ghost. */
async function road() {
  const { ctx, page, errors, shot, saved } = await open(PHONE, '?debug&seed=3&play', { gizmos: { boing: 7, goose: 11, balloons: 2 }, fitted: ['boing', 'goose', 'balloons'] });
  await page.waitForTimeout(700);
  const ground = await page.evaluate(() => window.ppd.sim.car.position.y);
  await page.locator('.jump-button').dispatchEvent('pointerdown');
  await page.waitForFunction((y) => window.ppd.sim.car.position.y > y + 0.7, ground, { timeout: 8000 });
  await shot('jump');
  await page.locator('.jump-button').dispatchEvent('pointerup');
  check('the boing button jumps', true);
  await page.keyboard.down('ArrowRight');
  await wrecked(page);
  await page.keyboard.up('ArrowRight');
  await shot('report');
  check('the crash is photographed', await page.locator('.evidence:not([hidden]) img').count() === 1);
  check('the wreck is counted', (await saved()).trophies.tally.wrecks === 1);
  await page.tap('.over .same');
  await page.waitForFunction(() => window.ppd.ready && window.ppd.sim.state === 'driving' && window.ppd.sim.distance < 1);
  check('the same road, with company', await page.evaluate(() => window.ppd.sim.seed === 3 && !!window.ppd.ghost));
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.ppd.sim.distance > 8, null, { timeout: 20000 });
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400);
  await shot('ghost');
  check('the ghost can be seen', await page.evaluate(() => window.ppd.ghost.art.visible && window.ppd.ghost.art.alpha > 0.2));
  check('the road console is clean', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/** A dare in the dark: borrowed car, its own best, prizes, and one crash undone. */
async function dare(when, name, options) {
  const { ctx, page, errors, shot, saved } = await open(options, '?debug', { cars: Object.fromEntries(CARS.map((c) => [c, LEVELS])), gizmos: Object.fromEntries(CARS.map((c) => [c, { undo: 1 }])), fitted: Object.fromEntries(CARS.map((c) => [c, ['undo']])) }, when);
  await page.click('.today');
  await page.waitForTimeout(300);
  await shot(`${name}-page`);
  await page.click('.garage footer .primary:not(.unlock)');
  await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible && window.ppd.ride.dare, null, { timeout: 30000 });
  const lent = await page.evaluate(() => { const { ride, sim, save } = window.ppd; return { seed: sim.seed === ride.dare.seed, car: ride.car, map: ride.map, own: save.data.car, twist: ride.dare.twist, night: !!window.ppd.night }; });
  check(`${name}: the lent car on today's road`, lent.seed && lent.own === 'evader' && lent.night === (lent.twist === 'dark'), JSON.stringify(lent));
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.ppd.sim.distance > 12, null, { timeout: 25000 });
  await page.keyboard.up('ArrowRight');
  await shot(`${name}-road`);
  // Dropped on its roof: the button takes it back.
  await page.evaluate(() => { const { car } = window.ppd.sim, { x, y } = car.position; car.place(x, y + 1.5, Math.PI); });
  await page.waitForFunction(() => window.ppd.sim.gizmos.undos === 0, null, { timeout: 15000 });
  check(`${name}: a crash is undone`, await page.evaluate(() => window.ppd.sim.state === 'driving'));
  // Set down past the third prize.
  await page.evaluate(() => { const { sim } = window.ppd, x = sim.car.position.x + 260; sim.car.place(x, sim.terrain.surfaceAt(x) + 1.2, 0); });
  await page.waitForFunction(() => window.ppd.save.data.dare.best >= 250, null, { timeout: 15000 });
  await page.evaluate(() => { const { car } = window.ppd.sim, { x, y } = car.position; car.place(x, y + 1.5, Math.PI); });
  await wrecked(page);
  await shot(`${name}-report`);
  const s = await saved();
  check(`${name}: the third prize is paid`, s.dare.best >= 250 && s.dare.streak === 1 && s.coins >= 500, JSON.stringify(s.dare));
  check(`${name}: the player's own bests are left alone`, s.maps.country === 20);
  check(`${name}: no "Same road", it always is`, !(await page.locator('.over .same').isVisible()));
  check(`${name}: console is clean`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

const parts = [shop, show, road, () => dare(new Date(2027, 0, 19), 'dark', PHONE), () => dare(new Date(2027, 0, 4), 'rocket', { viewport: { width: 1280, height: 720 } })];
await Promise.all(parts.map((p) => p().catch((e) => check('finished', false, String(e)))));
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

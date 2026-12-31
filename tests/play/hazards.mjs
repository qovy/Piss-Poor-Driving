// Drives past one of every hazard on each map, takes pictures, and tries the garage and pause screens.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { bot } from './bot.mjs';
import { openPage } from './menu.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = await preview({ preview: { port: 4185 }, logLevel: 'error' });
const at = `http://localhost:${server.httpServer.address().port}${server.config.base}`;
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); };
async function open(address, size, save) {
  const page = await browser.newPage(size);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels')) errors.push(m.text()); });
  await page.addInitScript(bot);
  if (save) await page.addInitScript((s) => { localStorage.setItem('piss-poor-driving.save', s); }, JSON.stringify(save));
  await page.goto(at + address);
  await page.waitForFunction(() => window.ppd?.ready, null, { timeout: 30000 });
  return { page, errors };
}
const desktop = { viewport: { width: 1280, height: 720 } }, phone = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 };

async function tour(map, size, seed) {
  const { page, errors } = await open(`?debug&play&seed=${seed}`, size, { v: 2, coins: 9999, car: 'banger', map, cars: { banger: { engine: 0, suspension: 0, tyres: 0, tank: 0 } }, maps: { country: 0, [map]: 0 } });
  const expected = await page.evaluate(() => [...new Set(window.ppd.sim.terrain.hazards.between(0, 800).map(h => h.section?.name ?? h.kind))]);
  const seen = new Set();
  for (let i = 0; i < 40 && seen.size < expected.length; i++) {
    // Skips ahead at full physics quality, then lets the game draw where the car ended up.
    const kind = await page.evaluate((known) => {
      const { sim } = window.ppd, { hazards } = sim.terrain, x = sim.car.position.x;
      const next = hazards.between(x + 1, x + 900).find((h) => !known.includes(h.section?.name ?? h.kind) && h.from > x + 1);
      const target = (next.from + next.to) / 2 - 1;
      for (let n = 0; n < 60000 && sim.state === 'driving' && sim.car.position.x < target; n++) { sim.fuel.level = sim.tuning.fuel.capacity; sim.step(ppdBot.botControls(sim)); }
      return sim.state === 'driving' ? (next.section?.name ?? next.kind) : `lost at ${next.kind}`;
    }, [...seen]);
    if (kind.startsWith('lost')) { check(`${map}: careful driver survives`, false, kind); break; }
    seen.add(kind);
    await page.waitForTimeout(160);
    await page.screenshot({ path: `${SHOTS}hazard-${map}-${kind}.png` });
  }
  check(`${map}: every hazard met`, expected.length > 0 && expected.every(k => seen.has(k)), [...seen].join(' '));
  check(`${map}: console is clean`, errors.length === 0, errors.join(' | '));
  await page.close();
}

async function screens(name, size) {
  const { page, errors } = await open('?debug&seed=3', size, { v: 2, coins: 2500, car: 'banger', map: 'country', cars: { banger: { engine: 3, suspension: 1, tyres: 2, tank: 0 } }, maps: { country: 412 } });
  check(`${name}: opens in the garage`, await page.locator('.garage').isVisible());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}home-${name}.png` });
  for (const tab of ['cars', 'maps']) { await openPage(page, tab); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}home-${name}-${tab}.png` }); }
  await page.click('.garage footer .primary:not(.unlock)');
  await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible);
  await page.evaluate(() => { const s = window.ppd.sim; for (let n = 0; n < 1500; n++) s.step(ppdBot.botControls(s)); });
  await page.waitForTimeout(300);
  await page.click('.pause-button');
  const t0 = await page.evaluate(() => window.ppd.sim.time);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}pause-${name}.png` });
  check(`${name}: pause stops the game`, await page.evaluate(() => window.ppd.sim.time) === t0);
  await page.keyboard.press('Escape');
  await page.waitForFunction((t) => window.ppd.sim.time > t, t0, { timeout: 10000 });
  check(`${name}: Escape carries on`, !await page.locator('.pause').isVisible());
  await page.evaluate(() => { window.ppd.sim.headHit = true; });
  await page.waitForSelector('.over:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}report-${name}.png` });
  await page.click('.over button:text("Garage")');
  check(`${name}: report leads back to the garage`, await page.locator('.garage').isVisible() && !await page.locator('.over').isVisible());
  // The car's canvas has empty margins that may reach past the edge.
  const cut = await page.evaluate(() => [...document.querySelectorAll('.garage *')].filter((n) => { const b = n.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1) && !n.closest('.upgrades, .picks, .ride'); }).length);
  const clash = await page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(), f = b('.hud-fuel'), hit = (o) => f.left < o.right && o.left < f.right && f.top < o.bottom && o.top < f.bottom; return ['.odometer', '.hud-right', '.hud-distance span'].some((q) => hit(b(q))) || ['.pedal.gas', '.pedal.brake'].some((q) => { const d = b('.hud-dash'), o = b(q); return d.left < o.right && o.left < d.right && d.top < o.bottom && o.top < d.bottom; }); });
  check(`${name}: dials do not overlap anything, pedals included`, !clash);
  check(`${name}: nothing hangs off the screen`, cut === 0);
  check(`${name}: console is clean`, errors.length === 0, errors.join(' | '));
  await page.close();
}
const parts = { canyon: () => tour('canyon', phone, 3), bog: () => tour('bog', phone, 3), aurora: () => tour('aurora', phone, 3), country: () => tour('country', desktop, 3), snow: () => tour('snow', phone, 4), moon: () => tour('moon', desktop, 6), desert: () => tour('desert', desktop, 5), volcano: () => tour('volcano', phone, 7), rooftops: () => tour('rooftops', phone, 3), seabed: () => tour('seabed', desktop, 3), kitchen: () => tour('kitchen', phone, 4), funfair: () => tour('funfair', desktop, 3), desktop: () => screens('desktop', desktop), phone: () => screens('phone', phone), narrow: () => screens('narrow', { viewport: { width: 400, height: 820 } }), small: () => screens('small', { viewport: { width: 600, height: 500 } }), upright: () => screens('upright', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }) };
const asked = process.argv.slice(2);
await Promise.all(Object.entries(parts).filter(([n]) => !asked.length || asked.includes(n)).map(([, run]) => run()));
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);

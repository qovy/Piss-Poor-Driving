// Buy, customise, reload and drive every new model via the phone UI.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { openPage } from './menu.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const server = await preview({ preview: { port: 4194, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const shots = new URL('./shots/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const url = `http://localhost:4194${server.config.base}?debug&seed=3`;
  for (const [i, car] of ['truck','van','bubble','frank','skipper','mortgage','flightrisk','hotrod','jet','monster','armoured','rocket','golden'].entries()) {
    await page.goto(url);
    await page.waitForFunction(() => window.ppd?.ready);
    // Exactly the price in hand, so buying has to leave nothing.
    const price = await page.evaluate(c => { const cost = Number(document.querySelector(`[data-pick=car-${c}] .buy`).textContent.replaceAll(',', '')); window.ppd.save.data.coins = cost; window.ppd.garage.open(); return cost; }, car);
    assert.ok(price > 0);
    await openPage(page, 'cars');
    await page.tap(`[data-pick=car-${car}] .buy`);
    await page.waitForFunction(c => document.querySelector('.ride').dataset.shown?.startsWith(c+' '), car);
    assert.equal(await page.evaluate(() => window.ppd.save.data.coins), 0);
    await openPage(page, 'customise');
    for (const [key, choice] of Object.entries({
      wheel: ['alloy','neon','steel','dish','stock'][i%5], tyre: ['chunky','snow','slick','rally','snow'][i%5],
      bumper: ['bull','chrome','plough'][i%3], spoiler: ['big','ducktail','wing'][i%3],
    })) {
      await page.tap(`[data-cust=${key}s]`);
      await page.tap(`[data-${key}=${choice}]`);
    }
    await page.tap('[data-cust=decals]');
    if (i === 3) {
      await page.tap('[data-draw=open]');
      const r = await page.locator('.draw-area').boundingBox();
      await page.mouse.move(r.x+r.width*.1, r.y+r.height*.8);
      await page.mouse.down();
      for (const [x,y] of [[.3,.2],[.5,.8],[.7,.2],[.9,.8]]) await page.mouse.move(r.x+r.width*x,r.y+r.height*y,{steps:8});
      await page.mouse.up();
      await page.tap('[data-draw-act=save]');
    } else await page.tap('[data-decal=bolt]');
    await page.reload();
    await page.waitForFunction(c => window.ppd?.ready && document.querySelector('.ride').dataset.shown?.startsWith(c+' '), car);
    assert.equal(await page.evaluate(() => window.ppd.save.data.custom[window.ppd.save.data.car].decal), i===3 ? 'custom' : 'bolt');
    await page.waitForTimeout(400);
    await page.screenshot({path: shots+car+'-garage.png'});
    await page.tap('.garage footer .primary:not(.unlock)');
    await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible);
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => window.ppd.sim.distance > 2);
    await page.keyboard.up('ArrowRight');
    await page.screenshot({path: shots+car+'-road.png'});
    console.log('ok',car);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); await server.close(); }

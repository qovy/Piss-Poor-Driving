// Pictures: a failed download can be retried, and switching maps loads the new one and frees the old.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
const server = await preview({ preview: { port: 4184, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
const page = await context.newPage();
let bad = 0;
const check = (name, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name); };
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('**/art/country-sky.webp', (r) => r.abort());
await page.goto(`http://localhost:4184${server.config.base}?debug&play&seed=3`);
await page.waitForSelector('.loading button:not([hidden])');
check('a missing picture shows a message, not a broken game', await page.locator('.loading').isVisible());
await page.screenshot({ path: `${SHOTS}load-failed.png` });
await page.unroute('**/art/country-sky.webp');
await page.click('.loading button');
await page.waitForFunction(() => window.ppd.sim);
check('trying again starts the game', !await page.locator('.loading').isVisible());
const has = (k) => page.evaluate((key) => window.ppd.textures.exists(key), k);
for (const [map, old] of [['snow', 'country'], ['moon', 'snow'], ['desert', 'moon'], ['volcano', 'desert'], ['country', 'volcano']]) {
  await page.evaluate((m) => { const { data } = window.ppd.save; data.maps[m] ??= 0; data.map = m; window.ppd.restart(false); }, map);
  await page.waitForFunction(() => window.ppd.ready);
  await page.waitForTimeout(400);
  check(`${map}: loaded, ${old} freed`, await has(`${map}-ground`) && await has(`${map}-sky`) && !await has(`${old}-ground`) && !await has(`${old}-sky`) && !await has(`${old}-3`));
  await page.screenshot({ path: `${SHOTS}map-${map}.png` });
}
check('no page errors', errors.length === 0);
if (errors.length) console.log(errors);
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);

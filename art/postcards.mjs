// Stills of the open maps for the garage, taken in the built game. Run `npx vite build` first, and again afterwards.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { bot } from '../tests/play/bot.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
/** What to stop at, how far past its start in metres, and the road. */
const SCENES = { rooftops: ['gap', 3, 3], seabed: ['vent', 1, 4], kitchen: ['dominoes', -3, 3], funfair: ['loop', 9, 3] };
const wanted = process.argv.slice(2);
const server = await preview({ preview: { port: 4186 }, logLevel: 'error' }), browser = await chromium.launch();
await Promise.all(Object.entries(SCENES).filter(([m]) => !wanted.length || wanted.includes(m)).map(async ([map, [kind, past, seed]]) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(bot);
  await page.addInitScript((s) => { localStorage.setItem('piss-poor-driving.save', s); }, JSON.stringify({ v: 2, coins: 0, car: 'banger', map, cars: { banger: { engine: 0, suspension: 0, tyres: 0, tank: 0 } }, maps: { country: 0, [map]: 0 } }));
  await page.goto(`http://localhost:4186${server.config.base}?debug&play&seed=${seed}`);
  await page.waitForFunction(() => window.ppd?.ready, null, { timeout: 60000 });
  const ok = await page.evaluate(([k, p]) => {
    const { sim } = window.ppd, h = sim.terrain.hazards.between(0, 3000).find((x) => x.kind === k);
    for (let n = 0; n < 90000 && h && sim.state === 'driving' && sim.car.position.x < h.from + p; n++) { sim.fuel.level = sim.tuning.fuel.capacity; sim.step(window.ppdBot.botControls(sim)); }
    return !!h && sim.state === 'driving';
  }, [kind, past]);
  await page.addStyleTag({ content: '#ui, .hud, .pedal, .tune-toggle { visibility: hidden !important; }' });
  await page.waitForTimeout(900);
  const shot = (await page.screenshot({ type: 'png' })).toString('base64');
  const data = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement('canvas'); c.width = 640; c.height = 360;
    const p = c.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(img, 0, 0, 640, 360);
    return c.toDataURL('image/webp', 0.8).split(',')[1];
  }, shot);
  writeFileSync(new URL(`../public/art/card-${map}.webp`, import.meta.url), Buffer.from(data, 'base64'));
  console.log(ok ? 'ok  ' : 'FAIL', map);
  await page.close();
}));
await browser.close(); await server.close();

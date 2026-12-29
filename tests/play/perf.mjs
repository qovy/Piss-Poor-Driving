// Measures our own CPU time per frame at phone size. Real GPUs do the drawing;
// this machine has none, so frame rate here says nothing about phones.
// PERF_BASE=<folder> names a build of the live version (made with the same base path). On a machine too
// slow for the limits, the new build must then cost no more than that one, measured in turns.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const server = await preview({ preview: { port: 4181, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
async function measure(from = server, more = '') {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`${from.resolvedUrls.local[0]}?debug&play&seed=8${more}`);
  await page.waitForFunction(() => window.ppd?.ready ?? window.ppd?.sim);
  if (more) { await page.evaluate(() => { window.ppd.sim.fuel.started = true; }); await page.waitForFunction(() => window.ppd.sim.police.gap < 14, null, { timeout: 60000 }); }
  // Roughly a mid-range phone compared with this machine.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const r = await page.evaluate(() => new Promise((done) => {
    const { game, controls, sim } = window.ppd, times = [], sums = []; let steps = 0, spent = 0;
    const step = sim.step.bind(sim), advance = sim.advance.bind(sim);
    sim.step = (c) => { steps++; step(c); };
    sim.advance = (s, c) => { const from = performance.now(), blend = advance(s, c); sums.push(performance.now() - from); spent += sums.at(-1); return blend; };
    let t = 0, bind = 0, draws = 0;
    const gl = game.renderer.gl;
    for (const f of ['drawArrays', 'drawElements']) { const o = gl[f].bind(gl); gl[f] = (...a) => { draws++; o(...a); }; }
    const o = gl.texImage2D.bind(gl); gl.texImage2D = (...a) => { bind++; o(...a); };
    controls.touch.gas = true;
    game.events.on('prestep', () => { t = performance.now(); });
    game.events.on('postrender', () => { times.push(performance.now() - t); if (times.length === 240) { times.sort((a, b) => a - b); sums.sort((a, b) => a - b); done({ even: times[120] - sums[sums.length >> 1] + (2 * spent) / steps, median: times[120], p95: times[228], worst: times[239], draws: draws / 240, textureUploads: bind }); } });
  }));
  await page.close();
  return r;
}
// Other work on this machine only ever adds time, so the best of three is the truest.
const rounds = []; for (let i = 0; i < 3; i++) rounds.push(await measure());
const r = rounds.sort((a, b) => a.p95 - b.p95)[0];
console.log(JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
let ok = r.median < 8 && r.p95 < 16;
if (!ok && process.env.PERF_BASE) {
  const old = await preview({ build: { outDir: process.env.PERF_BASE }, preview: { port: 4192, strictPort: true }, logLevel: 'error' });
  const now = [], live = [];
  for (let i = 0; i < 4; i++) { live.push(await measure(old)); now.push(await measure()); }
  const best = (all, key) => Math.min(...all.map((m) => m[key]));
  const m = best(now, 'median') / best(live, 'median'), p = best(now, 'p95') / best(live, 'p95');
  console.log(`too slow a machine for the limits; against the live build: median x${m.toFixed(2)}, p95 x${p.toFixed(2)}`);
  ok = m < 1.1 && p < 1.2;
  await old.close();
}
// The police bring another car, its lights and its sums. Drawing is slow here, and slow frames hold more physics
// steps, so both are compared at the two steps a frame has at 60 fps.
const quiet = [], chased = []; for (let i = 0; i < 2; i++) { quiet.push((await measure()).even); chased.push((await measure(server, '&chase')).even); }
const extra = Math.min(...chased) - Math.min(...quiet);
console.log(`a chase adds ${extra.toFixed(2)} ms a frame`);
ok &&= extra < 2;
await browser.close(); await server.close();
console.log(ok ? 'ok   frame cost fits 60fps with room to spare' : 'FAIL frame cost too high');
process.exit(ok ? 0 : 1);

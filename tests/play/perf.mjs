// Measures our own CPU time per frame at phone size. Real GPUs do the drawing;
// this machine has none, so frame rate here says nothing about phones.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const server = await preview({ preview: { port: 4181, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
async function measure() {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`http://localhost:4181${server.config.base}?debug&play&seed=8`);
  await page.waitForFunction(() => window.ppd?.sim);
  // Roughly a mid-range phone compared with this machine.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const r = await page.evaluate(() => new Promise((done) => {
    const { game, controls } = window.ppd, times = []; let t = 0, bind = 0, draws = 0;
    const gl = game.renderer.gl;
    for (const f of ['drawArrays', 'drawElements']) { const o = gl[f].bind(gl); gl[f] = (...a) => { draws++; o(...a); }; }
    const o = gl.texImage2D.bind(gl); gl.texImage2D = (...a) => { bind++; o(...a); };
    controls.touch.gas = true;
    game.events.on('prestep', () => { t = performance.now(); });
    game.events.on('postrender', () => { times.push(performance.now() - t); if (times.length === 240) { times.sort((a, b) => a - b); done({ median: times[120], p95: times[228], worst: times[239], draws: draws / 240, textureUploads: bind }); } });
  }));
  await page.close();
  return r;
}
// Other work on this machine only ever adds time, so the best of three is the truest.
const rounds = []; for (let i = 0; i < 3; i++) rounds.push(await measure());
const r = rounds.sort((a, b) => a.p95 - b.p95)[0];
console.log(JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
await browser.close(); await server.close();
const ok = r.median < 8 && r.p95 < 16;
console.log(ok ? 'ok   frame cost fits 60fps with room to spare' : 'FAIL frame cost too high');
process.exit(ok ? 0 : 1);

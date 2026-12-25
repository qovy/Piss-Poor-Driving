// Checks the car and the road ahead stay on screen while driving at both sizes.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
const server = await preview({ preview: { port: 4180, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
let bad = 0;
await Promise.all([['desktop', 1280, 720], ['phone', 844, 390]].map(async ([name, width, height]) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:4180${server.config.base}?debug&seed=5`);
  await page.waitForFunction(() => window.ppd?.sim);
  const r = await page.evaluate(() => new Promise((done) => {
    const scene = window.ppd, cam = scene.cameras.main;
    // Drives like a sensible player, through the real controls object.
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const o = { n: 0, minX: 1, maxX: 0, minY: 1, maxY: 0, aheadMin: 1, aheadMax: 0, hiddenLanding: 0, tallest: 0 };
    const f = () => {
      const { car, terrain, state, distance } = scene.sim, p = car.position, t = scene.controls.touch;
      const slope = Math.atan(terrain.slopeAt(p.x + (car.airborne ? car.velocity.x * 0.35 : 0)));
      const err = wrap(slope - car.angle) - (car.airborne ? car.chassis.body.getAngularVelocity() * 0.35 : 0);
      t.gas = car.airborne ? err > 0.12 : err > -0.45; t.brake = car.airborne ? err < -0.12 : err < -0.8;
      const v = cam.worldView, sx = (p.x * 50 - v.x) / v.width, sy = (-p.y * 50 - v.y) / v.height;
      // About 0.8 s of road at the current speed must be visible, at any frame rate.
      const g = (-terrain.heightAt(p.x + 5 + 0.5 * Math.max(0, car.velocity.x)) * 50 - v.y) / v.height;
      const right = (p.x + 5 + 0.5 * car.velocity.x) * 50; if (right > v.right) o.hiddenLanding++;
      o.tallest = Math.max(o.tallest, v.height / 50);
      if (o.n++ > 5) {
        o.minX = Math.min(o.minX, sx); o.maxX = Math.max(o.maxX, sx); o.minY = Math.min(o.minY, sy); o.maxY = Math.max(o.maxY, sy);
        o.aheadMin = Math.min(o.aheadMin, g); o.aheadMax = Math.max(o.aheadMax, g); if (g > 1 || g < 0) o.hiddenLanding++;
      }
      if (distance > 450 || state === 'crashed' || o.n > 3000) { t.gas = t.brake = false; done({ ...o, state, distance }); } else requestAnimationFrame(f);
    };
    f();
  }));
  await page.screenshot({ path: `${SHOTS}view-${name}.png` });
  const ok = r.minX > 0.12 && r.maxX < 0.5 && r.minY > 0.08 && r.maxY < 0.9 && r.hiddenLanding === 0 && r.distance > 400;
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
}));
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);

// Draws the app icons from the game's own art. Run `npm run icons` after changing the car.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const server = await createServer({ server: { port: 4185 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:4185${server.config.base}icons/none.html`);
const icons = await page.evaluate(async (base) => {
  const { drawIcon } = await import(`${base}src/render/art/icon.ts`);
  // Maskable icons keep everything important inside the middle 80%.
  return [['icon-512', 512, 1], ['icon-192', 192, 1], ['apple-touch-icon', 180, 1], ['favicon', 48, 1.08], ['icon-maskable-512', 512, 0.74]]
    .map(([name, size, zoom]) => [name, drawIcon(size, zoom).toDataURL('image/png').split(',')[1]]);
}, server.config.base);
for (const [name, data] of icons) writeFileSync(new URL(`../public/icons/${name}.png`, import.meta.url), Buffer.from(data, 'base64'));
await browser.close();
await server.close();

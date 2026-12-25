// Builds the whole game into one HTML file for private playtesting.
// Usage: npm run playtest-page -- <output.html>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const out = process.argv[2];
if (!out) { console.error('Give an output path.'); process.exit(1); }
process.env.VITE_PLAYTEST = '1'; // Keeps the tuning panel in.
const result = await build({ base: './', logLevel: 'error', build: { write: false, assetsInlineLimit: 1e6 } });
const files = result.output;
const js = files.find((f) => f.type === 'chunk').code.replace(/<\/script/gi, '<\\/script');
const css = files.filter((f) => f.fileName.endsWith('.css')).map((f) => f.source).join('\n');
const folder = new URL('../public/art/', import.meta.url);
const art = Object.fromEntries(readdirSync(folder).map((f) => [f.replace('.webp', ''), `data:image/webp;base64,${readFileSync(new URL(f, folder)).toString('base64')}`]));
let html = files.find((f) => f.fileName === 'index.html').source;
const search = 'A 2.5D hill driving game. Drive over endless bumpy hills with gas and brake pedals or arrow keys, collect coins and fuel, and unlock upgrades, four cars and three maps. Includes a tuning panel of sliders for the physics.';
html = html
  .replace(/<script type="module"[^>]*src=[^>]*><\/script>/, '')
  .replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet"[^>]*>/, '')
  .replace('</title>', () => `</title>\n    <meta name="claude:search" content="${search}">`)
  .replace('</head>', () => `<style>${css}</style></head>`)
  .replace('</body>', () => `<script>globalThis.PPD_ART = ${JSON.stringify(art)}</script><script type="module">${js}</script></body>`);
writeFileSync(out, html);
console.log(`${out} ${(html.length / 1e6).toFixed(2)} MB`);

// The careful driver from the unit tests, bundled so a page can use it as `ppdBot`.
import { build } from 'vite';
const entry = new URL('../unit/bot.ts', import.meta.url).pathname;
const made = await build({ configFile: false, publicDir: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry, name: 'ppdBot', formats: ['iife'] } } });
// Page scripts run in a function, so put the name on the window.
export const bot = `${[made].flat()[0].output[0].code}\nwindow.ppdBot = ppdBot;`;

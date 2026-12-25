import { defineConfig } from 'vite';
import { offline } from './scripts/offline';

// GitHub Pages serves at /<repo>/, capitals included. The deploy workflow passes the real one in PPD_BASE.
const base = process.env.PPD_BASE ?? '/piss-poor-driving/';

export default defineConfig({
  base,
  plugins: [offline()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});

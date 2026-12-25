import { defineConfig } from 'vite';
import { offline } from './scripts/offline';

// Must match the GitHub repo name exactly (GitHub Pages serves at /<repo>/).
// PPD_BASE is only for local builds that are not served from Pages.
const base = process.env.PPD_BASE ?? '/piss-poor-driving/';

export default defineConfig({
  base,
  plugins: [offline()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});

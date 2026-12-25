import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Writes dist/sw.js, listing every built file. Any change gives a new version. */
export function offline(): Plugin {
  let out = '', write = true;
  return {
    name: 'offline', apply: 'build',
    configResolved(c) { out = join(c.root, c.build.outDir); write = c.build.write; },
    closeBundle() {
      if (!write) return;
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js')
        .map((f) => join(f.parentPath, f.name).slice(out.length + 1).replaceAll('\\', '/')).sort();
      const template = readFileSync(new URL('../src/pwa/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      // The page itself is stored under the folder address, as visitors open it.
      const list = files.map((f) => (f === 'index.html' ? '' : f));
      writeFileSync(join(out, 'sw.js'), template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)));
    },
  };
}

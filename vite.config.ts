import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';
import capacitor from './capacitor.config';

/** Schreibt sw.js mit der Liste aller gebauten Dateien, damit die App offline startet. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      // Die Fehlerseite braucht nur die Android-App.
      const publicFiles = readdirSync('public').filter((f) => f !== capacitor.server?.errorPath);
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles];
      const hash = createHash('sha256');
      for (const [name, part] of Object.entries(bundle)) hash.update(name).update(part.type === 'chunk' ? part.code : part.source);
      for (const name of publicFiles) hash.update(name).update(readFileSync(`public/${name}`));
      const source = readFileSync('src/sw.template.js', 'utf8')
        .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Relative Pfade: läuft auf jeder Adresse und später in Capacitor.
  base: './',
  build: { target: [`chrome${capacitor.android?.minWebViewVersion}`, 'firefox114', 'safari16.4'] },
  plugins: [svelte(), offline()],
});

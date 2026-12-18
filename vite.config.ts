/// <reference types="vitest/config" />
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

/**
 * Dieselbe Content-Security-Policy wie auf dem Server, direkt in der Seite. In der Android-App gibt es keinen
 * Server, der sie mitschickt. Gepflegt wird sie nur in deploy/headers.conf.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const header = /Content-Security-Policy "([^"]+)"/.exec(readFileSync('deploy/headers.conf', 'utf8'))?.[1];
      if (!header) throw new Error('Keine Content-Security-Policy in deploy/headers.conf gefunden');
      // frame-ancestors wirkt nur als Header.
      const content = header
        .split('; ')
        .filter((rule) => !rule.startsWith('frame-ancestors'))
        .join('; ');
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content }, injectTo: 'head-prepend' }];
    },
  };
}

export default defineConfig({
  // Relative Pfade: läuft auf jeder Adresse und später in Capacitor.
  base: './',
  build: { target: [`chrome${capacitor.android?.minWebViewVersion}`, 'firefox114', 'safari16.4'] },
  plugins: [svelte(), contentSecurityPolicy(), offline()],
  test: {
    // e2e/ läuft mit Playwright (Issue #84).
    include: ['src/**/*.test.ts'],
    coverage: {
      // Gemessen wird nur src/lib. App.svelte kommt dazu, wenn seine Logik dorthin umgezogen ist (Issue #67, #82).
      enabled: true,
      provider: 'v8',
      include: ['src/lib/**/*.ts'],
      exclude: ['src/lib/**/*.test.ts'],
      // coverage/coverage.txt landet in CI in der Zusammenfassung des Laufs.
      reporter: ['text-summary', 'text', ['text', { file: 'coverage.txt' }]],
      thresholds: { lines: 90, statements: 90, branches: 80 },
    },
  },
});

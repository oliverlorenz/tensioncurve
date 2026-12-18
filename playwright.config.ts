import { defineConfig, devices } from '@playwright/test';

const ci = process.env.CI !== undefined;

// Web-App im Handyformat gegen den gebauten Stand, mit Offline-Speicher (Issue #84).
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [['github'], ['list']] : 'list',
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4173', locale: 'de-DE', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !ci,
  },
});

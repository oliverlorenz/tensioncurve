import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oliverlorenz.tensioncurve',
  appName: 'Anspannung',
  webDir: 'dist',
  // Gilt auch als Ziel für den Build, siehe vite.config.ts.
  android: { minWebViewVersion: 111 },
  // Erscheint statt eines leeren Bildschirms, wenn die WebView älter ist.
  server: { errorPath: 'startet-nicht.html' },
  // Symbole der Statusleiste folgen dem Gerät, wie die Farben der App (Issue #94).
  plugins: {
    SystemBars: { style: 'DEFAULT', initialViewportFitValueHint: 'cover' },
    LocalNotifications: { smallIcon: 'ic_tile', iconColor: '#1C2B34' },
  },
};

export default config;

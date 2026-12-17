import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oliverlorenz.tensioncurve',
  appName: 'Anspannung',
  webDir: 'dist',
  backgroundColor: '#1C2B34',
  // Gilt auch als Ziel für den Build, siehe vite.config.ts.
  android: { minWebViewVersion: 111 },
  // Erscheint statt eines leeren Bildschirms, wenn die WebView älter ist.
  server: { errorPath: 'startet-nicht.html' },
  // Helle Symbole in der Statusleiste, passend zum dunklen Hintergrund.
  plugins: {
    SystemBars: { style: 'DARK', initialViewportFitValueHint: 'cover' },
    LocalNotifications: { smallIcon: 'ic_tile', iconColor: '#1C2B34' },
  },
};

export default config;

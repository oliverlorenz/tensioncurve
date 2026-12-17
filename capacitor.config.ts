import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oliverlorenz.tensioncurve',
  appName: 'Anspannung',
  webDir: 'dist',
  backgroundColor: '#1C2B34',
  // Helle Symbole in der Statusleiste, passend zum dunklen Hintergrund.
  plugins: {
    SystemBars: { style: 'DARK', initialViewportFitCover: true },
    LocalNotifications: { smallIcon: 'ic_tile', iconColor: '#1C2B34' },
  },
};

export default config;

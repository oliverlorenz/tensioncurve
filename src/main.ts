import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

declare global {
  interface Window {
    /** Von der Android-App gesetzt. */
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

const native = window.Capacitor?.isNativePlatform?.() === true;

if (native) {
  try {
    const { prepare } = await import('./lib/native');
    await prepare();
  } catch (error) {
    // Die Einschätzung muss auch dann gehen.
    console.error('Android-Anbindung fehlgeschlagen', error);
  }
}

mount(App, { target: document.getElementById('app')! });

// Die Android-App bringt alle Dateien mit und braucht keinen Offline-Speicher.
if (!native && import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // Ohne Offline-Speicher läuft die App trotzdem.
  });
}

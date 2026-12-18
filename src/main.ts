import './fonts.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { inApp } from './lib/platform';
import { useNoBackend } from './lib/storage';
import { announceUpdate } from './lib/update';

if (inApp) {
  // Bis der Speicher der App gelesen ist, darf nichts in localStorage landen.
  useNoBackend();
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
if (!inApp && import.meta.env.PROD && 'serviceWorker' in navigator) {
  let applying = false;
  // Eine neue Version liegt bereit, wenn ein Worker wartet, während schon einer die Seite steuert (Issue #88).
  const offer = (worker: ServiceWorker) =>
    announceUpdate(() => {
      applying = true;
      worker.postMessage('aktivieren');
    });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) location.reload();
  });
  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
        });
      });
    })
    .catch(() => {
      // Ohne Offline-Speicher läuft die App trotzdem.
    });
}

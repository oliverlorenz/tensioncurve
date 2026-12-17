/** Nur in der Android-App geladen. */
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { signals } from './signals';
import { useBackend } from './storage';

/** Liest den App-Speicher einmal ein. Danach arbeitet die Oberfläche ohne Warten. */
async function useAppStorage() {
  const { keys } = await Preferences.keys();
  const cache = new Map<string, string>();
  for (const key of keys) {
    const { value } = await Preferences.get({ key });
    if (value !== null) cache.set(key, value);
  }
  useBackend({
    keys: () => [...cache.keys()],
    get: (key) => cache.get(key) ?? null,
    set(key, value) {
      cache.set(key, value);
      void Preferences.set({ key, value });
    },
    remove(key) {
      cache.delete(key);
      void Preferences.remove({ key });
    },
  });
}

export async function prepare() {
  await useAppStorage();
  await App.addListener('backButton', () => {
    if (!signals.back()) void App.minimizeApp();
  });
  await App.addListener('appUrlOpen', ({ url }) => {
    if (url === 'tensioncurve://start') signals.start();
  });
}

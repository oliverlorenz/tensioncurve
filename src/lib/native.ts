/** Nur in der Android-App geladen. */
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { useReminder } from './review';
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

const REMINDER_ID = 1;
const CHANNEL = 'rueckblick';

/** Planen und Absagen strikt nacheinander, sonst überlebt eine Mitteilung das Löschen. */
let queue: Promise<unknown> = Promise.resolve();
function inOrder(job: () => Promise<void>): Promise<void> {
  const next = queue.then(job);
  queue = next.catch(() => {});
  return next;
}

async function useNotifications() {
  useReminder({
    async allow() {
      return (await LocalNotifications.requestPermissions()).display === 'granted';
    },
    plan: (at) =>
      inOrder(async () => {
        // Ohne Erlaubnis würde das Plugin sonst mitten im Ergebnis danach fragen.
        if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
        // Leise und nicht auf dem Sperrbildschirm: Dort stünde sonst der Name der App.
        await LocalNotifications.createChannel({ id: CHANNEL, name: 'Rückblick', importance: 2, visibility: -1 });
        await LocalNotifications.schedule({
          notifications: [
            {
              id: REMINDER_ID,
              channelId: CHANNEL,
              title: 'Kurzer Rückblick',
              body: 'Zwei Fragen, wenn du magst.',
              schedule: { at },
              // Sonst öffnet das Plugin die Android-Einstellungen für genaue Wecker.
              isExactNotification: false,
              autoCancel: true,
            },
          ],
        });
      }),
    cancel: () => inOrder(() => LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })),
  });
  await LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId }) => {
    if (actionId === 'tap') signals.review();
  });
}

export async function prepare() {
  await useAppStorage();
  await useNotifications();
  await App.addListener('backButton', () => {
    if (!signals.back()) void App.minimizeApp();
  });
  await App.addListener('appUrlOpen', ({ url }) => {
    if (url === 'tensioncurve://start') signals.start();
  });
}

/** Nur in der Android-App geladen. */
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { AHEAD, useNudger } from './nudge';
import { useReminder } from './review';
import { signals } from './signals';
import { useBackend } from './storage';

/** So lange darf ein Schritt den Start höchstens aufhalten. */
const PATIENCE = 3000;

function inTime<T>(job: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Keine Antwort vom Gerät')), PATIENCE);
  });
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
}

async function readAll(): Promise<Map<string, string>> {
  const { keys } = await Preferences.keys();
  const entries = new Map<string, string>();
  for (const key of keys) {
    const { value } = await Preferences.get({ key });
    if (value !== null) entries.set(key, value);
  }
  return entries;
}

/** Liest den App-Speicher einmal ein. Danach arbeitet die Oberfläche ohne Warten. */
async function useAppStorage() {
  const cache = await inTime(readAll());
  /** Scheitert das Schreiben, gilt wieder der alte Stand. Sonst sähe Ungelöschtes gelöscht aus. */
  const undo = (key: string, before: string | undefined, now: string | undefined) => (error: unknown) => {
    if (cache.get(key) === now) {
      if (before === undefined) cache.delete(key);
      else cache.set(key, before);
    }
    throw error;
  };
  useBackend({
    keys: () => [...cache.keys()],
    get: (key) => cache.get(key) ?? null,
    set(key, value) {
      const before = cache.get(key);
      cache.set(key, value);
      return Preferences.set({ key, value }).catch(undo(key, before, value));
    },
    remove(key) {
      const before = cache.get(key);
      cache.delete(key);
      return Preferences.remove({ key }).catch(undo(key, before, undefined));
    },
  });
}

const REMINDER_ID = 1;
const CHANNEL = 'rueckblick';
/** Erinnerungen zum Einschätzen bekommen eigene Kennungen, damit sie den Rückblick nicht ersetzen (Issue #138). */
const FIRST_NUDGE = 100;
const NUDGE_IDS = Array.from({ length: AHEAD }, (_, i) => FIRST_NUDGE + i);
const NUDGE_CHANNEL = 'einschaetzen';

/** Planen und Absagen strikt nacheinander, sonst überlebt eine Mitteilung das Löschen. */
let queue: Promise<unknown> = Promise.resolve();
function inOrder(job: () => Promise<void>): Promise<void> {
  const next = queue.then(job);
  queue = next.catch(() => {});
  return next;
}

async function useNotifications() {
  const allow = async () => (await LocalNotifications.requestPermissions()).display === 'granted';
  const cancelNudges = () => LocalNotifications.cancel({ notifications: NUDGE_IDS.map((id) => ({ id })) });
  useReminder({
    allow,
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
  useNudger({
    allow,
    plan: (times) =>
      inOrder(async () => {
        if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
        // Mit Ton, sonst geht die Frage unter. Nicht auf dem Sperrbildschirm, wie beim Rückblick.
        await LocalNotifications.createChannel({ id: NUDGE_CHANNEL, name: 'Einschätzen', importance: 3, visibility: -1 });
        await cancelNudges();
        await LocalNotifications.schedule({
          notifications: times.map((at, i) => ({
            id: FIRST_NUDGE + i,
            channelId: NUDGE_CHANNEL,
            title: 'Wie geht es dir gerade?',
            body: 'Tipp hier für eine kurze Einschätzung.',
            schedule: { at },
            isExactNotification: false,
            autoCancel: true,
          })),
        });
      }),
    cancel: () => inOrder(cancelNudges),
  });
  await LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
    if (actionId !== 'tap') return;
    if (NUDGE_IDS.includes(notification.id)) signals.start();
    else signals.review();
  });
}

async function useBackGesture() {
  await App.addListener('backButton', () => {
    if (!signals.back()) void App.minimizeApp();
  });
}

async function useTile() {
  await App.addListener('appUrlOpen', ({ url }) => {
    if (url === 'tensioncurve://start') signals.start();
  });
}

/** Jeder Schritt für sich: Fällt einer aus, gehen die anderen trotzdem. */
export async function prepare(): Promise<void> {
  const steps = { Zurück: useBackGesture, Kachel: useTile, Speicher: useAppStorage, Mitteilungen: useNotifications };
  await Promise.all(
    Object.entries(steps).map(([name, step]) =>
      // useAppStorage achtet selbst auf die Zeit, damit ein später Erfolg nichts mehr umstellt.
      inTime(step()).catch((error) => console.error(`${name} nicht verfügbar`, error)),
    ),
  );
}

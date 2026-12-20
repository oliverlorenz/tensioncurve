/**
 * Fragt in einem selbst gewählten Abstand nach einer neuen Einschätzung (Issue #138).
 * Nur in der Android-App, wie der Rückblick: Im Browser bräuchten Mitteilungen einen Server.
 */
import { confirmed, loadJson, removeEntry, saveJson } from './storage';

/** Mitteilungen des Geräts. Im Browser nicht gesetzt. */
export interface Nudger {
  allow(): Promise<boolean>;
  /** Ersetzt alle schon geplanten Erinnerungen. */
  plan(times: Date[]): Promise<void>;
  cancel(): Promise<void>;
}

let nudger: Nudger | null = null;
export const useNudger = (n: Nudger | null): void => void (nudger = n);
export const nudgeAvailable = (): boolean => nudger !== null;

/** Abstände in Stunden. 0 heißt: nie fragen. */
export const INTERVALS = [
  { hours: 0, text: 'Nie' },
  { hours: 1, text: 'Jede Stunde' },
  { hours: 2, text: 'Alle 2 Stunden' },
  { hours: 3, text: 'Alle 3 Stunden' },
  { hours: 4, text: 'Alle 4 Stunden' },
  { hours: 6, text: 'Alle 6 Stunden' },
  { hours: 8, text: 'Alle 8 Stunden' },
  { hours: 12, text: 'Alle 12 Stunden' },
  { hours: 24, text: 'Einmal am Tag' },
] as const;

/**
 * So viele Erinnerungen werden im Voraus geplant. Bleiben alle unbeantwortet, fragt die App nicht weiter,
 * bis wieder eingeschätzt wird. Wer länger nicht reagiert, soll nicht endlos gestört werden.
 */
export const AHEAD = 10;
/** Wie beim Rückblick: nicht vor 9 und nicht nach 20 Uhr. */
const FROM = 9;
const UNTIL = 20;

const KEY = 'nudge';

/** Der gewählte Abstand in Stunden, 0 wenn aus. */
export function nudgeHours(): number {
  const raw = loadJson(KEY);
  return nudgeAvailable() && INTERVALS.some((i) => i.hours !== 0 && i.hours === raw) ? (raw as number) : 0;
}

/** Die nächsten Zeitpunkte ab `from`. Was in die Nacht fiele, rückt auf 9 Uhr am Morgen danach. */
export function nudgeTimes(from: number, hours: number, count = AHEAD): Date[] {
  const times: Date[] = [];
  let at = from;
  while (hours > 0 && times.length < count) {
    const d = new Date(at + hours * 3_600_000);
    if (d.getHours() >= UNTIL) {
      d.setDate(d.getDate() + 1);
      d.setHours(FROM, 0, 0, 0);
    } else if (d.getHours() < FROM) d.setHours(FROM, 0, 0, 0);
    times.push(d);
    at = d.getTime();
  }
  return times;
}

/** Plant neu ab jetzt. Nach jeder Einschätzung, damit der Abstand ab der letzten zählt. */
export function replanNudges(now = Date.now()): void {
  const hours = nudgeHours();
  // Ohne Mitteilung bleibt die App trotzdem nutzbar.
  void (hours ? nudger?.plan(nudgeTimes(now, hours)) : nudger?.cancel())?.catch(() => {});
}

/** Stellt den Abstand ein. `false`, wenn Mitteilungen nicht erlaubt sind oder nicht gespeichert wurde. */
export async function setNudge(hours: number): Promise<boolean> {
  if (!nudger) return hours === 0;
  if (hours) {
    if (!(await nudger.allow())) return false;
    if (!(await confirmed(() => saveJson(KEY, hours)))) return false;
    replanNudges();
    return true;
  }
  await nudger.cancel().catch(() => {});
  return confirmed(() => removeEntry(KEY));
}

export const cancelNudges = async (): Promise<void> => void (await nudger?.cancel().catch(() => {}));

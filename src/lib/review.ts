/** Rückblick am nächsten Tag (Issue #14). Nur in der Android-App, weil Mitteilungen sonst einen Server bräuchten. */
import { isVeryHigh, type Range } from './level';
import { confirmed, loadJson, removeEntry, saveJson } from './storage';

export type Fit = 'mehr' | 'passt' | 'weniger' | 'unklar';

export interface Assessment {
  /** Zeitpunkt in Millisekunden, zugleich Kennung. */
  at: number;
  low: number;
  high: number;
  /** Kennungen der angetippten Zeichen, das stärkste zuerst. */
  signs: string[];
  /** Der Nutzer hat das Level unter dem Ergebnis selbst gewählt. Dann wird nicht noch einmal gefragt. */
  corrected?: boolean;
  fit?: Fit;
  /** Was am ehesten verraten hat: die Kennung eines Zeichens oder `'unklar'`. */
  sign?: string;
}

/** Mitteilungen des Geräts. Im Browser nicht gesetzt, dann gibt es keinen Rückblick. */
export interface Reminder {
  /** Fragt nach der Erlaubnis für Mitteilungen. */
  allow(): Promise<boolean>;
  /** Ersetzt eine schon geplante Mitteilung. */
  plan(at: Date): Promise<void>;
  cancel(): Promise<void>;
}

let reminder: Reminder | null = null;
export const useReminder = (r: Reminder | null): void => void (reminder = r);
export const reviewAvailable = (): boolean => reminder !== null;

const LIST = 'assessments';
const SWITCH = 'review';

export const reviewEnabled = (): boolean => reviewAvailable() && loadJson(SWITCH) === true;

function isAssessment(x: unknown): x is Assessment {
  if (!x || typeof x !== 'object') return false;
  const a = x as Record<string, unknown>;
  return typeof a.at === 'number' && typeof a.low === 'number' && typeof a.high === 'number' && Array.isArray(a.signs);
}

export function loadAssessments(): Assessment[] {
  const raw = loadJson(LIST);
  return Array.isArray(raw) ? raw.filter(isAssessment) : [];
}

const store = (list: Assessment[]) => (list.length ? saveJson(LIST, list) : removeEntry(LIST));

/** Gleiche Uhrzeit am nächsten Tag, aber nicht vor 9 und nicht nach 20 Uhr. */
export function reminderTime(at: number): Date {
  const d = new Date(at);
  d.setDate(d.getDate() + 1);
  if (d.getHours() < 9) d.setHours(9, 0, 0, 0);
  else if (d.getHours() >= 20) d.setHours(20, 0, 0, 0);
  return d;
}

/**
 * Die Einschätzung, nach der gefragt wird: die letzte, falls sie noch offen ist.
 * Nach sehr hoher Anspannung wird nicht gefragt, um nicht daran zu erinnern.
 */
export function candidate(list: readonly Assessment[]): Assessment | null {
  const last = list.at(-1);
  return last && last.fit === undefined && !last.corrected && !isVeryHigh(last) ? last : null;
}

function plan(list: readonly Assessment[]): void {
  const open = candidate(list);
  // Ohne Mitteilung bleibt die Einschätzung trotzdem nutzbar.
  void (open ? reminder?.plan(reminderTime(open.at)) : reminder?.cancel())?.catch(() => {});
}

/** Merkt sich ein Ergebnis. Gibt die Kennung zurück, oder `null`, wenn der Rückblick aus ist. */
export function record(range: Range, signs: string[], now = Date.now()): number | null {
  if (!reviewEnabled()) return null;
  const list = [...loadAssessments(), { at: now, low: range.low, high: range.high, signs }];
  store(list);
  plan(list);
  return now;
}

/** Das gewählte Level ersetzt die gemerkte Einschätzung. */
export function correct(at: number, range: Range): boolean {
  const list = loadAssessments().map((a) => (a.at === at ? { ...a, low: range.low, high: range.high, corrected: true } : a));
  const ok = store(list);
  plan(list);
  return ok;
}

/** „Zurück“ nimmt sie wieder heraus. */
export function forget(at: number): void {
  const list = loadAssessments().filter((a) => a.at !== at);
  store(list);
  plan(list);
}

export function answerReview(at: number, change: Pick<Assessment, 'fit' | 'sign'>): void {
  store(loadAssessments().map((a) => (a.at === at ? { ...a, ...change } : a)));
  void reminder?.cancel().catch(() => {});
}

/** Schaltet den Rückblick ein oder aus. `false`, wenn Mitteilungen nicht erlaubt sind. */
export async function setReview(on: boolean): Promise<boolean> {
  if (!reminder) return !on;
  if (on) {
    if (!(await reminder.allow())) return false;
    return confirmed(() => saveJson(SWITCH, true));
  }
  await reminder.cancel();
  return confirmed(() => removeEntry(SWITCH));
}

export const cancelReminder = async (): Promise<void> => void (await reminder?.cancel().catch(() => {}));

const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

/** „Gestern, 17:40 Uhr“ */
export function when(at: number, now = Date.now()): string {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  const name = days === 0 ? 'Heute' : days === 1 ? 'Gestern' : day.format(at);
  return `${name}, ${time.format(at)} Uhr`;
}

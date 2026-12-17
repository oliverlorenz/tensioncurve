/**
 * Auswertung: von den Antworten zum Level (Issue #3).
 * Ohne Oberfläche und ohne Speicher, damit sich die Regeln einzeln testen lassen.
 * Alle Werte sind gesetzt, nicht gemessen.
 */

export type LensId = 'koerper' | 'drang' | 'gedanken' | 'verhalten';

export interface Option {
  text: string;
  value: number;
  /** Taubheit: wird als unterbrochene Saite gezeigt. */
  numb?: boolean;
}

export interface Lens {
  id: LensId;
  name: string;
  /** Für den Satz „Vor allem …“. */
  where: string;
  question: string;
  options: readonly Option[];
}

/** Antwort auf einen Blickwinkel. `null` heißt „Weiß nicht“. */
export type Answer = number | null;

export interface Range {
  low: number;
  high: number;
}

const HIGH = 8;
const EXTREME = 9.5;
/** Ab diesem Abstand gelten die Antworten als widersprüchlich. */
const SPREAD_LIMIT = 3;
const EXTREME_FLOOR: Range = { low: 6, high: 9 };

export const LENSES: readonly Lens[] = [
  {
    id: 'koerper',
    name: 'Körper',
    where: 'im Körper',
    question: 'Was macht dein Körper?',
    options: [
      { text: 'Er ist locker', value: 2 },
      { text: 'Unruhig oder verspannt', value: 5 },
      { text: 'Herz oder Atem rasen', value: HIGH },
      { text: 'Taub, wie abgeschnitten', value: EXTREME, numb: true },
    ],
  },
  {
    id: 'drang',
    name: 'Drang',
    where: 'beim Drang',
    question: 'Kannst du gerade kurz abwarten?',
    options: [
      { text: 'Ja, problemlos', value: 2 },
      { text: 'Ja, aber ungern', value: 5 },
      { text: 'Kaum', value: HIGH },
      { text: 'Nein', value: EXTREME },
    ],
  },
  {
    id: 'gedanken',
    name: 'Gedanken',
    where: 'in den Gedanken',
    question: 'Was machen deine Gedanken?',
    options: [
      { text: 'Sie sind ruhig', value: 2 },
      { text: 'Sie kreisen', value: 5 },
      { text: 'Sie rasen', value: HIGH },
      { text: 'Nichts geht mehr', value: EXTREME },
    ],
  },
  {
    id: 'verhalten',
    name: 'Verhalten',
    where: 'im Verhalten',
    question: 'Wie würdest du gerade antworten?',
    options: [
      { text: 'Wie immer', value: 2 },
      { text: 'Knapp', value: 5 },
      { text: 'Gereizt', value: HIGH },
      { text: 'Gar nicht', value: EXTREME },
    ],
  },
];

const known = (answers: readonly Answer[]): number[] => answers.filter((a): a is number => a !== null);

export const hasExtreme = (answers: readonly Answer[]): boolean => known(answers).some((a) => a >= EXTREME);

export function isContradictory(answers: readonly Answer[]): boolean {
  const values = known(answers);
  return values.length > 1 && Math.max(...values) - Math.min(...values) > SPREAD_LIMIT;
}

/** Früher Stopp (#4): Körper und Drang hoch, oder einer hoch und der andere „Weiß nicht“. */
export function shouldStopEarly(answers: readonly Answer[]): boolean {
  return answers.length === 2 && answers.some((a) => a !== null && a >= HIGH) && answers.every((a) => a === null || a >= HIGH);
}

/** Bereich aus den Antworten. `null`, wenn keine Frage beantwortet wurde. */
export function score(answers: readonly Answer[]): Range | null {
  const values = known(answers);
  if (values.length === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const wide = isContradictory(answers);
  const low = wide ? Math.round(mean - 1.5) : Math.round(mean) - 1;
  const high = low + (wide ? 3 : 2);
  // Ein sehr starkes Zeichen darf nicht weggemittelt werden.
  if (hasExtreme(answers) && low < EXTREME_FLOOR.low) return { ...EXTREME_FLOOR };
  return { low: Math.max(1, low), high: Math.min(10, high) };
}

export const middle = (r: Range): number => (r.low + r.high) / 2;

export const isVeryHigh = (r: Range): boolean => middle(r) >= 8.6;

export function word(r: Range): string {
  const m = middle(r);
  if (m <= 3) return 'Ruhig';
  if (m <= 6.4) return 'Angespannt';
  return isVeryHigh(r) ? 'Sehr hoch angespannt' : 'Hoch angespannt';
}

export const label = (r: Range): string => (r.low === r.high ? `${r.low}` : `${r.low}–${r.high}`);

/** „Eher weniger“ (-1) oder „Eher mehr“ (1): breiter Bereich wird enger, schmaler wandert. */
export function adjust(r: Range, direction: -1 | 1): Range {
  const width = r.high - r.low;
  if (width > 1) {
    const low = direction < 0 ? r.low : r.high - 1;
    return { low, high: low + 1 };
  }
  const low = Math.max(1, Math.min(10 - width, r.low + direction));
  return { low, high: low + width };
}

/** Satz unter dem Ergebnis. */
export function reason(answers: readonly Answer[], r: Range): string {
  const values = known(answers);
  if (values.length < 2) return 'Nur eine Antwort, also eher grob.';
  if (!isContradictory(answers)) return 'Deine Antworten passen gut zusammen.';
  const max = Math.max(...values);
  const top = LENSES.filter((_, i) => answers[i] === max);
  if (top.length === 1) return `Vor allem ${top[0]!.where}.${r.high - r.low > 2 ? ' Deshalb ist der Bereich breiter.' : ''}`;
  return 'Deine Antworten gehen auseinander.';
}

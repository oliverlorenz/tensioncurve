/**
 * Auswertung: von den Zeichen zum Level (Issues #3, #53).
 * Ohne Oberfläche und ohne Speicher, damit sich die Regeln einzeln testen lassen.
 * Alle Werte sind gesetzt, nicht gemessen.
 */
import { strength } from './relations';
import { EXTREME, isCalm } from './signs';

export interface Range {
  low: number;
  high: number;
}

/** „Nichts davon, ich bin ruhig.“ */
export const CALM_RANGE: Range = { low: 1, high: 3 };

/** So weit unter dem stärksten Zeichen liegt der Bereich, wenn es allein dasteht. */
const ALONE = 1.5;
/** Andere Zeichen gelten als Gesellschaft, wenn sie höchstens so weit unter dem stärksten liegen. */
const COMPANY = 2.5;
const PER_COMPANION = 0.75;
const PER_EXTRA_SIGN = 0.2;
const MAX_EXTRA = 0.6;
/** Ein sehr starkes Zeichen darf nicht weggemittelt werden. */
const EXTREME_CENTER = 9;

/** Ein Zeichen für die Auswertung. Ohne Kennung zählt nur das Gewicht. */
export interface Scored {
  weight: number;
  id?: string;
  group?: string;
}

/** Ein ruhiges Zeichen bleibt auch mit Gelerntem bei „Ruhig“ (Issue #136). */
const CALM_MAX = 3;

const SAME_GROUP = 0.75;
const RELATED = 0.5;

/**
 * Wie viel ein Zeichen als Gesellschaft für ein anderes zählt (0 bis 1). Dasselbe Symptom in anderen Worten zählt gar nicht,
 * Verwandtes halb, ein weiteres aus derselben Gruppe etwas weniger als eins aus einer anderen Gruppe.
 */
function company(a: Scored, b: Scored): number {
  const s = a.id && b.id ? strength(a.id, b.id) : null;
  if (s === 3) return 0;
  if (s === 2) return RELATED;
  return a.group && a.group === b.group ? SAME_GROUP : 1;
}

/**
 * Mitte des Bereichs. Jedes Zeichen kann „das stärkste“ sein: Es zählt sein Gewicht abzüglich ALONE, dazu kommt
 * PER_COMPANION für jedes andere Zeichen in der Nähe, je nach Nähe der beiden gewichtet. Es zählt das beste Zeichen.
 * Wer mehr antippt, senkt also nie.
 * Ruhige Zeichen zählen mit ihrem Gewicht, aber nicht als Gesellschaft und nicht als weiteres Zeichen: Sonst hieße
 * mehr Ruhe mehr Anspannung (Issue #136).
 */
export function center(items: readonly Scored[]): number {
  const calm = (x: Scored) => x.id !== undefined && isCalm(x.id);
  const tense = items.filter((x) => !calm(x));
  const best = Math.max(
    ...items.filter(calm).map((x) => Math.min(CALM_MAX, x.weight)),
    ...tense.map((a, i) => {
      const near = tense.reduce((sum, b, j) => (j !== i && b.weight >= a.weight - COMPANY ? sum + company(a, b) : sum), 0);
      return a.weight - ALONE + Math.min(ALONE, near * PER_COMPANION);
    }),
  );
  const extra = Math.min(MAX_EXTRA, Math.max(0, tense.length - 3) * PER_EXTRA_SIGN);
  const top = Math.max(...items.map((x) => x.weight));
  return top >= EXTREME ? Math.max(best + extra, EXTREME_CENTER) : best + extra;
}

/** Bereich aus den Gewichten der angetippten Zeichen. `null`, wenn keins angetippt wurde. */
export function score(signs: readonly (number | Scored)[]): Range | null {
  if (signs.length === 0) return null;
  const c = Math.round(center(signs.map((x) => (typeof x === 'number' ? { weight: x } : x))));
  // Unten zwei Stufen breit, damit 1, 2 und 3 unterscheidbar sind (Issue #136).
  if (c <= 1) return { low: 1, high: 2 };
  if (c === 2) return { low: 2, high: 3 };
  const low = c - 1;
  return { low, high: Math.min(10, low + 2) };
}

/** Der Bereich, der um ein Level liegt, das der Nutzer selbst gewählt hat. */
export function around(level: number): Range {
  const low = Math.max(1, Math.min(9, Math.round(level) - 1));
  return { low, high: Math.min(10, low + 2) };
}

/** Was die Level ungefähr bedeuten. Für die Rückmeldung unter dem Ergebnis. */
export const LEVELS: readonly { level: number; text: string }[] = [
  { level: 1, text: 'Tief entspannt, nichts drückt.' },
  { level: 2, text: 'Ruhig und gelassen.' },
  { level: 3, text: 'Leichte Unruhe im Hintergrund, kaum der Rede wert.' },
  { level: 4, text: 'Spürbar angespannt, aber gut zu tragen.' },
  { level: 5, text: 'Deutlich angespannt. Ich merke es, kann aber klar denken.' },
  { level: 6, text: 'Viel Spannung. Ruhig zu bleiben kostet Kraft.' },
  { level: 7, text: 'Stark angespannt. Denken und Handeln fallen schwerer.' },
  { level: 8, text: 'Sehr stark. Ich komme kaum noch zur Ruhe.' },
  { level: 9, text: 'An der Grenze. Klar denken und reagieren fällt sehr schwer.' },
  { level: 10, text: 'Äußerster Punkt. Ich brauche jetzt jemanden.' },
];

export const hasExtreme = (weights: readonly number[]): boolean => weights.some((w) => w >= EXTREME);

export const middle = (r: Range): number => (r.low + r.high) / 2;

export const isVeryHigh = (r: Range): boolean => middle(r) >= 8.6;

export function word(r: Range): string {
  const m = middle(r);
  if (m <= 3) return 'Ruhig';
  if (m <= 6.4) return 'Angespannt';
  return isVeryHigh(r) ? 'Sehr hoch angespannt' : 'Hoch angespannt';
}

export const label = (r: Range): string => (r.low === r.high ? `${r.low}` : `${r.low}–${r.high}`);

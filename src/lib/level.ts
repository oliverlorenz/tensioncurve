/**
 * Auswertung: von den Zeichen zum Level (Issues #3, #53).
 * Ohne Oberfläche und ohne Speicher, damit sich die Regeln einzeln testen lassen.
 * Alle Werte sind gesetzt, nicht gemessen.
 */
import { EXTREME } from './signs';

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

/**
 * Mitte des Bereichs. Jedes Zeichen kann „das stärkste“ sein: Es zählt sein Gewicht abzüglich ALONE, dazu kommt
 * PER_COMPANION für jedes andere Zeichen in der Nähe. Es zählt das beste Zeichen. Wer mehr antippt, senkt also nie.
 */
function center(weights: readonly number[]): number {
  const best = Math.max(
    ...weights.map((w, i) => {
      const company = weights.filter((x, j) => j !== i && x >= w - COMPANY).length;
      return w - ALONE + Math.min(ALONE, company * PER_COMPANION);
    }),
  );
  const extra = Math.min(MAX_EXTRA, Math.max(0, weights.length - 3) * PER_EXTRA_SIGN);
  const top = Math.max(...weights);
  return top >= EXTREME ? Math.max(best + extra, EXTREME_CENTER) : best + extra;
}

/** Bereich aus den Gewichten der angetippten Zeichen. `null`, wenn keins angetippt wurde. */
export function score(weights: readonly number[]): Range | null {
  if (weights.length === 0) return null;
  const low = Math.max(1, Math.round(center(weights)) - 1);
  return { low, high: Math.min(10, low + 2) };
}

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

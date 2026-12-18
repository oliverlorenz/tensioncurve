/** Ablauf: Zeichen wählen, Gegenprobe, Ergebnis (Issues #4, #5, #53). */
import { CALM_RANGE, hasExtreme, score, type Range } from './level';
import { anchorFor, compare, type Anchor, type Comparison, type Moments } from './moments';
import type { Listed } from './mysigns';
import { NOTHING } from './signs';

/** Ein angetipptes Zeichen, wie es zur Zeit der Einschätzung galt. */
export interface Picked {
  id: string;
  text: string;
  weight: number;
  group?: string;
}

export type Step =
  | { kind: 'pick' }
  | { kind: 'compare'; signs: Picked[]; range: Range; anchor: Anchor }
  | { kind: 'result'; signs: Picked[]; range: Range; note: string }
  | { kind: 'open' };

/** Was der Nutzer auf der Seite „Was ist gerade da?“ getan hat. */
export type Selection = { kind: 'signs'; ids: readonly string[] } | { kind: 'calm' } | { kind: 'unknown' };

export const start = (): Step => ({ kind: 'pick' });

/** Die angetippten Zeichen, das stärkste zuerst. Unbekannte Kennungen fallen weg. */
export function pickedFrom(list: readonly Listed[], ids: readonly string[]): Picked[] {
  const byId = new Map<string, Picked>(list.map((s) => [s.id, { id: s.id, text: s.text, weight: s.weight, group: s.group }]));
  byId.set(NOTHING.id, { id: NOTHING.id, text: NOTHING.text, weight: NOTHING.weight, group: NOTHING.group });
  return [...new Set(ids)]
    .map((id) => byId.get(id))
    .filter((s): s is Picked => s !== undefined)
    .sort((a, b) => b.weight - a.weight);
}

/** Satz unter dem Ergebnis. */
export function reason(signs: readonly Picked[]): string {
  if (signs.length === 0) return 'Du hast nichts davon bemerkt.';
  if (signs.length === 1) return 'Nur ein Zeichen, also eher grob.';
  return `Am meisten zählt: ${signs[0]!.text}.`;
}

const result = (signs: Picked[], range: Range): Step => ({ kind: 'result', signs, range, note: reason(signs) });

export function answer(step: Step, selection: Selection, list: readonly Listed[], moments: Moments): Step {
  if (step.kind !== 'pick') return step;
  if (selection.kind === 'unknown') return { kind: 'open' };
  const signs = selection.kind === 'calm' ? [] : pickedFrom(list, selection.ids);
  const weights = signs.map((s) => s.weight);
  const range = selection.kind === 'calm' ? CALM_RANGE : score(signs);
  if (!range) return { kind: 'open' };
  // Nach sehr starken Zeichen keine weitere Frage.
  const anchor = hasExtreme(weights) ? null : anchorFor(moments, range);
  return anchor ? { kind: 'compare', signs, range, anchor } : result(signs, range);
}

export function answerComparison(step: Step, c: Comparison | null): Step {
  if (step.kind !== 'compare') return step;
  if (c === null) return result(step.signs, step.range);
  const range = compare(step.anchor, c);
  if (c !== 'gleich') return result(step.signs, range);
  return { kind: 'result', signs: step.signs, range, note: `Ähnlich wie: ${step.anchor.text}` };
}

/**
 * Tauscht ein angetipptes Zeichen gegen ein verwandtes, das es genauer trifft („Statt Schwitzen: Kalter Schweiß“).
 * Gibt das neue Ergebnis zurück. Bleibt es unverändert, wenn es das Zeichen nicht gibt.
 */
export function swap(step: Step, from: string, to: string, list: readonly Listed[]): Step {
  if (step.kind !== 'result' || !step.signs.some((s) => s.id === from)) return step;
  const signs = pickedFrom(
    list,
    step.signs.map((s) => (s.id === from ? to : s.id)),
  );
  const range = score(signs);
  return range ? result(signs, range) : step;
}

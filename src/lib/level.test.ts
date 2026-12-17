import { describe, expect, it } from 'vitest';
import { adjust, label, LENSES, middle, reason, score, shouldStopEarly, word, type Answer } from './level';

const VALUES: Answer[] = [2, 5, 8, 9.5, null];
const all = VALUES.flatMap((a) => VALUES.flatMap((b) => VALUES.flatMap((c) => VALUES.map((d) => [a, b, c, d]))));

describe('score', () => {
  it.each<[string, Answer[], string]>([
    ['alles ruhig', [2, 2, 2, 2], '1–3'],
    ['alles mittel', [5, 5, 5, 5], '4–6'],
    ['Widerspruch: ruhiger Körper, rasende Gedanken', [2, 5, 8, 5], '4–7'],
    ['nur Taubheit, sonst ruhig', [9.5, 2, 2, 2], '6–9'],
    ['Herzrasen, sonst ruhig', [8, 2, 2, 2], '2–5'],
    ['früher Stopp, hoch', [8, 8], '7–9'],
    ['früher Stopp, sehr hoch', [9.5, 9.5], '9–10'],
    ['eine einzige Antwort', [null, 5, null, null], '4–6'],
  ])('%s', (_, answers, expected) => {
    expect(label(score(answers)!)).toBe(expected);
  });

  it('gibt kein Level, wenn nichts beantwortet wurde', () => {
    expect(score([null, null, null, null])).toBeNull();
  });

  it('bleibt für alle Kombinationen zwischen 1 und 10', () => {
    expect(all).toHaveLength(625);
    for (const answers of all) {
      const r = score(answers);
      if (!r) continue;
      expect(r.low).toBeGreaterThanOrEqual(1);
      expect(r.high).toBeLessThanOrEqual(10);
      expect(r.low).toBeLessThanOrEqual(r.high);
    }
  });

  it('mittelt ein sehr starkes Zeichen nie unter 6–9', () => {
    for (const answers of all.filter((a) => a.includes(9.5))) expect(score(answers)!.low).toBeGreaterThanOrEqual(6);
  });

  it('sinkt höchstens um eine halbe Stufe, wenn eine Antwort stärker wird', () => {
    const steps = [2, 5, 8, 9.5];
    for (const answers of all.filter((a) => !a.includes(null))) {
      answers.forEach((value, i) => {
        const next = steps[steps.indexOf(value!) + 1];
        if (next === undefined) return;
        const stronger = answers.with(i, next);
        expect(middle(score(stronger)!)).toBeGreaterThanOrEqual(middle(score(answers)!) - 0.5);
      });
    }
  });
});

describe('shouldStopEarly', () => {
  it.each<[Answer[], boolean]>([
    [[8, 8], true],
    [[9.5, null], true],
    [[null, 8], true],
    [[8, 5], false],
    [[null, null], false],
    [[8], false],
    [[8, 8, 8], false],
  ])('%j → %s', (answers, expected) => expect(shouldStopEarly(answers)).toBe(expected));
});

describe('adjust', () => {
  it('macht einen breiten Bereich enger', () => {
    expect(adjust({ low: 4, high: 7 }, 1)).toEqual({ low: 6, high: 7 });
    expect(adjust({ low: 4, high: 7 }, -1)).toEqual({ low: 4, high: 5 });
  });
  it('verschiebt schmale Bereiche und bleibt auf der Skala', () => {
    expect(adjust({ low: 5, high: 5 }, 1)).toEqual({ low: 6, high: 6 });
    expect(adjust({ low: 1, high: 2 }, -1)).toEqual({ low: 1, high: 2 });
    expect(adjust({ low: 9, high: 10 }, 1)).toEqual({ low: 9, high: 10 });
  });
});

describe('Texte', () => {
  it('nennt den stärksten Blickwinkel', () => {
    expect(reason([2, 5, 8, 5], { low: 4, high: 7 })).toBe('Vor allem in den Gedanken. Deshalb ist der Bereich breiter.');
  });
  it('hat ein Wort je Bereich', () => {
    expect([[1, 3], [4, 6], [7, 9], [9, 10]].map(([low, high]) => word({ low: low!, high: high! }))).toEqual([
      'Ruhig', 'Angespannt', 'Hoch angespannt', 'Sehr hoch angespannt',
    ]);
  });
  it('hat je Blickwinkel vier Antworten', () => {
    expect(LENSES.map((l) => l.options.length)).toEqual([4, 4, 4, 4]);
  });
});

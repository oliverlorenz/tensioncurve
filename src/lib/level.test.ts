import { describe, expect, it } from 'vitest';
import { adjust, CALM_RANGE, hasExtreme, isVeryHigh, label, middle, score, word } from './level';
import { SIGNS } from './signs';

const text = (w: number[]) => label(score(w)!);

describe('score', () => {
  it.each<[string, number[], string]>([
    ['ein mildes Zeichen', [3], '1–3'],
    ['ein mittleres Zeichen allein', [5], '3–5'],
    ['ein starkes Zeichen allein zählt etwas weniger', [7.5], '5–7'],
    ['drei mittlere Zeichen', [5, 5, 5], '4–6'],
    ['zwei starke Zeichen', [7.5, 7], '6–8'],
    ['viele mittlere Zeichen heben an', [5, 5, 5, 5, 5, 5, 5], '5–7'],
    ['ein sehr starkes Zeichen allein', [9.5], '8–10'],
    ['ein sehr starkes Zeichen unter ruhigen', [9.5, 3, 3, 3], '8–10'],
  ])('%s', (_, weights, expected) => expect(text(weights)).toBe(expected));

  it('gibt kein Level, wenn nichts angetippt wurde', () => {
    expect(score([])).toBeNull();
  });

  it('nennt ein sehr starkes Zeichen sehr hoch', () => {
    expect(isVeryHigh(score([9.5])!)).toBe(true);
    expect(isVeryHigh(score([7.5, 7])!)).toBe(false);
    expect(hasExtreme([3, 9.5])).toBe(true);
    expect(hasExtreme([3, 9])).toBe(false);
  });

  it('bleibt für jede Auswahl zwischen 1 und 10', () => {
    for (let n = 1; n <= 12; n++) {
      const weights = SIGNS.slice(0, n * 8).map((s) => s.weight);
      const r = score(weights)!;
      expect(r.low).toBeGreaterThanOrEqual(1);
      expect(r.high).toBeLessThanOrEqual(10);
      expect(r.low).toBeLessThanOrEqual(r.high);
    }
  });

  it('sinkt nie, wenn jemand ein weiteres Zeichen antippt', () => {
    // Feste Zufallsfolge, damit der Test jedes Mal dasselbe prüft.
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < 400; round++) {
      const pool = SIGNS.map((s) => s.weight);
      const picked: number[] = [];
      let before = -Infinity;
      for (let i = 0; i < 10; i++) {
        picked.push(pool[Math.floor(next() * pool.length)]!);
        const now = middle(score(picked)!);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
    }
  });

  it('wird nie niedriger, wenn ein Gewicht höher ist', () => {
    for (const base of [[3], [5, 5], [4, 6, 7], [3, 3, 3, 3]]) {
      base.forEach((_, i) => {
        const higher = base.map((w, j) => (j === i ? w + 1 : w));
        expect(middle(score(higher)!)).toBeGreaterThanOrEqual(middle(score(base)!));
      });
    }
  });
});

describe('Ruhig', () => {
  it('hat einen festen Bereich', () => {
    expect(label(CALM_RANGE)).toBe('1–3');
    expect(word(CALM_RANGE)).toBe('Ruhig');
  });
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

describe('Wort', () => {
  it('hat ein Wort je Bereich', () => {
    expect([[1, 3], [4, 6], [7, 9], [9, 10]].map(([low, high]) => word({ low: low!, high: high! }))).toEqual([
      'Ruhig', 'Angespannt', 'Hoch angespannt', 'Sehr hoch angespannt',
    ]);
  });
});

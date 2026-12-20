import { describe, expect, it } from 'vitest';
import { around, CALM_RANGE, center, hasExtreme, isVeryHigh, label, LEVELS, middle, score, word } from './level';
import { SIGNS } from './signs';

const text = (w: number[]) => label(score(w)!);

describe('score', () => {
  it.each<[string, number[], string]>([
    ['ein mildes Zeichen', [3], '2–3'],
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

describe('Ruhige Zeichen (Issue #136)', () => {
  const calm = (id: string) => {
    const s = SIGNS.find((x) => x.id === id)!;
    return { id, weight: s.weight, group: s.group };
  };
  it('unterscheidet tief entspannt und ruhig', () => {
    expect(label(score([calm('k-schwer')])!)).toBe('1–2');
    expect(label(score([calm('k-atem-ruhig')])!)).toBe('2–3');
  });
  it('hebt nicht, wenn mehr Ruhe angetippt wird', () => {
    expect(label(score([calm('k-schwer'), calm('d-nichts-muss'), calm('g-still'), calm('v-langsam')])!)).toBe('1–2');
  });
  it('zählt nicht als Gesellschaft für Anspannung', () => {
    const alone = center([{ id: 'k-herz-rast', weight: 7.5, group: 'koerper' }]);
    const withCalm = center([{ id: 'k-herz-rast', weight: 7.5, group: 'koerper' }, calm('k-locker'), calm('g-neugierig')]);
    expect(withCalm).toBe(alone);
  });
  it('bleibt auch mit Gelerntem bei „Ruhig“', () => {
    expect(word(score([{ ...calm('k-atem-ruhig'), weight: 4 }])!)).toBe('Ruhig');
  });
});

describe('Ruhig', () => {
  it('hat einen festen Bereich', () => {
    expect(label(CALM_RANGE)).toBe('1–3');
    expect(word(CALM_RANGE)).toBe('Ruhig');
  });
});

describe('around und LEVELS', () => {
  it('legt den Bereich um ein gewähltes Level und bleibt auf der Skala', () => {
    expect(around(5)).toEqual({ low: 4, high: 6 });
    expect(around(1)).toEqual({ low: 1, high: 3 });
    expect(around(10)).toEqual({ low: 9, high: 10 });
  });
  it('beschreibt jedes Level von 1 bis 10 genau einmal', () => {
    expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(LEVELS.every((l) => l.text.length > 10)).toBe(true);
  });
});

describe('Beziehungen', () => {
  const item = (id: string, weight: number, group = 'koerper') => ({ id, weight, group });
  it('zählt dasselbe Symptom nicht doppelt', () => {
    const other = center([item('k-schwitzen', 5), item('k-herz-rast', 5)]);
    const twin = center([item('k-schwitzen', 5), item('k-schweiss-kalt', 5)]);
    const alone = center([item('k-schwitzen', 5)]);
    expect(twin).toBe(alone);
    expect(other).toBeGreaterThan(twin);
  });
  it('zählt Zeichen aus verschiedenen Gruppen mehr als aus derselben', () => {
    const same = center([item('k-schwitzen', 5), item('k-magen', 5), item('k-kiefer', 5)]);
    const mixed = center([item('k-schwitzen', 5), item('d-weg', 5, 'drang'), item('g-kreisen', 5, 'gedanken')]);
    expect(mixed).toBeGreaterThan(same);
  });
  it('senkt nie, wenn ein Zeichen dazukommt, auch mit Beziehungen', () => {
    const ids = SIGNS.filter((s) => s.weight < 9.5);
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let run = 0; run < 400; run++) {
      const picked: { id: string; weight: number; group: string }[] = [];
      let last = 0;
      for (let k = 0; k < 8; k++) {
        const s = ids[Math.floor(rnd() * ids.length)]!;
        if (picked.some((p) => p.id === s.id)) continue;
        picked.push({ id: s.id, weight: s.weight, group: s.group });
        const now = center(picked);
        expect(now).toBeGreaterThanOrEqual(last);
        last = now;
      }
    }
  });
});

describe('Wort', () => {
  it('hat ein Wort je Bereich', () => {
    expect(
      [
        [1, 3],
        [4, 6],
        [7, 9],
        [9, 10],
      ].map(([low, high]) => word({ low: low!, high: high! })),
    ).toEqual(['Ruhig', 'Angespannt', 'Hoch angespannt', 'Sehr hoch angespannt']);
  });
});

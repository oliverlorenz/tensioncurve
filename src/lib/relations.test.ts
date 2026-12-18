import { describe, expect, it } from 'vitest';
import { neighbors, pairs, strength } from './relations';
import { SIGNS } from './signs';

describe('Beziehungen', () => {
  const ids = new Set(SIGNS.map((s) => s.id));
  it('verweisen nur auf Zeichen der Liste', () => {
    for (const [a, b] of pairs()) {
      expect(ids.has(a), a).toBe(true);
      expect(ids.has(b), b).toBe(true);
    }
  });
  it('verbinden kein Zeichen mit sich selbst und kommen nicht doppelt vor', () => {
    const seen = new Set<string>();
    for (const [a, b] of pairs()) {
      expect(a).not.toBe(b);
      const key = [a, b].sort().join('|');
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });
  it('gelten in beide Richtungen', () => {
    for (const [a, b, s] of pairs()) {
      expect(strength(a, b)).toBe(s);
      expect(strength(b, a)).toBe(s);
      expect(neighbors(a).some((n) => n.id === b && n.strength === s)).toBe(true);
      expect(neighbors(b).some((n) => n.id === a && n.strength === s)).toBe(true);
    }
  });
  it('kennen das Beispiel Schwitzen und kalter Schweiß', () => {
    expect(strength('k-schwitzen', 'k-schweiss-kalt')).toBe(3);
    expect(strength('k-schwitzen', 'g-kreisen')).toBeNull();
  });
  it('führen die engsten Nachbarn zuerst', () => {
    const list = neighbors('k-schwitzen');
    expect(list[0]!.strength).toBe(3);
    expect(list.map((n) => n.strength)).toEqual([...list.map((n) => n.strength)].sort((x, y) => y - x));
  });
});

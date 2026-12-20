import { describe, expect, it } from 'vitest';
import { CALM_TEXT, EXTREME, GROUPS, isCalm, NOTHING, SIGNS, signById } from './signs';

describe('Standardliste', () => {
  it('hat gut 100 Zeichen', () => {
    expect(SIGNS.length).toBeGreaterThanOrEqual(100);
  });
  it('hat eindeutige Kennungen und Texte', () => {
    expect(new Set(SIGNS.map((s) => s.id)).size).toBe(SIGNS.length);
    expect(new Set(SIGNS.map((s) => s.text.toLocaleLowerCase('de-DE'))).size).toBe(SIGNS.length);
  });
  it('ordnet jedes Zeichen einer Gruppe zu, mit Gewicht auf der Skala', () => {
    for (const s of SIGNS) {
      expect(GROUPS.map((g) => g.id)).toContain(s.group);
      expect(s.weight).toBeGreaterThanOrEqual(1);
      expect(s.weight).toBeLessThanOrEqual(EXTREME);
      expect(s.text.length).toBeLessThanOrEqual(60);
    }
  });
  it('hat in jeder Gruppe genug Zeichen für die kurze Auswahl', () => {
    for (const g of GROUPS) {
      expect(SIGNS.filter((s) => s.group === g.id && s.basic).length).toBeGreaterThanOrEqual(3);
      expect(SIGNS.filter((s) => s.group === g.id).length).toBeGreaterThanOrEqual(10);
    }
  });
  it('reicht in jeder Gruppe von mild bis stark, damit die Reihenfolge nichts verrät', () => {
    for (const g of GROUPS) {
      const weights = SIGNS.filter((s) => s.group === g.id).map((s) => s.weight);
      expect(Math.min(...weights)).toBeLessThanOrEqual(4);
      expect(Math.max(...weights)).toBeGreaterThanOrEqual(8);
    }
  });
  it('sortiert nicht nach Gewicht', () => {
    for (const g of GROUPS) {
      const weights = SIGNS.filter((s) => s.group === g.id).map((s) => s.weight);
      expect(weights).not.toEqual([...weights].sort((a, b) => a - b));
      expect(weights).not.toEqual([...weights].sort((a, b) => b - a));
    }
  });
  it('kennt Taubheit und Ruhe als eigene Antworten', () => {
    expect(NOTHING.weight).toBe(EXTREME);
    expect(signById(NOTHING.id)).toBe(NOTHING);
    expect(SIGNS.some((s) => s.id === NOTHING.id)).toBe(false);
    expect(CALM_TEXT).toMatch(/ruhig/);
  });
  it('hat in jeder Gruppe ruhige Zeichen, eins davon in der kurzen Auswahl (Issue #136)', () => {
    for (const g of GROUPS) {
      const calm = SIGNS.filter((s) => s.group === g.id && s.calm === true);
      expect(calm.length).toBeGreaterThanOrEqual(3);
      expect(calm.some((s) => s.basic === true)).toBe(true);
      expect(calm.every((s) => s.weight <= 2)).toBe(true);
      expect(calm.every((s) => isCalm(s.id))).toBe(true);
    }
    expect(isCalm('k-herz-rast')).toBe(false);
  });
  it('hat Zeichen für Taubheit und Abschalten ab 9,5', () => {
    expect(SIGNS.filter((s) => s.weight >= EXTREME).length).toBeGreaterThanOrEqual(4);
  });
});

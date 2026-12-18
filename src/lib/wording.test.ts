import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LENSES } from './level';
import { deleteAll } from './storage';
import {
  canSwitchOff, customCount, duplicateIn, effectiveText, emptyWording, hasWording, lensesFor, loadWording, saveWording, SUGGESTIONS, toggleOff,
  WORDING_MAX_LENGTH,
} from './wording';

beforeEach(() => {
  const store: Record<string, string> = {};
  const api = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v), removeItem: (k: string) => void delete store[k] };
  vi.stubGlobal('localStorage', new Proxy(store, { get: (t, k: string) => (k in api ? api[k as keyof typeof api] : t[k]) }));
});
afterEach(() => vi.unstubAllGlobals());

const koerper = LENSES[0]!;

describe('Vorschläge', () => {
  it('beginnen mit dem Standardtext, vier Stufen pro Blickwinkel', () => {
    for (const lens of LENSES) {
      expect(SUGGESTIONS[lens.id]).toHaveLength(4);
      lens.options.forEach((o, i) => expect(SUGGESTIONS[lens.id][i]![0]).toBe(o.text));
    }
  });
  it('sind pro Stufe eindeutig und passen in das Feld', () => {
    for (const lens of LENSES)
      for (const list of SUGGESTIONS[lens.id]) {
        expect(new Set(list).size).toBe(list.length);
        for (const text of list) expect(text.length).toBeLessThanOrEqual(WORDING_MAX_LENGTH);
      }
  });
});

describe('Eingerichtete Texte', () => {
  it('ohne Einrichtung gelten die Standardtexte', () => {
    expect(lensesFor(emptyWording())).toEqual(LENSES);
    expect(loadWording()).toEqual(emptyWording());
  });
  it('ersetzen nur den Text, nie Wert oder Reihenfolge', () => {
    const w = emptyWording();
    w.texts.koerper[2] = '  Ich zittere ';
    const [first] = lensesFor(w);
    expect(first!.options.map((o) => o.value)).toEqual(koerper.options.map((o) => o.value));
    expect(first!.options[2]).toMatchObject({ text: 'Ich zittere', value: 8 });
    expect(first!.options[3]).toMatchObject({ numb: true });
    expect(effectiveText(w, koerper, 0)).toBe('Er ist locker');
  });
  it('speichern und lesen', () => {
    const w = emptyWording();
    w.texts.drang[1] = 'Warten fällt mir schwer';
    expect(saveWording(w)).toBe(true);
    expect(loadWording().texts.drang[1]).toBe('Warten fällt mir schwer');
    expect(customCount(loadWording())).toBe(1);
  });
  it('speichern den Standardtext als leer, damit er mitwandern kann', () => {
    const w = emptyWording();
    w.texts.drang[0] = 'Ja, problemlos';
    expect(saveWording(w)).toBe(true);
    expect(localStorage.getItem('tensioncurve.wording')).toBeNull();
  });
  it('löschen den Eintrag, wenn nichts abweicht', () => {
    const w = emptyWording();
    w.texts.drang[1] = 'Warten fällt mir schwer';
    saveWording(w);
    expect(saveWording(emptyWording())).toBe(true);
    expect(localStorage.getItem('tensioncurve.wording')).toBeNull();
  });
  it('kürzen zu lange Texte', () => {
    const w = emptyWording();
    w.texts.gedanken[0] = 'x'.repeat(200);
    saveWording(w);
    expect(loadWording().texts.gedanken[0]).toHaveLength(WORDING_MAX_LENGTH);
  });
  it('übersteht beschädigte Daten', () => {
    for (const bad of ['{', 'null', '[]', '5', '{"texts":5}', '{"texts":{"koerper":"x"}}', '{"texts":{"koerper":[1,null,{}]},"off":"koerper"}']) {
      localStorage.setItem('tensioncurve.wording', bad);
      expect(loadWording()).toEqual(emptyWording());
    }
  });
  it('bleiben beim Löschen aller Daten nicht übrig', () => {
    const w = emptyWording();
    w.texts.drang[1] = 'Warten fällt mir schwer';
    saveWording(w);
    expect(deleteAll()).toBe(true);
    expect(hasWording(loadWording())).toBe(false);
  });
  it('erkennen zwei gleiche Texte in einem Blickwinkel', () => {
    const w = emptyWording();
    expect(duplicateIn(w)).toBeNull();
    w.texts.verhalten[2] = ' knapp ';
    expect(duplicateIn(w)?.id).toBe('verhalten');
    w.texts.verhalten[2] = 'Gereizt';
    expect(duplicateIn(w)).toBeNull();
  });
});

describe('Abgeschaltete Blickwinkel', () => {
  it('lassen sich an- und abschalten', () => {
    const w = emptyWording();
    w.off = toggleOff(w, 'gedanken');
    expect(w.off).toEqual(['gedanken']);
    w.off = toggleOff(w, 'gedanken');
    expect(w.off).toEqual([]);
  });
  it('lassen immer mindestens zwei an', () => {
    const w = emptyWording();
    w.off = toggleOff(w, 'koerper');
    w.off = toggleOff(w, 'gedanken');
    expect(canSwitchOff(w, 'drang')).toBe(false);
    expect(toggleOff(w, 'drang')).toEqual(['koerper', 'gedanken']);
    expect(canSwitchOff(w, 'koerper')).toBe(true);
  });
  it('werden gespeichert, in fester Reihenfolge', () => {
    const w = emptyWording();
    w.off = ['verhalten', 'koerper'];
    expect(saveWording(w)).toBe(true);
    expect(loadWording().off).toEqual(['koerper', 'verhalten']);
  });
  it('gelten bei zu vielen als beschädigt', () => {
    localStorage.setItem('tensioncurve.wording', JSON.stringify({ texts: {}, off: ['koerper', 'drang', 'gedanken'] }));
    expect(loadWording().off).toEqual([]);
  });
});

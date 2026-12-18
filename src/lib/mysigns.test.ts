import { beforeEach, describe, expect, it } from 'vitest';
import {
  basicIds,
  byGroup,
  counts,
  emptyMine,
  isSetUp,
  LEARN_LIMIT,
  LEARN_STEP,
  learn,
  listed,
  loadMine,
  MIN_SIGNS,
  saveMine,
  similar,
  USED_MAX,
  countUse,
  type Mine,
} from './mysigns';
import { deleteAll, useBackend } from './storage';
import { EXTREME, SIGNS } from './signs';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  useBackend({
    keys: () => [...store.keys()],
    get: (k) => store.get(k) ?? null,
    set: (k, v) => void store.set(k, v),
    remove: (k) => void store.delete(k),
  });
});

const weight = (m: Mine, id: string) => listed(m).find((s) => s.id === id)?.weight;
const set = (known: string[], extra: Partial<Mine> = {}): Mine => ({ ...emptyMine(), known, ...extra });

describe('Liste', () => {
  it('zeigt vor der Einrichtung die kurze Auswahl', () => {
    const list = listed(emptyMine());
    expect(list.map((s) => s.id)).toEqual(basicIds());
    expect(list.length).toBeGreaterThanOrEqual(20);
    expect(list.length).toBeLessThanOrEqual(30);
    expect(isSetUp(emptyMine())).toBe(false);
  });
  it('zeigt nach der Einrichtung nur, was der Nutzer kennt, und dazu seine eigenen', () => {
    const own = { id: 'own-1', text: 'Ohren glühen', group: 'koerper' as const, timing: 'frueh' as const };
    const list = listed(set(['k-schwitzen', 'g-rasen'], { own: [own] }));
    expect(list.map((s) => s.id)).toEqual(['k-schwitzen', 'g-rasen', 'own-1']);
    expect(list.at(-1)).toMatchObject({ own: true, weight: 3.5 });
  });
  it('fällt auf die kurze Auswahl zurück, wenn nichts übrig ist', () => {
    expect(listed(set([])).map((s) => s.id)).toEqual(basicIds());
  });
  it('ordnet nach Gruppen und lässt leere weg', () => {
    const groups = byGroup(listed(set(['k-schwitzen', 'v-knapp'])));
    expect(groups.map((g) => [g.group.id, g.items.length])).toEqual([
      ['koerper', 1],
      ['verhalten', 1],
    ]);
  });
  it('nimmt die Einordnung des Nutzers statt des App-Gewichts', () => {
    expect(weight(set(['k-herz-rast']), 'k-herz-rast')).toBe(7.5);
    expect(weight(set(['k-herz-rast'], { timing: { 'k-herz-rast': 'frueh' } }), 'k-herz-rast')).toBe(3.5);
    expect(weight(set(['k-herz-rast'], { timing: { 'k-herz-rast': 'spaet' } }), 'k-herz-rast')).toBe(8.5);
  });
});

describe('Häufigkeit', () => {
  const ids = ['k-schwitzen', 'k-herz-rast', 'k-zittern', 'g-kreisen'];
  it('zählt jedes gewählte Zeichen einmal pro Auswahl', () => {
    const m = countUse(countUse(set(ids), ['k-schwitzen', 'k-schwitzen', 'g-kreisen']), ['k-schwitzen']);
    expect(m.used).toEqual({ 'k-schwitzen': 2, 'g-kreisen': 1 });
  });
  it('stellt die häufigsten einer Gruppe nach vorn und lässt gleich häufige in der alten Reihenfolge', () => {
    const plain = byGroup(listed(set(ids)))[0]!.items.map((l) => l.id);
    const m = countUse(countUse(set(ids), ['k-zittern']), ['k-zittern', 'k-herz-rast']);
    const sorted = byGroup(listed(m))[0]!.items.map((l) => l.id);
    expect(sorted.slice(0, 2)).toEqual(['k-zittern', 'k-herz-rast']);
    expect(sorted.slice(2)).toEqual(plain.filter((id) => !sorted.slice(0, 2).includes(id)));
  });
  it('ändert nicht, in welcher Gruppe ein Zeichen steht', () => {
    const m = countUse(set(ids), ['g-kreisen']);
    expect(byGroup(listed(m)).map((g) => g.group.id)).toEqual(byGroup(listed(set(ids))).map((g) => g.group.id));
  });
  it('wird gespeichert und gelesen, auch ohne Einrichtung', () => {
    expect(saveMine(countUse(emptyMine(), ['k-schwitzen']))).toBe(true);
    expect(loadMine().used).toEqual({ 'k-schwitzen': 1 });
  });
  it('bleibt beim Speichern der Einrichtung erhalten', () => {
    saveMine({ ...countUse(emptyMine(), ['k-schwitzen']), known: ['k-schwitzen', 'g-kreisen'] });
    expect(loadMine().used).toEqual({ 'k-schwitzen': 1 });
  });
  it('wirft unbrauchbare Zahlen weg und deckelt', () => {
    store.set(
      'tensioncurve.signs',
      JSON.stringify({
        known: null,
        own: [],
        timing: {},
        learned: {},
        used: { 'k-schwitzen': 99999, 'gibt-es-nicht': 3, 'g-kreisen': -1, 'k-zittern': 1.5, 'k-herz-rast': 'viel' },
      }),
    );
    expect(loadMine().used).toEqual({ 'k-schwitzen': USED_MAX });
  });
  it('wird mit „Alles löschen“ entfernt', () => {
    saveMine(countUse(emptyMine(), ['k-schwitzen']));
    deleteAll();
    expect(loadMine().used).toEqual({});
  });
});

describe('Stufe Am Limit', () => {
  it('macht ein Zeichen sehr stark und lässt es nicht lernen', () => {
    const m = set(['k-herz-rast'], { timing: { 'k-herz-rast': 'limit' } });
    expect(weight(m, 'k-herz-rast')).toBe(EXTREME);
    expect(learn(m, ['k-herz-rast'], -1).learned).toEqual({});
  });
});

describe('Verwandte', () => {
  it('führen die engsten zuerst und lassen gewählte weg', () => {
    const m = set(['k-schwitzen']);
    const ids = similar(m, ['k-schwitzen']).map((l) => l.id);
    expect(ids[0]).toBe('k-schweiss-kalt');
    expect(ids).not.toContain('k-schwitzen');
    expect(similar(m, ['k-schwitzen', 'k-schweiss-kalt']).map((l) => l.id)).not.toContain('k-schweiss-kalt');
  });
  it('zeigen auch Zeichen, die der Nutzer nicht in seiner Liste hat, mit seinem Gewicht', () => {
    const m = set(['k-schwitzen'], { timing: { 'k-schweiss-kalt': 'frueh' } });
    expect(similar(m, ['k-schwitzen']).find((l) => l.id === 'k-schweiss-kalt')?.weight).toBe(3.5);
  });
  it('sind höchstens vier und bei nichts Gewähltem leer', () => {
    expect(similar(set(['k-schwitzen']), ['k-unruhe']).length).toBeLessThanOrEqual(4);
    expect(similar(set([]), [])).toEqual([]);
  });
});

describe('Lernen', () => {
  const ids = ['k-schwitzen', 'g-rasen', 'v-knapp'];
  it('verschiebt um einen kleinen Schritt', () => {
    const m = learn(set(ids), ['k-schwitzen'], 1);
    expect(weight(m, 'k-schwitzen')).toBeCloseTo(5 + LEARN_STEP);
    expect(weight(learn(m, ['k-schwitzen'], -1), 'k-schwitzen')).toBe(5);
  });
  it('verschiebt bei einer größeren Korrektur um einen größeren Schritt', () => {
    expect(weight(learn(set(ids), ['k-schwitzen'], -1, 1), 'k-schwitzen')).toBeCloseTo(4);
  });
  it('bleibt in der Grenze', () => {
    let m = set(ids);
    for (let i = 0; i < 30; i++) m = learn(m, ['g-rasen'], 1);
    expect(m.learned['g-rasen']).toBe(LEARN_LIMIT);
    for (let i = 0; i < 60; i++) m = learn(m, ['g-rasen'], -1);
    expect(m.learned['g-rasen']).toBe(-LEARN_LIMIT);
  });
  it('lässt sehr starke Zeichen unverändert und lässt kein anderes sehr stark werden', () => {
    const extreme = SIGNS.find((s) => s.weight >= EXTREME)!.id;
    const m = learn(set([extreme, 'k-zittern']), [extreme], 1);
    expect(m.learned).toEqual({});
    let late = set(['d-aushalten'], { timing: { 'd-aushalten': 'spaet' } });
    for (let i = 0; i < 20; i++) late = learn(late, ['d-aushalten'], 1);
    expect(weight(late, 'd-aushalten')).toBeLessThan(EXTREME);
  });
  it('übergeht unbekannte Zeichen und ändert das Original nicht', () => {
    const m = set(ids);
    expect(learn(m, ['gibt-es-nicht', 'k-herz-rast'], 1).learned).toEqual({});
    learn(m, ['k-schwitzen'], 1);
    expect(m.learned).toEqual({});
  });
  it('nimmt einen Eintrag heraus, wenn er wieder bei null ist', () => {
    expect(learn(learn(set(ids), ['v-knapp'], 1), ['v-knapp'], -1).learned).toEqual({});
  });
});

describe('Speicher', () => {
  it('speichert und liest', () => {
    const own = { id: 'own-1', text: 'Ohren glühen', group: 'koerper' as const, timing: 'viel' as const };
    const m = set(['k-schwitzen', 'g-rasen', 'v-knapp'], { own: [own], timing: { 'g-rasen': 'frueh' }, learned: { 'v-knapp': 0.4 } });
    expect(saveMine(m)).toBe(true);
    expect(loadMine()).toEqual(m);
    expect(counts(loadMine())).toEqual({ known: 4, own: 1 });
  });
  it('speichert ohne Einrichtung und Gelerntes nichts', () => {
    expect(saveMine(emptyMine())).toBe(true);
    expect(loadMine()).toEqual(emptyMine());
  });
  it('behält Gelerntes auch ohne Einrichtung', () => {
    saveMine({ ...emptyMine(), learned: { 'v-knapp': 0.4 } });
    expect(loadMine().learned).toEqual({ 'v-knapp': 0.4 });
    expect(isSetUp(loadMine())).toBe(false);
  });
  it('übersteht beschädigte Daten', () => {
    for (const bad of ['{', 'null', '[]', '5', '{"known":"x"}', '{"known":[1,2],"own":5}', '{"learned":[]}']) {
      store.set('tensioncurve.signs', bad);
      expect(() => loadMine()).not.toThrow();
    }
  });
  it('wirft Unbekanntes und Ungültiges weg', () => {
    store.set(
      'tensioncurve.signs',
      JSON.stringify({
        known: ['k-schwitzen', 'gibt-es-nicht', 7],
        own: [
          { id: 'own-1', text: '  ok  ', group: 'drang', timing: 'frueh' },
          { id: 'own-1', text: 'doppelt', group: 'drang', timing: 'frueh' },
          { id: 'own-2', text: '', group: 'drang', timing: 'frueh' },
          { id: 'own-3', text: 'x', group: 'falsch', timing: 'frueh' },
          { id: 'k-schwitzen', text: 'Kollision', group: 'drang', timing: 'frueh' },
        ],
        timing: { 'k-schwitzen': 'spaet', 'gibt-es-nicht': 'frueh', 'g-rasen': 'egal' },
        learned: { 'k-schwitzen': 99, 'gibt-es-nicht': 1, 'v-knapp': 'viel', 'own-1': -0.4 },
      }),
    );
    expect(loadMine()).toEqual({
      known: ['k-schwitzen'],
      own: [{ id: 'own-1', text: 'ok', group: 'drang', timing: 'frueh' }],
      timing: { 'k-schwitzen': 'spaet' },
      learned: { 'k-schwitzen': LEARN_LIMIT, 'own-1': -0.4 },
      used: {},
    });
  });
  it('geht beim Löschen aller Daten mit', () => {
    saveMine(set(['k-schwitzen', 'g-rasen', 'v-knapp']));
    expect(deleteAll()).toBe(true);
    expect(loadMine()).toEqual(emptyMine());
  });
  it('verlangt nur im Bildschirm eine Mindestzahl, nicht im Speicher', () => {
    expect(MIN_SIGNS).toBeGreaterThanOrEqual(3);
    expect(saveMine(set(['k-schwitzen']))).toBe(true);
  });
});

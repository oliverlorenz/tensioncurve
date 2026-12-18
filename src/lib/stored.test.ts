import { expect, it } from 'vitest';
import { emptyMoments } from './moments';
import { emptyMine } from './mysigns';
import { emptyPerson } from './person';
import { storedItems } from './stored';

it('nennt nur, was wirklich gespeichert ist', () => {
  expect(storedItems(emptyMoments(), emptyPerson())).toEqual([]);
  expect(storedItems({ ...emptyMoments(), angespannt: ' Im Stau ' }, { name: 'Kim', phone: '112' })).toEqual([
    'Da war ich angespannt: Im Stau',
    'Zum Anrufen: Kim, 112',
  ]);
  const at = new Date(2026, 11, 17).getTime();
  const one = { at, low: 4, high: 6, signs: ['g-kreisen'] };
  expect(storedItems(emptyMoments(), emptyPerson(), [one])).toEqual(['1 Einschätzung seit 17. Dezember 2026']);
  expect(storedItems(emptyMoments(), emptyPerson(), [one, { ...one, at: at + 1 }])).toEqual(['2 Einschätzungen seit 17. Dezember 2026']);
});

it('nennt die Häufigkeit der gewählten Zeichen', () => {
  const mine = { ...emptyMine(), used: { 'k-schwitzen': 3, 'g-kreisen': 1 } };
  expect(storedItems(emptyMoments(), emptyPerson(), [], mine)).toEqual(['Wie oft gewählt, für die Sortierung: 2 Zeichen']);
});

it('nennt eigene Zeichen, Einordnung und Gelerntes', () => {
  const own = { id: 'own-1', text: 'Kiefer verspannt', group: 'koerper' as const, timing: 'viel' as const };
  const mine = {
    ...emptyMine(),
    known: ['k-schwitzen', 'g-kreisen'],
    own: [own],
    timing: { 'k-schwitzen': 'viel' as const },
    learned: { 'g-kreisen': 1, 'k-schwitzen': -1 },
  };
  expect(storedItems(emptyMoments(), emptyPerson(), [], mine)).toEqual([
    expect.stringMatching(/^Meine Zeichen: \d+, davon 1 eigene$/),
    'Von dir eingeordnet: 1 Zeichen',
    'Aus dem Rückblick gelernt: 2 Zeichen',
  ]);
});

it('nennt eingerichtete Zeichen ohne eigene', () => {
  const mine = { ...emptyMine(), known: ['k-schwitzen'], learned: { 'k-schwitzen': 1 } };
  const items = storedItems(emptyMoments(), emptyPerson(), [], mine);
  expect(items[0]).toMatch(/^Meine Zeichen: \d+$/);
  expect(items).toContain('Aus dem Rückblick gelernt: 1 Zeichen');
});

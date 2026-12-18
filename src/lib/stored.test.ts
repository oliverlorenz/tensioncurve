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

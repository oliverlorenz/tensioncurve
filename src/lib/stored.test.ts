import { expect, it } from 'vitest';
import { emptyMoments } from './moments';
import { emptyPerson } from './person';
import { storedItems } from './stored';
import { emptyWording } from './wording';

it('nennt nur, was wirklich gespeichert ist', () => {
  expect(storedItems(emptyMoments(), emptyPerson())).toEqual([]);
  expect(storedItems({ ...emptyMoments(), angespannt: ' Im Stau ' }, { name: 'Kim', phone: '112' })).toEqual([
    'Da war ich angespannt: Im Stau',
    'Zum Anrufen: Kim, 112',
  ]);
  const at = new Date(2026, 11, 17).getTime();
  const one = { at, low: 4, high: 6, answers: [5] };
  expect(storedItems(emptyMoments(), emptyPerson(), [one])).toEqual(['1 Einschätzung seit 17. Dezember 2026']);
  expect(storedItems(emptyMoments(), emptyPerson(), [one, { ...one, at: at + 1 }])).toEqual(['2 Einschätzungen seit 17. Dezember 2026']);
});

it('nennt eigene Formulierungen und abgeschaltete Blickwinkel', () => {
  const w = emptyWording();
  expect(storedItems(emptyMoments(), emptyPerson(), [], w)).toEqual([]);
  w.texts.drang[1] = 'Warten fällt mir schwer';
  expect(storedItems(emptyMoments(), emptyPerson(), [], w)).toEqual(['Eine eigene Formulierung für die Stufen']);
  w.texts.koerper[0] = 'Ich atme ruhig';
  w.off = ['gedanken', 'verhalten'];
  expect(storedItems(emptyMoments(), emptyPerson(), [], w)).toEqual([
    '2 eigene Formulierungen für die Stufen',
    'Nicht verwendet: Gedanken, Verhalten',
  ]);
});

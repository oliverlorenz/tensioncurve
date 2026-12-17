import { expect, it } from 'vitest';
import { emptyMoments } from './moments';
import { emptyPerson } from './person';
import { storedItems } from './stored';

it('nennt nur, was wirklich gespeichert ist', () => {
  expect(storedItems(emptyMoments(), emptyPerson())).toEqual([]);
  expect(storedItems({ ...emptyMoments(), angespannt: ' Im Stau ' }, { name: 'Kim', phone: '112' })).toEqual([
    'Da war ich angespannt: Im Stau',
    'Zum Anrufen: Kim, 112',
  ]);
});

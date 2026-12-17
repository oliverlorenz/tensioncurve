import { describe, expect, it } from 'vitest';
import { callFor, dialable, emptyPerson, personProblem } from './person';

describe('dialable', () => {
  it.each<[string, string | null]>([
    ['0171 2345678', '01712345678'],
    ['+49 171 / 234-5678', '+491712345678'],
    ['+49 (0)171 2345678', '+491712345678'],
    ['0049 (0)171 2345678', '00491712345678'],
    ['(0371) 123456', '0371123456'],
    ['112', '112'],
    ['', null],
    ['12', null],
    ['Mama', null],
    ['0171 abc', null],
    ['+', null],
    ['*#06#', null],
    ['1234567890123456', null],
  ])('%s → %s', (input, expected) => expect(dialable(input)).toBe(expected));
});

describe('Person', () => {
  it('darf ganz leer sein, dann gibt es keinen Knopf', () => {
    expect(personProblem(emptyPerson())).toBeNull();
    expect(callFor(emptyPerson())).toBeNull();
  });
  it('braucht zum Namen eine wählbare Nummer', () => {
    expect(personProblem({ name: 'Kim', phone: '' })).toBe('nummer');
    expect(callFor({ name: 'Kim', phone: '' })).toBeNull();
  });
  it('zeigt den Namen, sonst die Nummer', () => {
    expect(callFor({ name: ' Kim ', phone: '0171 2345678' })).toEqual({ label: 'Kim anrufen', href: 'tel:01712345678' });
    expect(callFor({ name: '', phone: '0171 2345678' })?.label).toBe('0171 2345678 anrufen');
  });
});

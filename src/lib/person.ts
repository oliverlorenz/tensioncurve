/** Person zum Anrufen bei sehr hoher Anspannung (Issue #4). */
import { loadFields, saveFields } from './storage';

export type Person = { name: string; phone: string };

export const PERSON_MAX_LENGTH = 40;
export const emptyPerson = (): Person => ({ name: '', phone: '' });

/** Wählbare Nummer oder `null`, wenn die Eingabe keine Telefonnummer ist. */
export function dialable(phone: string): string | null {
  // „+49 (0)171“ ist eine übliche Schreibweise, die (0) wird dann nicht mitgewählt.
  const text = phone.trim().replace(/^((?:\+|00)[\d\s]*)\(0\)/, '$1');
  if (!/^\+?[\d\s()/.-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length < 3 || digits.length > 15) return null;
  return (text.startsWith('+') ? '+' : '') + digits;
}

export type PersonProblem = 'nummer' | null;

/** Ganz leer ist in Ordnung. Ein Name ohne wählbare Nummer nicht. */
export function personProblem(p: Person): PersonProblem {
  if (p.name.trim() === '' && p.phone.trim() === '') return null;
  return dialable(p.phone) ? null : 'nummer';
}

export interface Call {
  label: string;
  href: string;
}

/** Beschriftung und Ziel des Knopfs. `null`, wenn niemand hinterlegt ist. */
export function callFor(p: Person): Call | null {
  const number = dialable(p.phone);
  return number ? { label: `${p.name.trim() || p.phone.trim()} anrufen`, href: `tel:${number}` } : null;
}

export const loadPerson = (): Person => loadFields('person', emptyPerson(), PERSON_MAX_LENGTH);
export const savePerson = (p: Person): boolean => saveFields('person', p);

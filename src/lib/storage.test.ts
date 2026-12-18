import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteAll, loadFields, saveFields } from './storage';

beforeEach(() => {
  const store: Record<string, string> = {};
  // Wie im Browser: Object.keys liefert nur die gespeicherten Schlüssel.
  const api = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  };
  vi.stubGlobal('localStorage', new Proxy(store, { get: (t, k: string) => (k in api ? api[k as keyof typeof api] : t[k]) }));
});
afterEach(() => vi.unstubAllGlobals());

const empty = { a: '', b: '' };

describe('Speicher', () => {
  it('speichert und liest', () => {
    expect(saveFields('x', { a: 'eins', b: '' })).toBe(true);
    expect(loadFields('x', empty, 10)).toEqual({ a: 'eins', b: '' });
  });
  it('behält keine leeren Einträge', () => {
    saveFields('x', { a: 'eins', b: '' });
    saveFields('x', { a: ' ', b: '' });
    expect(localStorage.getItem('tensioncurve.x')).toBeNull();
  });
  it('übersteht beschädigte Daten', () => {
    for (const bad of ['{', 'null', '[]', '{"a":5,"c":"x"}']) {
      localStorage.setItem('tensioncurve.x', bad);
      expect(loadFields('x', empty, 10)).toEqual(empty);
    }
  });
  it('löscht alles Eigene und nichts Fremdes', () => {
    saveFields('moments', { a: '1' });
    saveFields('person', { a: '2' });
    localStorage.setItem('fremd', 'bleibt');
    expect(deleteAll()).toBe(true);
    expect(Object.keys(localStorage)).toEqual(['fremd']);
  });
  it('meldet einen gesperrten Speicher', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveFields('x', { a: '1' })).toBe(false);
    expect(deleteAll()).toBe(false);
    expect(loadFields('x', empty, 10)).toEqual(empty);
  });
});

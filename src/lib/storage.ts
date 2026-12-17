/** Speicher auf dem Gerät (Issue #8). Alles liegt unter einem gemeinsamen Präfix, damit „Alles löschen“ nichts vergisst. */
const PREFIX = 'tensioncurve.';

/** Im Browser localStorage. In der Android-App der App-Speicher, siehe native.ts. */
export interface Backend {
  keys(): string[];
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

let backend: Backend = {
  keys: () => Object.keys(localStorage),
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
};

export function useBackend(b: Backend): void {
  backend = b;
}

/** Liest Textfelder. Fehlt etwas oder ist es beschädigt, bleibt der Vorgabewert stehen. */
export function loadFields<T extends Record<string, string>>(name: string, fallback: T, maxLength: number): T {
  const result: Record<string, string> = { ...fallback };
  try {
    const raw: unknown = JSON.parse(backend.get(PREFIX + name) ?? '{}');
    if (raw && typeof raw === 'object') {
      for (const key of Object.keys(fallback)) {
        const value = (raw as Record<string, unknown>)[key];
        if (typeof value === 'string') result[key] = value.slice(0, maxLength);
      }
    }
  } catch {
    // Speicher gesperrt oder beschädigt
  }
  return result as T;
}

/** Leere Einträge werden gelöscht statt gespeichert. */
export function saveFields(name: string, fields: Record<string, string>): boolean {
  try {
    if (Object.values(fields).some((v) => v.trim() !== '')) backend.set(PREFIX + name, JSON.stringify(fields));
    else backend.remove(PREFIX + name);
    return true;
  } catch {
    return false;
  }
}

export function loadJson(name: string): unknown {
  try {
    return JSON.parse(backend.get(PREFIX + name) ?? 'null');
  } catch {
    return null;
  }
}

export function saveJson(name: string, value: unknown): boolean {
  try {
    backend.set(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeEntry(name: string): boolean {
  try {
    backend.remove(PREFIX + name);
    return true;
  } catch {
    return false;
  }
}

export function deleteAll(): boolean {
  try {
    for (const key of backend.keys()) if (key.startsWith(PREFIX)) backend.remove(key);
    return true;
  } catch {
    return false;
  }
}

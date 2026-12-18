/** Speicher auf dem Gerät (Issue #8). Alles liegt unter einem gemeinsamen Präfix, damit „Alles löschen“ nichts vergisst. */
const PREFIX = 'tensioncurve.';

/** Im Browser localStorage. In der Android-App der App-Speicher, siehe native.ts. */
export interface Backend {
  keys(): string[];
  get(key: string): string | null;
  /** Darf im Hintergrund weiterschreiben. Das Versprechen scheitert, wenn das Schreiben scheitert. */
  set(key: string, value: string): void | Promise<void>;
  remove(key: string): void | Promise<void>;
}

let backend: Backend = {
  keys: () => Object.keys(localStorage),
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
};

let readable = true;
/** `false`, wenn der Speicher der App nicht gelesen werden konnte. Dann ist unbekannt, was gespeichert ist. */
export const storageReadable = (): boolean => readable;

export function useBackend(b: Backend): void {
  backend = b;
  readable = true;
}

/**
 * Für die App, solange ihr Speicher nicht gelesen ist. Einschätzen geht weiter, Speichern meldet einen Fehler.
 * So landet nie unbemerkt etwas in localStorage, wo es beim nächsten Start niemand sucht.
 */
export function useNoBackend(): void {
  const refuse = () => {
    throw new Error('Speicher nicht verfügbar');
  };
  backend = { keys: refuse, get: () => null, set: refuse, remove: refuse };
  readable = false;
}

let collecting: Promise<void>[] | null = null;
function write(result: void | Promise<void>): void {
  if (!result) return;
  if (collecting) collecting.push(result);
  // Außerhalb von confirmed() wartet niemand darauf, etwa beim Merken einer Einschätzung.
  else result.catch(() => {});
}

/** Wartet, bis alles wirklich geschrieben oder gelöscht ist. Für alles, was die App danach bestätigt. */
export async function confirmed(job: () => boolean): Promise<boolean> {
  const writes: Promise<void>[] = [];
  collecting = writes;
  let ok: boolean;
  try {
    ok = job();
  } finally {
    collecting = null;
  }
  const results = await Promise.allSettled(writes);
  return ok && results.every((r) => r.status === 'fulfilled');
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
    if (Object.values(fields).some((v) => v.trim() !== '')) write(backend.set(PREFIX + name, JSON.stringify(fields)));
    else write(backend.remove(PREFIX + name));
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
    write(backend.set(PREFIX + name, JSON.stringify(value)));
    return true;
  } catch {
    return false;
  }
}

export function removeEntry(name: string): boolean {
  try {
    write(backend.remove(PREFIX + name));
    return true;
  } catch {
    return false;
  }
}

export function deleteAll(): boolean {
  try {
    for (const key of backend.keys()) if (key.startsWith(PREFIX)) write(backend.remove(key));
    return true;
  } catch {
    return false;
  }
}

/** Speicher auf dem Gerät (Issue #8). Alles liegt unter einem gemeinsamen Präfix, damit „Alles löschen“ nichts vergisst. */
const PREFIX = 'tensioncurve.';

/** Liest Textfelder. Fehlt etwas oder ist es beschädigt, bleibt der Vorgabewert stehen. */
export function loadFields<T extends Record<string, string>>(name: string, fallback: T, maxLength: number): T {
  const result: Record<string, string> = { ...fallback };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PREFIX + name) ?? '{}');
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
    if (Object.values(fields).some((v) => v.trim() !== '')) localStorage.setItem(PREFIX + name, JSON.stringify(fields));
    else localStorage.removeItem(PREFIX + name);
    return true;
  } catch {
    return false;
  }
}

export function deleteAll(): boolean {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Eigene Erlebnisse und Gegenprobe (Issue #5). */
import { middle, type Range } from './level';

export const MOMENTS = [
  { id: 'ruhig', level: 2, label: 'Da war ich ruhig' },
  { id: 'angespannt', level: 5, label: 'Da war ich angespannt' },
  { id: 'viel', level: 6, label: 'Viel, aber noch machbar' },
] as const;

export type MomentId = (typeof MOMENTS)[number]['id'];
export type Moments = Record<MomentId, string>;

export interface Anchor {
  level: number;
  text: string;
}

export const MAX_LENGTH = 45;
export const emptyMoments = (): Moments => ({ ruhig: '', angespannt: '', viel: '' });
export const hasMoments = (m: Moments): boolean => Object.values(m).some((t) => t.trim() !== '');

/** Das eigene Erlebnis, das der Mitte des Bereichs am nächsten liegt. */
export function anchorFor(moments: Moments, r: Range): Anchor | null {
  const center = middle(r);
  const inside = MOMENTS.map((m) => ({ level: m.level, text: moments[m.id].trim() })).filter(
    (a) => a.text !== '' && a.level >= r.low && a.level <= r.high,
  );
  inside.sort((a, b) => Math.abs(a.level - center) - Math.abs(b.level - center));
  return inside[0] ?? null;
}

export type Comparison = 'weniger' | 'gleich' | 'mehr';

export function compare(anchor: Anchor, c: Comparison): Range {
  if (c === 'gleich') return { low: anchor.level, high: anchor.level };
  if (c === 'mehr') return { low: Math.min(10, anchor.level + 1), high: Math.min(10, anchor.level + 2) };
  return { low: Math.max(1, anchor.level - 2), high: Math.max(1, anchor.level - 1) };
}

const KEY = 'tensioncurve.moments';

/** Bleibt auf dem Gerät. Ohne Speicher funktioniert die App weiter, nur ohne Gegenprobe. */
export function loadMoments(): Moments {
  const result = emptyMoments();
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (raw && typeof raw === 'object') {
      for (const { id } of MOMENTS) {
        const value = (raw as Record<string, unknown>)[id];
        if (typeof value === 'string') result[id] = value.slice(0, MAX_LENGTH);
      }
    }
  } catch {
    // Speicher gesperrt oder beschädigt
  }
  return result;
}

export function saveMoments(moments: Moments): boolean {
  try {
    if (hasMoments(moments)) localStorage.setItem(KEY, JSON.stringify(moments));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Die eigene Liste: was der Nutzer kennt, eigene Zeichen, grobe Einordnung und was die App aus dem Rückblick gelernt hat (Issue #53).
 * Alles bleibt auf dem Gerät.
 */
import { EXTREME, GROUPS, SIGNS, type GroupId, type Sign } from './signs';
import { neighbors } from './relations';
import { loadJson, removeEntry, saveJson } from './storage';

export type Timing = 'frueh' | 'viel' | 'spaet' | 'limit';

export const TIMINGS: readonly { id: Timing; label: string; weight: number }[] = [
  { id: 'frueh', label: 'Früh', weight: 3.5 },
  { id: 'viel', label: 'Wenn es viel ist', weight: 6.5 },
  { id: 'spaet', label: 'Erst spät', weight: 8.5 },
  { id: 'limit', label: 'Am Limit', weight: EXTREME },
];

export interface OwnSign {
  id: string;
  text: string;
  group: GroupId;
  timing: Timing;
}

export interface Mine {
  /** Was der Nutzer kennt. `null`, solange nicht eingerichtet ist: Dann gilt die kurze Auswahl. */
  known: string[] | null;
  own: OwnSign[];
  /** Eigene Einordnung der Standardzeichen. Fehlt ein Eintrag, gilt das Gewicht der App. */
  timing: Record<string, Timing>;
  /** Verschiebung aus dem Rückblick pro Zeichen. */
  learned: Record<string, number>;
  /** Wie oft ein Zeichen schon gewählt wurde. Danach ist die Auswahl sortiert. */
  used: Record<string, number>;
}

export const OWN_MAX_LENGTH = 40;
export const OWN_MAX_COUNT = 30;
/** So viele Zeichen braucht eine eingerichtete Liste mindestens. */
export const MIN_SIGNS = 3;
export const LEARN_STEP = 0.4;
export const LEARN_LIMIT = 2;

export const emptyMine = (): Mine => ({ known: null, own: [], timing: {}, learned: {}, used: {} });
/** Mehr merkt sich die App nicht, so bleibt die Zahl überschaubar. */
export const USED_MAX = 9999;
export const isSetUp = (m: Mine): boolean => m.known !== null;
export const basicIds = (): string[] => SIGNS.filter((s) => s.basic).map((s) => s.id);

/** Ein Zeichen, wie der Nutzer es gerade sieht. */
export interface Listed {
  id: string;
  text: string;
  group: GroupId;
  /** Das Gewicht, das die Einordnung benutzt: Einordnung des Nutzers oder der App, dazu Gelerntes. */
  weight: number;
  /** Ohne Gelerntes. Sehr starke Zeichen lernen nicht. */
  base: number;
  own: boolean;
  /** Wie oft schon gewählt. */
  uses: number;
}

/** Standardzeichen, wie die Einrichtung sie sieht. */
const makeStandard = (m: Mine, s: Sign): Listed => {
  const base = m.timing[s.id] ? timingWeight(m.timing[s.id]!) : s.weight;
  return {
    id: s.id,
    text: s.text,
    group: s.group,
    base,
    weight: withLearned(base, m.learned[s.id] ?? 0),
    own: false,
    uses: m.used[s.id] ?? 0,
  };
};

const timingWeight = (t: Timing): number => TIMINGS.find((x) => x.id === t)!.weight;

/** Gelerntes verschiebt, aber sehr starke Zeichen bleiben, und kein anderes erreicht je „sehr stark“. */
const withLearned = (base: number, learned: number): number => (base >= EXTREME ? base : Math.min(9, Math.max(1, base + learned)));

function listAll(m: Mine): Listed[] {
  const known = m.known === null ? null : new Set(m.known);
  const standard = SIGNS.filter((s) => (known ? known.has(s.id) : s.basic)).map((s) => makeStandard(m, s));
  const own = m.own.map((o): Listed => {
    const base = timingWeight(o.timing);
    return {
      id: o.id,
      text: o.text,
      group: o.group,
      base,
      weight: withLearned(base, m.learned[o.id] ?? 0),
      own: true,
      uses: m.used[o.id] ?? 0,
    };
  });
  return [...standard, ...own];
}

/** Die Liste für den Moment. Bleibt sie leer, gilt die kurze Auswahl, damit die App immer etwas zeigt. */
export function listed(m: Mine): Listed[] {
  const all = listAll(m);
  return all.length ? all : listAll(emptyMine());
}

/** Nach Gruppen, in der Reihenfolge der Gruppen. Ohne leere Gruppen. Innerhalb einer Gruppe stehen die am häufigsten gewählten vorn. */
export const byGroup = (list: readonly Listed[]): { group: (typeof GROUPS)[number]; items: Listed[] }[] =>
  GROUPS.map((group) => ({ group, items: list.filter((s) => s.group === group.id).sort((a, b) => b.uses - a.uses) })).filter(
    (g) => g.items.length > 0,
  );

/** Zählt die gewählten Zeichen um eins hoch, jedes höchstens einmal. */
export function countUse(m: Mine, ids: readonly string[]): Mine {
  const used = { ...m.used };
  for (const id of new Set(ids)) used[id] = Math.min(USED_MAX, (used[id] ?? 0) + 1);
  return { ...m, used };
}

/**
 * Verschiebt die Gewichte der genannten Zeichen: `+1` heißt „es war mehr“, `-1` „es war weniger“.
 * Unbekannte und sehr starke Zeichen bleiben unverändert.
 */
export function learn(m: Mine, ids: readonly string[], direction: -1 | 1, step = LEARN_STEP): Mine {
  const byId = new Map(listAll(m).map((s) => [s.id, s]));
  const learned = { ...m.learned };
  for (const id of new Set(ids)) {
    const s = byId.get(id);
    if (!s || s.base >= EXTREME) continue;
    const next = Math.round(((learned[id] ?? 0) + direction * step) * 100) / 100;
    learned[id] = Math.max(-LEARN_LIMIT, Math.min(LEARN_LIMIT, next));
    if (learned[id] === 0) delete learned[id];
  }
  return { ...m, learned };
}

const isGroup = (x: unknown): x is GroupId => GROUPS.some((g) => g.id === x);
const isTiming = (x: unknown): x is Timing => TIMINGS.some((t) => t.id === x);
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Liest die Liste. Fehlt etwas oder ist es beschädigt, gilt der Standard. */
export function loadMine(): Mine {
  const m = emptyMine();
  const raw = loadJson('signs');
  if (!isRecord(raw)) return m;
  const ids = new Set(SIGNS.map((s) => s.id));
  if (Array.isArray(raw.known)) m.known = raw.known.filter((id): id is string => typeof id === 'string' && ids.has(id));
  if (Array.isArray(raw.own) && m.known !== null) {
    const seen = new Set<string>();
    for (const o of raw.own.slice(0, OWN_MAX_COUNT)) {
      if (!isRecord(o) || typeof o.id !== 'string' || typeof o.text !== 'string' || !isGroup(o.group) || !isTiming(o.timing)) continue;
      const text = o.text.trim().slice(0, OWN_MAX_LENGTH);
      if (!text || seen.has(o.id) || ids.has(o.id)) continue;
      seen.add(o.id);
      m.own.push({ id: o.id, text, group: o.group, timing: o.timing });
    }
  }
  if (isRecord(raw.timing)) for (const [id, t] of Object.entries(raw.timing)) if (ids.has(id) && isTiming(t)) m.timing[id] = t;
  if (isRecord(raw.learned)) {
    const valid = new Set([...ids, ...m.own.map((o) => o.id)]);
    for (const [id, v] of Object.entries(raw.learned)) {
      if (valid.has(id) && typeof v === 'number' && Number.isFinite(v) && v !== 0)
        m.learned[id] = Math.max(-LEARN_LIMIT, Math.min(LEARN_LIMIT, v));
    }
  }
  if (isRecord(raw.used)) {
    const valid = new Set([...ids, ...m.own.map((o) => o.id)]);
    for (const [id, v] of Object.entries(raw.used)) {
      if (valid.has(id) && typeof v === 'number' && Number.isInteger(v) && v > 0) m.used[id] = Math.min(USED_MAX, v);
    }
  }
  return m;
}

/** Nur Zeichen, die es gibt, werden gespeichert. Ohne Einrichtung und ohne Gelerntes bleibt nichts übrig. */
export function saveMine(m: Mine): boolean {
  const ids = new Set(SIGNS.map((s) => s.id));
  const own = m.known === null ? [] : m.own;
  const valid = new Set([...ids, ...own.map((o) => o.id)]);
  const clean: Mine = {
    known: m.known === null ? null : m.known.filter((id) => ids.has(id)),
    own,
    timing: Object.fromEntries(Object.entries(m.timing).filter(([id]) => ids.has(id))),
    learned: Object.fromEntries(Object.entries(m.learned).filter(([id]) => valid.has(id))),
    used: Object.fromEntries(Object.entries(m.used).filter(([id]) => valid.has(id))),
  };
  const empty =
    clean.known === null &&
    Object.keys(clean.learned).length === 0 &&
    Object.keys(clean.timing).length === 0 &&
    Object.keys(clean.used).length === 0;
  return empty ? removeEntry('signs') : saveJson('signs', clean);
}

/** Wie viele Zeichen der Nutzer ausgewählt hat, wie viele davon eigene sind. */
export const counts = (m: Mine): { known: number; own: number } => ({ known: (m.known ?? []).length + m.own.length, own: m.own.length });

/** Ein Zeichen der Standardliste oder ein eigenes, auch wenn es nicht in der Liste des Nutzers steht. */
export function lookup(m: Mine, id: string): Listed | undefined {
  const own = m.own.find((o) => o.id === id);
  if (own) return listAll(m).find((l) => l.id === id);
  const s = SIGNS.find((x) => x.id === id);
  return s ? makeStandard(m, s) : undefined;
}

/**
 * Verwandte Zeichen zum stärksten der angetippten, die engsten zuerst und ohne schon gewählte.
 * Auch Zeichen, die der Nutzer nicht in seiner Liste hat: Das Nachfragen soll auch vor der Einrichtung etwas zeigen.
 */
export function similar(m: Mine, picked: readonly string[], max = 4): Listed[] {
  const top = picked[0];
  if (top === undefined) return [];
  const chosen = new Set(picked);
  return neighbors(top)
    .filter((n) => !chosen.has(n.id))
    .flatMap((n) => {
      const l = lookup(m, n.id);
      return l ? [l] : [];
    })
    .slice(0, max);
}

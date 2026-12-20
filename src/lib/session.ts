/**
 * Verlauf einer Einschätzung: Schritte, Zurück, Austausch und Korrektur mit Lernen (Issue #82).
 * Hier statt in App.svelte, damit es Tests gibt. Die Oberfläche zeigt nur an und leitet weiter.
 */
import { start, swap, type Step } from './flow';
import { around, middle } from './level';
import { LEARN_STEP, learn, listed, saveMine, type Listed, type Mine } from './mysigns';
import { correct, forget, record } from './review';

export interface Session {
  step: Step;
  history: readonly Step[];
  /** Kennung der für den Rückblick gemerkten Einschätzung. */
  recorded: number | null;
  /**
   * Stand vor der Korrektur über die Level-Liste. Die Korrektur ist nur vorgemerkt, bis `saveFix` sie speichert (Issue #134).
   * Zurück oder ein Austausch verwirft sie.
   */
  fix: { before: Mine; mid: number; after: Mine } | null;
}

/** Die Liste der Zeichen gehört zur Sitzung dazu, weil Korrekturen sie ändern. */
export interface Change {
  session: Session;
  mine: Mine;
}

export const begin = (): Session => ({ step: start(), history: [], recorded: null, fix: null });

const remember = (step: Step): number | null =>
  step.kind === 'result'
    ? record(
        step.range,
        step.signs.map((s) => s.id),
      )
    : null;

/** Verwirft eine vorgemerkte Korrektur und gibt die Liste davor zurück. Gespeichert war noch nichts. */
const unfix = (s: Session, mine: Mine): Mine => s.fix?.before ?? mine;

export const go = (s: Session, next: Step): Session => ({
  step: next,
  history: [...s.history, s.step],
  recorded: remember(next),
  fix: null,
});

/** `null` auf dem ersten Schritt: Dann ist Zurück Sache der Oberfläche, etwa der Android-Geste. */
export function back(s: Session, mine: Mine): Change | null {
  const previous = s.history.at(-1);
  if (!previous) return null;
  if (s.recorded !== null) forget(s.recorded);
  return { session: { step: previous, history: s.history.slice(0, -1), recorded: null, fix: null }, mine: unfix(s, mine) };
}

/** „Statt Schwitzen eher Kalter Schweiß“: tauscht das stärkste Zeichen und rechnet neu. Eine Korrektur über die Level-Liste entfällt. */
export function refine(s: Session, mine: Mine, to: Listed): Change {
  const strongest = s.step.kind === 'result' ? s.step.signs[0] : undefined;
  if (!strongest) return { session: s, mine };
  const before = unfix(s, mine);
  if (s.recorded !== null) forget(s.recorded);
  const step = swap(s.step, strongest.id, to.id, [...listed(before), to]);
  return { session: { ...s, step, recorded: remember(step), fix: null }, mine: before };
}

/**
 * Der Nutzer tippt das Level an, das es trifft. Die drei stärksten Zeichen lernen daraus,
 * immer vom Stand vor der ersten Korrektur aus, damit mehrfaches Tippen nicht aufaddiert.
 * Nur vorgemerkt: Gespeichert wird erst mit `saveFix` (Issue #134).
 */
export function setLevel(s: Session, mine: Mine, level: number): Change {
  if (s.step.kind !== 'result') return { session: s, mine };
  const { before, mid } = s.fix ?? { before: mine, mid: middle(s.step.range) };
  const diff = level - mid;
  const ids = s.step.signs.slice(0, 3).map((x) => x.id);
  const strength = Math.min(1.2, Math.max(LEARN_STEP, Math.abs(diff) * LEARN_STEP));
  const after = Math.abs(diff) < 0.5 ? before : learn(before, ids, diff > 0 ? 1 : -1, strength);
  return { session: { ...s, step: { ...s.step, range: around(level) }, fix: { before, mid, after } }, mine: after };
}

/**
 * Speichert die vorgemerkte Korrektur: Gelerntes und das gewählte Level. `false`, wenn etwas nicht geschrieben wurde.
 * Nimmt das Gelernte aus der Sitzung, weil die Oberfläche ihre Liste zwischendurch neu lesen kann („Deine Daten“).
 */
export function saveFix(s: Session): boolean {
  if (!s.fix || s.step.kind !== 'result') return false;
  // Beide Teile schreiben, auch wenn der erste scheitert.
  const learned = saveMine(s.fix.after);
  const level = s.recorded === null || correct(s.recorded, s.step.range);
  return learned && level;
}

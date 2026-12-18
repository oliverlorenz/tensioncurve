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
  /** Stand vor der Korrektur über die Level-Liste. Zurück oder ein Austausch macht sie rückgängig. */
  fix: { before: Mine; mid: number } | null;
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

/** Nimmt eine Korrektur zurück und gibt die Liste davor zurück. */
function unfix(s: Session, mine: Mine): Mine {
  if (!s.fix) return mine;
  saveMine(s.fix.before);
  return s.fix.before;
}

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
 */
export function setLevel(s: Session, mine: Mine, level: number): Change {
  if (s.step.kind !== 'result') return { session: s, mine };
  const fix = s.fix ?? { before: mine, mid: middle(s.step.range) };
  const diff = level - fix.mid;
  const ids = s.step.signs.slice(0, 3).map((x) => x.id);
  const strength = Math.min(1.2, Math.max(LEARN_STEP, Math.abs(diff) * LEARN_STEP));
  const next = Math.abs(diff) < 0.5 ? fix.before : learn(fix.before, ids, diff > 0 ? 1 : -1, strength);
  saveMine(next);
  const range = around(level);
  if (s.recorded !== null) correct(s.recorded, range);
  return { session: { ...s, step: { ...s.step, range }, fix }, mine: next };
}

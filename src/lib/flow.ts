/** Ablauf: welche Frage kommt als Nächstes (Issues #2, #4, #5). */
import { hasExtreme, LENSES, reason, score, shouldStopEarly, type Answer, type LensId, type Range } from './level';
import { anchorFor, compare, type Anchor, type Comparison, type Moments } from './moments';

export type Step =
  | { kind: 'question'; answers: Answer[] }
  | { kind: 'compare'; answers: Answer[]; range: Range; anchor: Anchor }
  | { kind: 'result'; answers: Answer[]; range: Range; note: string }
  | { kind: 'open'; answers: Answer[] };

/** Abgeschaltete Blickwinkel (#51) zählen wie „Weiß nicht“ und werden nicht gefragt. */
function skipOff(answers: Answer[], off: readonly LensId[]): Answer[] {
  while (answers.length < LENSES.length && off.includes(LENSES[answers.length]!.id)) answers.push(null);
  return answers;
}

export const start = (off: readonly LensId[] = []): Step => ({ kind: 'question', answers: skipOff([], off) });

const result = (answers: Answer[], range: Range): Step => ({ kind: 'result', answers, range, note: reason(answers, range) });

export function answer(step: Step, value: Answer, moments: Moments, off: readonly LensId[] = []): Step {
  if (step.kind !== 'question') return step;
  const answers = skipOff([...step.answers, value], off);
  const stop = shouldStopEarly(answers);
  if (!stop && answers.length < LENSES.length) return { kind: 'question', answers };
  const range = score(answers);
  if (!range) return { kind: 'open', answers };
  // Nach sehr starken Zeichen keine weitere Frage.
  const anchor = stop || hasExtreme(answers) ? null : anchorFor(moments, range);
  return anchor ? { kind: 'compare', answers, range, anchor } : result(answers, range);
}

export function answerComparison(step: Step, c: Comparison | null): Step {
  if (step.kind !== 'compare') return step;
  if (c === null) return result(step.answers, step.range);
  const range = compare(step.anchor, c);
  if (c !== 'gleich') return result(step.answers, range);
  return { kind: 'result', answers: step.answers, range, note: `Ähnlich wie: ${step.anchor.text}` };
}

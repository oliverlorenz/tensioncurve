import { describe, expect, it } from 'vitest';
import { answer, answerComparison, start, type Step } from './flow';
import { label, type Answer, type LensId } from './level';
import { emptyMoments, type Moments } from './moments';

const moments: Moments = { ruhig: 'Sonntag am See', angespannt: 'Im Stau', viel: 'Abend vor dem Umzug' };
const run = (answers: Answer[], m = moments, off: LensId[] = []): Step => answers.reduce<Step>((s, a) => answer(s, a, m, off), start(off));

describe('Ablauf', () => {
  it('stoppt nach zwei hohen Antworten ohne Gegenprobe', () => {
    const step = run([8, 8]);
    expect(step.kind).toBe('result');
    expect(step.answers).toHaveLength(2);
  });

  it('fragt sonst alle vier Blickwinkel', () => {
    expect(run([5, 5, 5]).kind).toBe('question');
    expect(run([5, 5, 5, 5], emptyMoments()).kind).toBe('result');
  });

  it('vergleicht mit dem passenden Erlebnis', () => {
    const step = run([5, 5, 5, 5]);
    expect(step).toMatchObject({ kind: 'compare', anchor: { level: 5, text: 'Im Stau' } });
    expect(answerComparison(step, 'gleich')).toMatchObject({ range: { low: 5, high: 5 }, note: 'Ähnlich wie: Im Stau' });
    expect(answerComparison(step, 'mehr')).toMatchObject({ range: { low: 6, high: 7 } });
    expect(answerComparison(step, 'weniger')).toMatchObject({ range: { low: 3, high: 4 } });
    expect(answerComparison(step, null)).toMatchObject({ range: { low: 4, high: 6 } });
  });

  it('vergleicht nicht nach einem sehr starken Zeichen', () => {
    const step = run([9.5, 2, 2, 2]);
    expect(step.kind === 'result' && label(step.range)).toBe('6–9');
  });

  it('bleibt offen, wenn nichts beantwortet wurde', () => {
    expect(run([null, null, null, null]).kind).toBe('open');
  });

  describe('mit abgeschalteten Blickwinkeln', () => {
    it('überspringt sie und zählt sie wie „Weiß nicht“', () => {
      const step = run([5, 5], emptyMoments(), ['gedanken', 'verhalten']);
      expect(step).toMatchObject({ kind: 'result', answers: [5, 5, null, null] });
    });
    it('beginnt bei einem abgeschalteten ersten Blickwinkel mit dem nächsten', () => {
      expect(start(['koerper'])).toMatchObject({ kind: 'question', answers: [null] });
      expect(run([5, 5, 5], emptyMoments(), ['koerper'])).toMatchObject({ kind: 'result', answers: [null, 5, 5, 5] });
    });
    it('überspringt auch einen Blickwinkel in der Mitte', () => {
      const step = run([5, 5, 5], emptyMoments(), ['drang']);
      expect(step).toMatchObject({ kind: 'result', answers: [5, null, 5, 5] });
    });
    it('stoppt früh, wenn der einzig gefragte der ersten beiden hoch ist', () => {
      const step = run([8], moments, ['drang']);
      expect(step.kind).toBe('result');
      expect(step.answers).toEqual([8, null]);
    });
    it('fragt ohne Abschaltung weiter wie bisher', () => {
      expect(start()).toMatchObject({ answers: [] });
      expect(run([5, 5], moments, []).kind).toBe('question');
    });
  });
});

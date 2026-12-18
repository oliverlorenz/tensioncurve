import { describe, expect, it } from 'vitest';
import { answer, answerComparison, pickedFrom, reason, start, swap, type Selection, type Step } from './flow';
import { label } from './level';
import { emptyMoments, type Moments } from './moments';
import { emptyMine, listed, type Mine } from './mysigns';
import { NOTHING } from './signs';

const moments: Moments = { ruhig: 'Sonntag am See', angespannt: 'Im Stau', viel: 'Abend vor dem Umzug' };
const mine: Mine = {
  ...emptyMine(),
  known: ['k-schwitzen', 'g-kreisen', 'v-knapp', 'k-herz-rast', 'k-schultern', 'd-warten', 'k-zittern'],
};
const list = listed(mine);
const pick = (ids: string[], m = moments): Step => answer(start(), { kind: 'signs', ids }, list, m);

describe('Ablauf', () => {
  it('beginnt mit der Auswahl', () => {
    expect(start()).toEqual({ kind: 'pick' });
  });

  it('zeigt gleich das Ergebnis, wenn es nichts zu vergleichen gibt', () => {
    const step = pick(['g-kreisen', 'v-knapp', 'd-warten'], emptyMoments());
    expect(step.kind).toBe('result');
    expect(step.kind === 'result' && label(step.range)).toBe('4–6');
  });

  it('vergleicht mit dem passenden Erlebnis', () => {
    const step = pick(['k-schwitzen', 'g-kreisen', 'd-warten']);
    expect(step).toMatchObject({ kind: 'compare', anchor: { level: 5, text: 'Im Stau' } });
    expect(answerComparison(step, 'gleich')).toMatchObject({ range: { low: 5, high: 5 }, note: 'Ähnlich wie: Im Stau' });
    expect(answerComparison(step, 'mehr')).toMatchObject({ range: { low: 6, high: 7 } });
    expect(answerComparison(step, 'weniger')).toMatchObject({ range: { low: 3, high: 4 } });
    expect(answerComparison(step, null)).toMatchObject({ kind: 'result', range: { low: 4, high: 6 } });
  });

  it('vergleicht nicht nach einem sehr starken Zeichen', () => {
    const step = answer(start(), { kind: 'signs', ids: [NOTHING.id, 'k-schwitzen'] }, list, moments);
    expect(step.kind === 'result' && label(step.range)).toBe('8–10');
  });

  it('kennt „Nichts davon, ich bin ruhig“', () => {
    const step = answer(start(), { kind: 'calm' }, list, emptyMoments());
    expect(step).toMatchObject({ kind: 'result', signs: [], range: { low: 1, high: 3 }, note: 'Du hast nichts davon bemerkt.' });
  });

  it('vergleicht auch bei „ruhig“ mit einem Erlebnis, wenn es passt', () => {
    expect(answer(start(), { kind: 'calm' }, list, moments)).toMatchObject({ kind: 'compare', anchor: { level: 2 } });
  });

  it('bleibt offen bei „Weiß nicht“ und bei leerer Auswahl', () => {
    expect(answer(start(), { kind: 'unknown' }, list, moments)).toEqual({ kind: 'open' });
    expect(pick([]).kind).toBe('open');
  });

  it('ändert nichts außerhalb der Auswahl', () => {
    const result = pick(['g-kreisen'], emptyMoments());
    const selection: Selection = { kind: 'signs', ids: ['k-zittern'] };
    expect(answer(result, selection, list, moments)).toBe(result);
  });
});

describe('Gewählte Zeichen', () => {
  it('kommen mit Wortlaut und Gewicht, das stärkste zuerst', () => {
    expect(pickedFrom(list, ['v-knapp', 'k-herz-rast', 'k-schultern'])).toEqual([
      { id: 'k-herz-rast', text: 'Herz rast', weight: 7.5, group: 'koerper' },
      { id: 'v-knapp', text: 'Ich antworte knapp', weight: 4.5, group: 'verhalten' },
      { id: 'k-schultern', text: 'Verspannte Schultern oder Nacken', weight: 3, group: 'koerper' },
    ]);
  });
  it('übergehen Doppeltes und Unbekanntes', () => {
    expect(pickedFrom(list, ['k-zittern', 'k-zittern', 'gibt-es-nicht']).map((s) => s.id)).toEqual(['k-zittern']);
  });
  it('kennen „Ich spüre gerade nichts“ auch außerhalb der eigenen Liste', () => {
    expect(pickedFrom(list, [NOTHING.id])[0]).toMatchObject({ weight: 9.5 });
  });
  it('zählen mit eigener Einordnung', () => {
    const own = { ...mine, timing: { 'k-zittern': 'spaet' as const } };
    expect(pickedFrom(listed(own), ['k-zittern'])[0]!.weight).toBe(8.5);
  });
});

describe('Satz unter dem Ergebnis', () => {
  it('nennt das stärkste Zeichen', () => {
    expect(reason(pickedFrom(list, ['k-schwitzen', 'k-herz-rast']))).toBe('Am meisten zählt: Herz rast.');
  });
  it('sagt bei einem einzigen Zeichen, dass es grob ist', () => {
    expect(reason(pickedFrom(list, ['k-schwitzen']))).toBe('Nur ein Zeichen, also eher grob.');
  });
});

describe('Genauer benannt', () => {
  const extra = listed({ ...mine, known: [...mine.known!, 'k-schweiss-kalt'] });
  const result = answer(start(), { kind: 'signs', ids: ['k-schwitzen', 'v-knapp', 'd-warten'] }, extra, emptyMoments());

  it('tauscht das Zeichen und rechnet neu', () => {
    const next = swap(result, 'k-schwitzen', 'k-schweiss-kalt', extra);
    expect(next.kind).toBe('result');
    if (next.kind !== 'result') return;
    expect(next.signs.map((s) => s.id)).toContain('k-schweiss-kalt');
    expect(next.signs.map((s) => s.id)).not.toContain('k-schwitzen');
    expect(next.note).toBe(reason(next.signs));
  });
  it('lässt alles, wie es ist, wenn das Zeichen nicht gewählt war', () => {
    expect(swap(result, 'k-zittern', 'k-schweiss-kalt', extra)).toBe(result);
    expect(swap({ kind: 'pick' }, 'a', 'b', extra)).toEqual({ kind: 'pick' });
  });
});

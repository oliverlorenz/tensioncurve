import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answer, start, type Step } from './flow';
import { emptyMoments } from './moments';
import { emptyMine, listed, loadMine, similar, type Listed, type Mine } from './mysigns';
import { loadAssessments, setReview, useReminder } from './review';
import { back, begin, go, refine, saveFix, setLevel, type Session } from './session';
import { useBackend } from './storage';

const IDS = ['k-herz-rast', 'k-schwitzen'];
let mine: Mine;

const result = (ids: readonly string[]): Step => answer(start(), { kind: 'signs', ids }, listed(mine), emptyMoments());
const showResult = (ids = IDS): Session => go(begin(), result(ids));
/** Wie die Vorschläge unter dem Ergebnis: verwandte Zeichen, auch außerhalb der eigenen Liste. */
const sign = (id: string): Listed => similar(mine, IDS).find((s) => s.id === id)!;

beforeEach(async () => {
  const store = new Map<string, string>();
  useBackend({
    keys: () => [...store.keys()],
    get: (k) => store.get(k) ?? null,
    set: (k, v) => void store.set(k, v),
    remove: (k) => void store.delete(k),
  });
  useReminder({ allow: vi.fn(async () => true), plan: vi.fn(async () => {}), cancel: vi.fn(async () => {}) });
  await setReview(true);
  mine = emptyMine();
});

describe('go und back', () => {
  it('merkt sich ein Ergebnis und vergisst es mit Zurück', () => {
    const s = showResult();
    expect(s.step.kind).toBe('result');
    expect(loadAssessments().map((a) => a.at)).toEqual([s.recorded]);
    const b = back(s, mine)!;
    expect(b.session.step).toEqual(start());
    expect(b.session.history).toEqual([]);
    expect(loadAssessments()).toEqual([]);
  });

  it('gibt auf dem ersten Schritt null zurück', () => {
    expect(back(begin(), mine)).toBeNull();
  });

  it('merkt sich nur Ergebnisse', () => {
    expect(go(begin(), { kind: 'open' }).recorded).toBeNull();
  });
});

describe('setLevel', () => {
  it('lernt bei den stärksten Zeichen, speichert aber erst mit saveFix (Issue #134)', () => {
    const s = showResult();
    const { session, mine: next } = setLevel(s, mine, 10);
    expect(session.step.kind === 'result' && session.step.range).toEqual({ low: 9, high: 10 });
    expect(Object.keys(next.learned).sort()).toEqual([...IDS].sort());
    expect(loadMine().learned).toEqual({});
    expect(loadAssessments()[0]).not.toHaveProperty('corrected');
    expect(saveFix(session)).toBe(true);
    expect(loadMine().learned).toEqual(next.learned);
    expect(loadAssessments()[0]).toMatchObject({ corrected: true, low: 9, high: 10 });
  });

  it('saveFix speichert nichts ohne Korrektur', () => {
    expect(saveFix(showResult())).toBe(false);
    expect(loadMine().learned).toEqual({});
  });

  it('rechnet bei mehrfachem Tippen vom Stand vor der ersten Korrektur', () => {
    const s = showResult();
    const once = setLevel(s, mine, 2);
    const twice = setLevel(setLevel(s, mine, 9).session, mine, 2);
    expect(twice.mine).toEqual(once.mine);
  });

  it('lässt die Liste wie vorher, wenn das Level der Mitte entspricht', () => {
    const s = showResult();
    const away = setLevel(s, mine, 10);
    const mid = s.step.kind === 'result' ? Math.round((s.step.range.low + s.step.range.high) / 2) : 0;
    expect(setLevel(away.session, away.mine, mid).mine).toEqual(mine);
  });

  it('wird mit Zurück rückgängig gemacht', () => {
    const corrected = setLevel(showResult(), mine, 10);
    const b = back(corrected.session, corrected.mine)!;
    expect(b.mine).toEqual(mine);
    expect(loadMine().learned).toEqual({});
  });

  it('ändert nichts außerhalb eines Ergebnisses', () => {
    const s = begin();
    expect(setLevel(s, mine, 5)).toEqual({ session: s, mine });
  });
});

describe('refine', () => {
  it('tauscht das stärkste Zeichen, nimmt die Korrektur zurück und merkt sich neu', () => {
    const corrected = setLevel(showResult(), mine, 10);
    const before = loadAssessments()[0]!.at;
    const { session, mine: next } = refine(corrected.session, corrected.mine, sign('k-herzklopfen'));
    expect(next).toEqual(mine);
    expect(session.fix).toBeNull();
    expect(session.step.kind === 'result' && session.step.signs.map((x) => x.id)).toContain('k-herzklopfen');
    expect(loadAssessments().map((a) => a.at)).toEqual([session.recorded]);
    expect(session.recorded).not.toBeNull();
    expect(loadAssessments().some((a) => a.at === before && a.corrected)).toBe(false);
  });

  it('ändert nichts außerhalb eines Ergebnisses', () => {
    const s = begin();
    expect(refine(s, mine, sign('k-herzklopfen'))).toEqual({ session: s, mine });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AHEAD, nudgeHours, nudgeTimes, replanNudges, setNudge, useNudger, type Nudger } from './nudge';
import { useBackend } from './storage';

const nudger = { allow: vi.fn(async () => true), plan: vi.fn(async (_: Date[]) => {}), cancel: vi.fn(async () => {}) } satisfies Nudger;
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

beforeEach(() => {
  const store = new Map<string, string>();
  useBackend({
    keys: () => [...store.keys()],
    get: (k) => store.get(k) ?? null,
    set: (k, v) => void store.set(k, v),
    remove: (k) => void store.delete(k),
  });
  vi.clearAllMocks();
  nudger.allow.mockResolvedValue(true);
  useNudger(nudger);
});

describe('Zeitpunkte', () => {
  it('folgen im gewählten Abstand', () => {
    expect(nudgeTimes(at(17, 10).getTime(), 2, 3)).toEqual([at(17, 12), at(17, 14), at(17, 16)]);
  });
  it('überspringen die Nacht', () => {
    expect(nudgeTimes(at(17, 17, 30).getTime(), 2, 3)).toEqual([at(17, 19, 30), at(18, 9), at(18, 11)]);
    expect(nudgeTimes(at(17, 23).getTime(), 1, 1)).toEqual([at(18, 9)]);
  });
  it('einmal am Tag zur gleichen Zeit', () => {
    expect(nudgeTimes(at(17, 12).getTime(), 24, 2)).toEqual([at(18, 12), at(19, 12)]);
  });
  it('plant eine feste Zahl im Voraus und nichts, wenn aus', () => {
    expect(nudgeTimes(at(17, 10).getTime(), 1)).toHaveLength(AHEAD);
    expect(nudgeTimes(at(17, 10).getTime(), 0)).toEqual([]);
  });
});

describe('Einstellung', () => {
  it('fragt nach der Erlaubnis und plant ab jetzt', async () => {
    expect(await setNudge(3)).toBe(true);
    expect(nudgeHours()).toBe(3);
    expect(nudger.plan).toHaveBeenCalledTimes(1);
    expect(nudger.plan.mock.calls[0]?.[0]).toHaveLength(AHEAD);
  });
  it('bleibt aus, wenn Mitteilungen nicht erlaubt sind', async () => {
    nudger.allow.mockResolvedValue(false);
    expect(await setNudge(3)).toBe(false);
    expect(nudgeHours()).toBe(0);
    expect(nudger.plan).not.toHaveBeenCalled();
  });
  it('sagt beim Ausschalten alles ab', async () => {
    await setNudge(3);
    expect(await setNudge(0)).toBe(true);
    expect(nudgeHours()).toBe(0);
    expect(nudger.cancel).toHaveBeenCalled();
  });
  it('plant nach einer Einschätzung neu, aber nur wenn eingeschaltet', async () => {
    replanNudges(at(17, 10).getTime());
    expect(nudger.plan).not.toHaveBeenCalled();
    await setNudge(2);
    replanNudges(at(17, 10).getTime());
    expect(nudger.plan).toHaveBeenLastCalledWith(nudgeTimes(at(17, 10).getTime(), 2));
  });
  it('gibt es im Browser nicht', async () => {
    await setNudge(2);
    useNudger(null);
    expect(nudgeHours()).toBe(0);
    expect(await setNudge(2)).toBe(false);
    expect(await setNudge(0)).toBe(true);
  });
});

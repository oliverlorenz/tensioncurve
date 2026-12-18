import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerReview,
  candidate,
  correct,
  forget,
  loadAssessments,
  record,
  reminderTime,
  reviewEnabled,
  setReview,
  useReminder,
  when,
  type Reminder,
} from './review';
import { deleteAll, useBackend } from './storage';

const reminder = { allow: vi.fn(async () => true), plan: vi.fn(async (_: Date) => {}), cancel: vi.fn(async () => {}) } satisfies Reminder;
const MID = { low: 4, high: 6 };
const NOW = new Date(2026, 11, 17, 17, 40).getTime();

beforeEach(() => {
  const store = new Map<string, string>();
  useBackend({
    keys: () => [...store.keys()],
    get: (k) => store.get(k) ?? null,
    set: (k, v) => void store.set(k, v),
    remove: (k) => void store.delete(k),
  });
  vi.clearAllMocks();
  reminder.allow.mockResolvedValue(true);
  useReminder(reminder);
});

describe('Uhrzeit', () => {
  const at = (h: number, m = 0) => reminderTime(new Date(2026, 11, 17, h, m).getTime());
  it('ist am nächsten Tag zur gleichen Zeit, aber nie nachts', () => {
    expect(at(17, 40)).toEqual(new Date(2026, 11, 18, 17, 40));
    expect(at(3)).toEqual(new Date(2026, 11, 18, 9));
    expect(at(23, 30)).toEqual(new Date(2026, 11, 18, 20));
  });
  it('stimmt auch am Monatsende und bei der Zeitumstellung', () => {
    expect(reminderTime(new Date(2026, 11, 31, 12).getTime())).toEqual(new Date(2027, 0, 1, 12));
    expect(reminderTime(new Date(2027, 2, 27, 12).getTime())).toEqual(new Date(2027, 2, 28, 12));
  });
  it('wird in Worten gesagt', () => {
    expect(when(NOW, new Date(2026, 11, 18, 9).getTime())).toBe('Gestern, 17:40 Uhr');
    expect(when(NOW, NOW)).toBe('Heute, 17:40 Uhr');
    expect(when(NOW, new Date(2026, 11, 20).getTime())).toBe('Donnerstag, 17. Dezember, 17:40 Uhr');
  });
});

describe('Merken', () => {
  it('speichert nichts, solange der Rückblick aus ist', () => {
    expect(record(MID, ['g-kreisen'], NOW)).toBeNull();
    expect(loadAssessments()).toEqual([]);
    expect(reminder.plan).not.toHaveBeenCalled();
  });
  it('bleibt aus, wenn Mitteilungen nicht erlaubt sind', async () => {
    reminder.allow.mockResolvedValue(false);
    expect(await setReview(true)).toBe(false);
    expect(reviewEnabled()).toBe(false);
  });
  it('plant, korrigiert und vergisst', async () => {
    await setReview(true);
    const id = record(MID, ['g-kreisen'], NOW)!;
    expect(reminder.plan).toHaveBeenLastCalledWith(new Date(2026, 11, 18, 17, 40));
    correct(id, { low: 6, high: 7 });
    expect(loadAssessments()).toMatchObject([{ at: NOW, low: 6, high: 7 }]);
    forget(id);
    expect(loadAssessments()).toEqual([]);
    expect(reminder.cancel).toHaveBeenCalled();
  });
  it('fragt nach einer Korrektur unter dem Ergebnis nicht noch einmal', async () => {
    await setReview(true);
    const id = record(MID, ['g-kreisen'], NOW)!;
    expect(candidate(loadAssessments())).not.toBeNull();
    correct(id, { low: 6, high: 8 });
    expect(loadAssessments()).toMatchObject([{ corrected: true }]);
    expect(candidate(loadAssessments())).toBeNull();
  });
  it('fragt nach sehr hoher Anspannung nicht', async () => {
    await setReview(true);
    record(MID, ['g-kreisen'], NOW);
    vi.clearAllMocks();
    record({ low: 9, high: 10 }, ['k-kaum'], NOW + 1000);
    expect(reminder.plan).not.toHaveBeenCalled();
    expect(reminder.cancel).toHaveBeenCalled();
    expect(candidate(loadAssessments())).toBeNull();
  });
  it('fragt nur einmal', async () => {
    await setReview(true);
    const id = record(MID, ['g-kreisen'], NOW)!;
    answerReview(id, { fit: 'passt' });
    answerReview(id, { sign: 'g-kreisen' });
    expect(loadAssessments()).toMatchObject([{ fit: 'passt', sign: 'g-kreisen' }]);
    expect(candidate(loadAssessments())).toBeNull();
  });
  it('verschwindet mit „Alles löschen“', async () => {
    await setReview(true);
    record(MID, ['g-kreisen'], NOW);
    deleteAll();
    expect(loadAssessments()).toEqual([]);
    expect(reviewEnabled()).toBe(false);
  });
  it('ist im Browser nicht verfügbar', async () => {
    useReminder(null);
    expect(await setReview(true)).toBe(false);
    expect(record(MID, ['g-kreisen'], NOW)).toBeNull();
  });
});

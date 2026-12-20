import { beforeEach, describe, expect, it, vi } from 'vitest';

const device = vi.hoisted(() => ({
  entries: new Map<string, string>(),
  listeners: new Map<string, (event: never) => void>(),
  fail: new Set<string>(),
  hang: new Set<string>(),
  /** Reihenfolge der Aufrufe an die Mitteilungen. */
  log: [] as string[],
  /** Hält das Planen auf, bis der Test es freigibt. */
  release: null as (() => void) | null,
}));
const call = vi.hoisted(() => async <T>(name: string, job: () => T): Promise<T> => {
  if (device.hang.has(name)) return new Promise(() => {});
  if (device.fail.has(name)) throw new Error(name);
  return job();
});

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    keys: () => call('keys', () => ({ keys: [...device.entries.keys()] })),
    get: ({ key }: { key: string }) => call('get', () => ({ value: device.entries.get(key) ?? null })),
    set: ({ key, value }: { key: string; value: string }) => call('set', () => void device.entries.set(key, value)),
    remove: ({ key }: { key: string }) => call('remove', () => void device.entries.delete(key)),
  },
}));
vi.mock('@capacitor/app', () => ({
  App: {
    minimizeApp: vi.fn(async () => {}),
    addListener: (name: string, f: (event: never) => void) => call(name, () => void device.listeners.set(name, f)),
  },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    addListener: (name: string, f: (event: never) => void) => call(name, () => void device.listeners.set(name, f)),
    requestPermissions: async () => ({ display: 'granted' }),
    checkPermissions: async () => ({ display: 'granted' }),
    createChannel: async () => {},
    schedule: () => new Promise<void>((resolve) => (device.release = () => (device.log.push('schedule'), resolve()))),
    cancel: async () => void device.log.push('cancel'),
  },
}));

const web = new Map<string, string>();
const PERSON = 'tensioncurve.person';
const kim = { name: 'Kim', phone: '112' };
const empty = { name: '', phone: '' };

/** Frisch geladene Module, wie bei einem Neustart der App. */
async function startApp() {
  vi.resetModules();
  const storage = await import('./storage');
  storage.useNoBackend();
  await (await import('./native')).prepare();
  return storage;
}

beforeEach(() => {
  for (const part of [device.entries, device.listeners, device.fail, device.hang, web]) part.clear();
  device.log.length = 0;
  device.release = null;
  vi.useRealTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => web.get(k) ?? null,
    setItem: (k: string, v: string) => void web.set(k, v),
    removeItem: (k: string) => void web.delete(k),
  });
});

describe('Speicher der App', () => {
  it('liest vorhandene Einträge und speichert neue', async () => {
    device.entries.set(PERSON, JSON.stringify(kim));
    const s = await startApp();
    expect(s.loadFields('person', empty, 40)).toEqual(kim);
    expect(await s.confirmed(() => s.saveFields('moments', { ruhig: 'See' }))).toBe(true);
    expect(device.entries.has('tensioncurve.moments')).toBe(true);
  });

  it('meldet gescheitertes Speichern und behält den alten Stand', async () => {
    device.entries.set(PERSON, JSON.stringify(kim));
    const s = await startApp();
    device.fail.add('set');
    expect(await s.confirmed(() => s.saveFields('person', { name: 'Alex', phone: '110' }))).toBe(false);
    expect(s.loadFields('person', empty, 40)).toEqual(kim);
  });

  it('bestätigt Löschen erst, wenn die Einträge weg sind', async () => {
    device.entries.set(PERSON, JSON.stringify(kim));
    const s = await startApp();
    device.fail.add('remove');
    expect(await s.confirmed(s.deleteAll)).toBe(false);
    expect(s.loadFields('person', empty, 40)).toEqual(kim);
    device.fail.clear();
    expect(await s.confirmed(s.deleteAll)).toBe(true);
    expect(device.entries.size).toBe(0);
  });

  it.each(['fail', 'hang'] as const)('schreibt nichts in localStorage, wenn er nicht lesbar ist (%s)', async (how) => {
    if (how === 'hang') vi.useFakeTimers();
    device[how].add('keys');
    const starting = startApp();
    if (how === 'hang') {
      await vi.waitFor(() => expect(device.listeners.size).toBe(3));
      await vi.advanceTimersByTimeAsync(3000);
    }
    const s = await starting;
    expect(s.storageReadable()).toBe(false);
    expect(await s.confirmed(() => s.saveFields('person', kim))).toBe(false);
    expect(await s.confirmed(s.deleteAll)).toBe(false);
    expect(web.size).toBe(0);
  });

  it('nimmt einen neuen Eintrag zurück, wenn er nicht gespeichert werden kann', async () => {
    const s = await startApp();
    device.fail.add('set');
    expect(await s.confirmed(() => s.saveFields('person', kim))).toBe(false);
    expect(s.loadFields('person', empty, 40)).toEqual(empty);
  });
});

type Tap = (e: { actionId: string; notification: { id: number } }) => void;

describe('Mitteilungen', () => {
  it('sagt eine Mitteilung erst ab, wenn das Planen fertig ist', async () => {
    await startApp();
    const review = await import('./review');
    expect(await review.setReview(true)).toBe(true);
    review.record({ low: 4, high: 6 }, ['g-kreisen']);
    const cancelled = review.cancelReminder();
    await vi.waitFor(() => expect(device.release).not.toBeNull());
    expect(device.log).toEqual([]);
    device.release!();
    await cancelled;
    expect(device.log).toEqual(['schedule', 'cancel']);
  });

  it('öffnet beim Tippen auf die Mitteilung den Rückblick', async () => {
    await startApp();
    const opened = vi.fn();
    (await import('./signals')).handle({ back: () => true, start: () => {}, review: opened });
    const tap = device.listeners.get('localNotificationActionPerformed') as unknown as Tap;
    tap({ actionId: 'dismiss', notification: { id: 1 } });
    tap({ actionId: 'tap', notification: { id: 1 } });
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('ersetzt geplante Erinnerungen, statt sie zu verdoppeln', async () => {
    await startApp();
    const nudge = await import('./nudge');
    expect(await nudge.setNudge(2)).toBe(true);
    await vi.waitFor(() => expect(device.release).not.toBeNull());
    device.release!();
    await vi.waitFor(() => expect(device.log).toEqual(['cancel', 'schedule']));
  });

  it('startet beim Tippen auf die Erinnerung eine neue Einschätzung', async () => {
    await startApp();
    const started = vi.fn();
    const opened = vi.fn();
    (await import('./signals')).handle({ back: () => true, start: started, review: opened });
    const tap = device.listeners.get('localNotificationActionPerformed') as unknown as Tap;
    tap({ actionId: 'tap', notification: { id: 100 } });
    expect(started).toHaveBeenCalledTimes(1);
    expect(opened).not.toHaveBeenCalled();
  });
});

describe('Start', () => {
  it('verbindet Zurück-Geste und Kachel auch ohne Mitteilungen', async () => {
    device.fail.add('localNotificationActionPerformed');
    const s = await startApp();
    expect([...device.listeners.keys()].sort()).toEqual(['appUrlOpen', 'backButton']);
    expect(s.storageReadable()).toBe(true);
  });

  it('liest den Speicher auch ohne Zurück-Geste', async () => {
    device.fail.add('backButton');
    device.entries.set(PERSON, JSON.stringify(kim));
    const s = await startApp();
    expect(s.loadFields('person', empty, 40)).toEqual(kim);
    expect(device.listeners.has('appUrlOpen')).toBe(true);
  });
});

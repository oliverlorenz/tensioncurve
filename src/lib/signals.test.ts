import { beforeEach, expect, it, vi } from 'vitest';

/** Frisch geladen, wie bei einem Start der App. */
const load = async () => {
  vi.resetModules();
  return import('./signals');
};

beforeEach(() => vi.resetModules());

it('liefert ein Signal von vor dem Start genau einmal aus', async () => {
  const { handle, signals } = await load();
  // Start über die Mitteilung: Das Signal kommt, bevor die Oberfläche bereit ist.
  signals.review();
  const review = vi.fn();
  handle({ back: () => false, start: () => {}, review });
  expect(review).not.toHaveBeenCalled();
  await Promise.resolve();
  expect(review).toHaveBeenCalledTimes(1);
  handle({ back: () => false, start: () => {}, review });
  await Promise.resolve();
  expect(review).toHaveBeenCalledTimes(1);
});

it('gibt Signale nach dem Start sofort weiter', async () => {
  const { handle, signals } = await load();
  const start = vi.fn();
  handle({ back: () => true, start, review: () => {} });
  signals.start();
  expect(start).toHaveBeenCalledTimes(1);
  expect(signals.back()).toBe(true);
});

it('kennt ohne Oberfläche keinen Schritt zurück', async () => {
  const { signals } = await load();
  expect(signals.back()).toBe(false);
});

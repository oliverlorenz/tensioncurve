import { beforeEach, expect, it, vi } from 'vitest';

const load = async () => {
  vi.resetModules();
  return import('./update');
};

beforeEach(() => vi.resetModules());

it('meldet eine neue Version, die vor der Oberfläche da war', async () => {
  const { announceUpdate, onUpdate } = await load();
  const apply = vi.fn();
  announceUpdate(apply);
  const seen = vi.fn();
  onUpdate(seen);
  expect(seen).toHaveBeenCalledWith(apply);
});

it('meldet eine neue Version, die später kommt', async () => {
  const { announceUpdate, onUpdate } = await load();
  const seen = vi.fn();
  onUpdate(seen);
  expect(seen).not.toHaveBeenCalled();
  const apply = vi.fn();
  announceUpdate(apply);
  expect(seen).toHaveBeenCalledWith(apply);
});

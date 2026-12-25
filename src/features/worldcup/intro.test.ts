import { beforeEach, expect, it, vi } from 'vitest';
beforeEach(() => vi.resetModules());
it('claims once when storage is blocked and preserves the stored first-display marker', async () => {
  const { claimIntroduction } = await import('./intro');
  const storage = {
    getItem: vi.fn(() => {
      throw new Error('blocked');
    }),
    setItem: vi.fn(),
  };
  expect(claimIntroduction('v1', storage)).toBe(true);
  expect(claimIntroduction('v1', storage)).toBe(false);
  vi.resetModules();
  const next = await import('./intro');
  expect(
    next.claimIntroduction('v1', { getItem: () => '1', setItem: vi.fn() }),
  ).toBe(false);
  vi.resetModules();
  const fresh = await import('./intro');
  const setItem = vi.fn();
  expect(fresh.claimIntroduction('v1', { getItem: () => null, setItem })).toBe(
    true,
  );
  expect(setItem).toHaveBeenCalledWith('geupjido.worldcup.intro.v1', '1');
});
it('shows the window explanation once to a visitor who saw the old one, and the other way round', async () => {
  const { claimIntroduction } = await import('./intro');
  const saved = new Map([['geupjido.worldcup.intro.v1', '1']]);
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  expect(claimIntroduction('v2', storage)).toBe(true);
  expect(claimIntroduction('v2', storage)).toBe(false);
  expect(saved.get('geupjido.worldcup.intro.v2')).toBe('1');
  expect(claimIntroduction('v1', storage)).toBe(false);
  vi.resetModules();
  const fresh = await import('./intro');
  saved.delete('geupjido.worldcup.intro.v1');
  expect(fresh.claimIntroduction('v1', storage)).toBe(true);
});

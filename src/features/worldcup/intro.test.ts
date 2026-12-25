import { afterEach, beforeEach, expect, it, vi } from 'vitest';
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

it('remembers each explanation by the screen it was shown on', async () => {
  const { hasSeenIntroduction, markIntroduction } = await import('./intro');
  expect(hasSeenIntroduction('v1')).toBe(false);
  markIntroduction('v1');
  expect(localStorage.getItem('geupjido.worldcup.intro.v1')).toBe('1');
  expect(hasSeenIntroduction('v1')).toBe(true);
  expect(hasSeenIntroduction('v2')).toBe(false);
  markIntroduction('v2');
  expect(localStorage.getItem('geupjido.worldcup.intro.v2')).toBe('1');
  vi.resetModules();
  const fresh = await import('./intro');
  expect(fresh.hasSeenIntroduction('v1')).toBe(true);
  expect(fresh.hasSeenIntroduction('v2')).toBe(true);
});
it.each(['getItem', 'setItem'] as const)(
  'remembers within the page when %s is blocked',
  async (method) => {
    const { hasSeenIntroduction, markIntroduction } = await import('./intro');
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(hasSeenIntroduction('v2')).toBe(false);
    markIntroduction('v2');
    expect(hasSeenIntroduction('v2')).toBe(true);
    expect(hasSeenIntroduction('v1')).toBe(false);
  },
);

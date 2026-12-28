import { afterEach, beforeEach, expect, it, vi } from 'vitest';
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

it('remembers the explanation, but not the one of the screen before it', async () => {
  // Left by the play that the windows replaced.
  localStorage.setItem('geupjido.worldcup.intro.v1', '1');
  const { hasSeenIntroduction, markIntroduction } = await import('./intro');
  expect(hasSeenIntroduction()).toBe(false);
  markIntroduction();
  expect(localStorage.getItem('geupjido.worldcup.intro.v2')).toBe('1');
  vi.resetModules();
  expect((await import('./intro')).hasSeenIntroduction()).toBe(true);
});
it.each(['getItem', 'setItem'] as const)(
  'remembers within the page when %s is blocked',
  async (method) => {
    const { hasSeenIntroduction, markIntroduction } = await import('./intro');
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(hasSeenIntroduction()).toBe(false);
    markIntroduction();
    expect(hasSeenIntroduction()).toBe(true);
  },
);

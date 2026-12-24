import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let store: typeof import('./seen-results');
/** A fresh module is a fresh page: only localStorage survives. */
const openPage = async () => {
  vi.resetModules();
  store = await import('./seen-results');
};
beforeEach(async () => {
  localStorage.clear();
  await openPage();
});
afterEach(() => vi.unstubAllGlobals());

it('remembers a result for its own day only, also after a reload', async () => {
  expect(store.hasSeen('thirty', '2026-12-24')).toBe(false);
  store.markSeen('thirty', '2026-12-24');
  expect(store.hasSeen('thirty', '2026-12-24')).toBe(true);
  expect(store.hasSeen('sixty', '2026-12-24')).toBe(false);
  await openPage();
  expect(store.hasSeen('thirty', '2026-12-24')).toBe(true);
  expect(store.hasSeen('thirty', '2026-12-25')).toBe(false);
});
it('remembers within the page when storage throws', () => {
  const blocked = () => {
    throw new DOMException('blocked', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  expect(store.hasSeen('sixty', '2026-12-24')).toBe(false);
  store.markSeen('sixty', '2026-12-24');
  expect(store.hasSeen('sixty', '2026-12-24')).toBe(true);
  expect(store.hasSeen('sixty', '2026-12-25')).toBe(false);
});

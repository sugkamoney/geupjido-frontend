import { afterEach, expect, test, vi } from 'vitest';
import { fixtures } from './fixtures';
import { createDefaultMapAdapter } from './map-provider';
import type { ExplorationData } from './types';

afterEach(() => {
  vi.unstubAllEnvs();
  delete window.__GJD_MAP__;
});

test('createDefaultMapAdapter installs the e2e hook for the adapter it creates', () => {
  vi.stubEnv('VITE_E2E_HOOKS', '1');
  vi.stubEnv('VITE_MAP_PROVIDER', 'fixture');
  const adapter = createDefaultMapAdapter(
    fixtures as unknown as ExplorationData,
  );
  expect(window.__GJD_MAP__?.kind).toBe('fixture');
  expect(window.__GJD_MAP__?.camera()).toEqual(adapter.getSnapshot());
});

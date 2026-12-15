import { afterEach, expect, test, vi } from 'vitest';
import { installMapHook } from './e2e-hook';
import type { Camera, MapAdapter, MapStatus } from './types';

const fakeAdapter = (
  camera: Camera = { center: { lat: 37.5, lng: 127 }, zoom: 11, revision: 0 },
  status: MapStatus = 'loading',
) =>
  ({
    kind: 'naver',
    getSnapshot: () => camera,
    getStatus: () => status,
  }) as unknown as MapAdapter;

afterEach(() => {
  vi.unstubAllEnvs();
  delete window.__GJD_MAP__;
});

test('exposes camera and status when VITE_E2E_HOOKS is 1', () => {
  vi.stubEnv('VITE_E2E_HOOKS', '1');
  installMapHook(
    fakeAdapter(
      { center: { lat: 37.5, lng: 127 }, zoom: 13, revision: 1 },
      'ready',
    ),
  );
  expect(window.__GJD_MAP__?.kind).toBe('naver');
  expect(window.__GJD_MAP__?.camera().zoom).toBe(13);
  expect(window.__GJD_MAP__?.status()).toBe('ready');
});

test('does not expose the hook without VITE_E2E_HOOKS', () => {
  vi.stubEnv('VITE_E2E_HOOKS', '');
  installMapHook(fakeAdapter());
  expect(window.__GJD_MAP__).toBeUndefined();
});

test('the last installed adapter wins', () => {
  vi.stubEnv('VITE_E2E_HOOKS', '1');
  installMapHook(fakeAdapter(undefined, 'loading'));
  installMapHook(fakeAdapter(undefined, 'auth-error'));
  expect(window.__GJD_MAP__?.status()).toBe('auth-error');
});

import type { Page } from '@playwright/test';

export type MapCamera = {
  center: { lat: number; lng: number };
  zoom: number;
  revision: number;
};

type HookWindow = Window & {
  __GJD_MAP__?: { camera: () => MapCamera; status: () => string };
};

/** VITE_E2E_HOOKS=1 빌드가 노출한 지도 카메라를 읽는다. */
export function readCamera(page: Page): Promise<MapCamera> {
  return page.evaluate(() => {
    const hook = (window as HookWindow).__GJD_MAP__;
    if (!hook)
      throw new Error(
        '지도 훅이 없습니다. VITE_E2E_HOOKS=1 빌드인지 확인하세요.',
      );
    return hook.camera();
  });
}

/** 지도 adapter 상태가 ready가 될 때까지 기다린다. */
export async function waitForMapReady(
  page: Page,
  timeout = 30_000,
): Promise<void> {
  await page.waitForFunction(
    () => (window as HookWindow).__GJD_MAP__?.status() === 'ready',
    undefined,
    { timeout },
  );
}

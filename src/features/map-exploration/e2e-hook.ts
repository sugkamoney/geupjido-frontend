import type { Camera, MapAdapter, MapStatus } from './types';

/** 유즈케이스 E2E가 canvas 밖에서 지도 상태를 읽는 훅. `VITE_E2E_HOOKS=1` 빌드에서만 노출한다. */
export type MapHook = {
  kind: MapAdapter['kind'];
  camera: () => Camera;
  status: () => MapStatus;
};

declare global {
  interface Window {
    __GJD_MAP__?: MapHook;
  }
}

export function installMapHook(adapter: MapAdapter): void {
  if (import.meta.env.VITE_E2E_HOOKS !== '1') return;
  window.__GJD_MAP__ = {
    kind: adapter.kind,
    camera: () => adapter.getSnapshot(),
    status: () => adapter.getStatus(),
  };
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_NAVER_MAP_CLIENT_ID?: string;
  readonly VITE_MAP_PROVIDER?: 'naver' | 'fixture';
  /** 유즈케이스 E2E 빌드에서만 '1'. 지도 상태 훅을 노출한다. */
  readonly VITE_E2E_HOOKS?: '1';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

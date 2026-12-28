import { defineConfig, devices } from '@playwright/test';

import { e2eApiUrl } from './e2e/usecases/helpers/backend-url';

// 유즈케이스 E2E: 실제 NAVER 지도 빌드 + 백엔드 격리 E2E 환경(compose.e2e.yml, localhost:18080).
// 기존 fixture E2E(playwright.config.ts)와 분리한다.
// origin은 NAVER Client ID 등록·백엔드 E2E CORS 허용 출처인 localhost:5173이다(127.0.0.1 아님).
// /api는 vite preview 프록시로 격리 API에 보내 페이지와 같은 출처 쿠키(gjd_uid)를 쓴다.
// QA_PORT는 helper 자체 테스트처럼 실제 지도·백엔드를 쓰지 않는 실행에서 5173이 점유됐을 때만 바꾼다.
const E2E_API_URL = e2eApiUrl(); // .env.local을 먼저 읽는다(qa:backend:*와 같은 포트).
const port = Number(process.env.QA_PORT ?? 5173);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e/usecases',
  globalSetup: './e2e/usecases/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['json', { outputFile: 'qa/report/playwright.json' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  // 제어 시각·대진 난수가 인스턴스 전체에 걸리므로 worker는 1개다. 각 테스트는 시작 전 /__e2e/reset으로 같은 빈 상태에서 돈다.
  // dependencies는 쓰지 않는다: desktop에 실패(known_issue 포함)가 하나라도 있으면 mobile 전체가 skip된다.
  projects: [
    {
      name: 'desktop-chromium',
      testIgnore: /[\\/]tablet[^\\/]*\.spec/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'mobile-chromium',
      testIgnore: /[\\/]tablet[^\\/]*\.spec/,
      use: { ...devices['Pixel 7'] },
    },
    {
      // 가로 1024×768. 세로(768×1024)는 테스트가 창 크기를 바꿔 확인한다.
      name: 'tablet-chromium',
      testMatch: /[\\/]tablet[^\\/]*\.spec/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `pnpm exec cross-env NODE_ENV=production VITE_MAP_PROVIDER=naver VITE_E2E_HOOKS=1 MAP_API_PROXY_TARGET=${E2E_API_URL} pnpm exec vite build --outDir dist-usecase && pnpm exec cross-env MAP_API_PROXY_TARGET=${E2E_API_URL} vite preview --outDir dist-usecase --host localhost --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

import { defineConfig, devices } from '@playwright/test';

// 유즈케이스 E2E: 실제 NAVER 지도 빌드 + 로컬 백엔드. 기존 fixture E2E(playwright.config.ts)와 분리한다.
// origin은 NAVER Client ID 등록·백엔드 CORS 기준인 localhost:5173이다(127.0.0.1 아님).
// QA_PORT는 helper 자체 테스트처럼 실제 지도·백엔드를 쓰지 않는 실행에서 5173이 점유됐을 때만 바꾼다.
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
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      // 타임라인 표시 경계(전체 선택 0→4→5건)는 데스크톱이 빈 DB에서 먼저 확인한다.
      dependencies: ['desktop-chromium'],
    },
  ],
  webServer: {
    command: `pnpm exec cross-env NODE_ENV=production VITE_MAP_PROVIDER=naver VITE_E2E_HOOKS=1 MAP_API_PROXY_TARGET=http://localhost:8080 pnpm exec vite build --outDir dist-usecase && pnpm exec cross-env MAP_API_PROXY_TARGET=http://localhost:8080 vite preview --outDir dist-usecase --host localhost --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

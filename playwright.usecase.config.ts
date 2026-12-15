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
  // workers 1에서 프로젝트는 선언 순서대로 돈다. desktop이 먼저 돌아 a-timeline.spec.ts가 빈 DB(전체 선택 0건)에서 시작한다.
  // dependencies는 쓰지 않는다: desktop에 실패(known_issue 포함)가 하나라도 있으면 mobile 전체가 skip된다.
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
    },
  ],
  webServer: {
    command: `pnpm exec cross-env NODE_ENV=production VITE_MAP_PROVIDER=naver VITE_E2E_HOOKS=1 MAP_API_PROXY_TARGET=http://localhost:8080 pnpm exec vite build --outDir dist-usecase && pnpm exec cross-env MAP_API_PROXY_TARGET=http://localhost:8080 vite preview --outDir dist-usecase --host localhost --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

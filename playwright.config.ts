import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
const errorPort = port + 1;
const fixtureUrl = `http://127.0.0.1:${port}`;
const errorUrl = `http://127.0.0.1:${errorPort}`;

// E2E 빌드는 타입 검사(tsc -b) 없이 vite build만 호출한다. 타입 검사는 `pnpm check` 담당.
// naver-error 빌드는 가짜 ID를 쓰고 테스트가 oapi.map.naver.com을 route로 막는다.
const serve = (env: string, dir: string, p: number) =>
  `pnpm exec cross-env NODE_ENV=production ${env} pnpm exec vite build --outDir dist-e2e/${dir} && pnpm exec vite preview --outDir dist-e2e/${dir} --host 127.0.0.1 --port ${p} --strictPort`;

export default defineConfig({
  testDir: './e2e',
  // 유즈케이스 E2E는 playwright.usecase.config.ts가 로컬 백엔드로 따로 실행한다.
  testIgnore: ['**/usecases/**', /smoothness\//],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: fixtureUrl, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop-chromium',
      testIgnore: [
        /naver-error/,
        /[\\/]tablet[^\\/]*\.spec/,
        /usecases\//,
        /smoothness\//,
      ],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'mobile-chromium',
      testIgnore: [
        /naver-error/,
        /[\\/]tablet[^\\/]*\.spec/,
        /usecases\//,
        /smoothness\//,
      ],
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'mobile-webkit',
      testIgnore: [
        /naver-error/,
        /[\\/]tablet[^\\/]*\.spec/,
        /usecases\//,
        /smoothness\//,
      ],
      use: { ...devices['iPhone 13'] },
    },
    {
      // 가로 1024×768. 세로(768×1024)는 테스트가 창 크기를 바꿔 확인한다.
      name: 'tablet-chromium',
      testMatch: /[\\/]tablet[^\\/]*\.spec/,
      testIgnore: [/usecases\//, /smoothness\//],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
      },
    },
    {
      // iPads run Safari. The size is that of tablet-chromium.
      name: 'tablet-webkit',
      testMatch: /[\\/]tablet[^\\/]*\.spec/,
      testIgnore: [/usecases\//, /smoothness\//],
      use: {
        ...devices['iPad (gen 7) landscape'],
        viewport: { width: 1024, height: 768 },
      },
    },
    {
      name: 'naver-error-chromium',
      testMatch: /naver-error/,
      testIgnore: [/usecases\//, /smoothness\//],
      use: { ...devices['Desktop Chrome'], baseURL: errorUrl },
    },
    {
      name: 'naver-error-webkit',
      testMatch: /naver-error/,
      testIgnore: [/usecases\//, /smoothness\//],
      use: { ...devices['iPhone 13'], baseURL: errorUrl },
    },
  ],
  webServer: [
    {
      command: serve('VITE_MAP_PROVIDER=fixture', 'fixture', port),
      url: fixtureUrl,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: serve(
        'VITE_MAP_PROVIDER=naver VITE_NAVER_MAP_CLIENT_ID=e2e-fake',
        'naver-error',
        errorPort,
      ),
      url: errorUrl,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

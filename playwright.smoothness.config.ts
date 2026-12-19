import { defineConfig, devices } from '@playwright/test';

// Smoothness probe (not a functional test): fixture build, mocked API with latency.
const port = 4273;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e/smoothness',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 120_000,
  use: { baseURL, video: 'on', trace: 'off' },
  outputDir: 'test-results/smoothness-artifacts',
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: `pnpm exec cross-env NODE_ENV=production VITE_MAP_PROVIDER=fixture pnpm exec vite build --outDir dist-e2e/smoothness && pnpm exec vite preview --outDir dist-e2e/smoothness --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

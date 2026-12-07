import { defineConfig, devices } from '@playwright/test';

const port = 4173;
// Point the tests at a deployed copy instead, e.g. BASE_URL=https://example.workers.dev pnpm test:e2e
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: live ?? `http://localhost:${port}`,
    trace: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // Lucas uses Zen, which is Firefox underneath.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: live
    ? undefined
    : {
        // Tests run against the production build so lazy loading behaves like it will in the wild.
        command: `pnpm exec vite preview --port ${port} --strictPort`,
        port,
        reuseExistingServer: !process.env.CI,
      },
});

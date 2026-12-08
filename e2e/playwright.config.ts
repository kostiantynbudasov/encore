import { defineConfig, devices } from '@playwright/test';
import { E2E, adminUrl, webUrl } from './env';

const apiUrl = `http://localhost:${E2E.apiPort}`;

/**
 * Runs the built apps against a dedicated `encore_e2e` database:
 * API on 3100, Web and Admin via `vite preview` proxying to it.
 * `pnpm build` must have run first (`pnpm verify` does that).
 */
export default defineConfig({
  testDir: 'tests',
  globalSetup: './global-setup.ts',
  // Tests share one stream and assert on real-time state, so they run in order.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'e2e', testMatch: /\.spec\.ts$/ },
    // ADR-006: load measurements, run on their own (`pnpm perf`); timing is too noisy to block
    // every change on, but the budgets catch a real regression.
    { name: 'perf', testMatch: /\.perf\.ts$/ },
  ],
  webServer: [
    {
      command: 'pnpm --filter @encore/api start',
      url: `${apiUrl}/api/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(E2E.apiPort),
        DATABASE_URL: E2E.databaseUrl,
        JWT_SECRET: 'e2e-secret',
        MODERATOR_ACCESS_CODE: E2E.accessCode,
        CORS_ORIGINS: `${webUrl},${adminUrl}`,
      },
    },
    {
      command: `pnpm --filter @encore/web exec vite preview --port ${E2E.webPort} --strictPort`,
      url: webUrl,
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_PROXY: apiUrl },
    },
    {
      command: `pnpm --filter @encore/admin exec vite preview --port ${E2E.adminPort} --strictPort`,
      url: adminUrl,
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_PROXY: apiUrl },
    },
  ],
});

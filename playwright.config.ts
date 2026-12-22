import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'node apps/web/node_modules/next/dist/bin/next dev apps/web -p 3100',
    url: 'http://localhost:3100/login',
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      FOLIO_ENABLE_DEV_AUTH_FIXTURE: '1',
      FOLIO_LOCAL_DB_DIR: '.local-data/pglite-e2e',
      FOLIO_SESSION_SIGNING_SECRET: 'playwright-e2e-isolated-signing-secret-2026',
    },
  },
});

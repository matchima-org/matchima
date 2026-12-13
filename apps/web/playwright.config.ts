import { defineConfig, devices } from '@playwright/test';

/**
 * E2E + screenshots run against a running stack (api :4000 with the seed, web :3000 in fake auth mode):
 *   docker compose -f compose.dev.yml up -d && pnpm db:seed && pnpm dev   →   pnpm --filter @matchima/web e2e
 * Set E2E_BASE_URL to point elsewhere.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

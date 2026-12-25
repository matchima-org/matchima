import { defineConfig, devices } from '@playwright/test';

/**
 * SITE_MODE=preview checks (DECISIONS MO-9-2). Starts its own web dev server on :3100 in preview mode, with its own
 * build dir, next to the normal stack (api :4000 with the seed must be running: `pnpm dev`).
 *   pnpm --filter @matchima/web e2e:preview
 */
export default defineConfig({
  testDir: './e2e-preview',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'next dev -p 3100',
    url: 'http://localhost:3100/health',
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      SITE_MODE: 'preview',
      NEXT_DIST_DIR: '.next-preview',
      API_URL: process.env.API_URL ?? 'http://localhost:4000',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3100',
      // the fake sign-in picker must not appear in preview even when the dev env asks for it
      NEXT_PUBLIC_AUTH_MODE: 'fake',
      // preview forces ลานสนทนา and ห้องสนทนาสด off, whatever their switches say
      BOARD_ENABLED: 'true',
      LIVE_ENABLED: 'true',
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

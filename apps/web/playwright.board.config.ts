import { defineConfig, devices } from '@playwright/test';

/**
 * ลานสนทนา with the switch on (docs/PRD.md §15). The normal e2e runs with it off (e2e/board-off.spec.ts), so this one
 * needs its own run of the local stack, with these in the environment of the api, the web and the seed:
 *   BOARD_ENABLED=true STORAGE_DRIVER=s3 BOARD_IMAGE_MAX_COUNT=3 BOARD_IMAGE_MAX_MB=5 BOARD_AUDIO_MAX_MINUTES=5
 *   BOARD_AUDIO_MAX_MB=8 BOARD_VIDEO_HOSTS=video.example.com BOARD_READER_DELAY_HOURS=48   (test values only)
 *   pnpm db:seed && pnpm dev   →   pnpm --filter @matchima/web e2e:board
 * E2E_BASE_URL and E2E_API_URL point elsewhere. scripts/ci-local.sh runs it after the normal e2e.
 */
export default defineConfig({
  testDir: './e2e-board',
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
    // recording in the browser: Chromium's own test microphone, no question to the user
    permissions: ['microphone', 'clipboard-read', 'clipboard-write'],
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

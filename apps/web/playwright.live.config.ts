import { defineConfig, devices } from '@playwright/test';

/**
 * ห้องสนทนาสด with the switch on (docs/PRD.md §16), with real sound: the open source LiveKit server on this computer,
 * no account and no key of anybody's. The normal e2e runs with the switch off (e2e/live-off.spec.ts), so this one needs
 * its own run of the local stack, with these in the environment of the api, the web and the seed:
 *   LIVE_ENABLED=true LIVE_AUDIO_PROVIDER=livekit LIVEKIT_URL=ws://127.0.0.1:55880 LIVEKIT_API_KEY=devkey
 *   LIVEKIT_API_SECRET=<the test value in scripts/livekit-local.yaml> LIVE_HOST_GRACE_SECONDS=15
 *   LIVE_ROOM_MAX_LISTENERS=50
 *   BOARD_ENABLED=true and its limits (playwright.board.config.ts)              (test values only)
 *   docker compose -f compose.dev.yml --profile live up -d livekit
 *   pnpm db:seed && pnpm dev   →   pnpm --filter @matchima/web e2e:live
 * E2E_BASE_URL and E2E_API_URL point elsewhere. scripts/ci-local.sh runs it last.
 */
export default defineConfig({
  testDir: './e2e-live',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    trace: 'retain-on-failure',
    // a button that never comes fails its test soon, and not at the end of the test's own time
    actionTimeout: 30_000,
    // Chromium's own test microphone, a short beep again and again. That sound waits for a press is e2e-live/helpers.ts.
    permissions: ['microphone', 'clipboard-read', 'clipboard-write'],
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

import { expect, test } from '@playwright/test';

/** Work order step 8: /support is behind SUPPORT_ENABLED, off by default; nothing links to it while off. */
test('/support is hidden while the flag is off (default)', async ({ page }) => {
  const r = await page.goto('/support');
  expect(r?.status()).toBe(404);
  for (const p of ['/', '/about', '/giving'] as const) {
    await page.goto(p);
    await expect(page.locator('a[href^="/support"]')).toHaveCount(0);
  }
});

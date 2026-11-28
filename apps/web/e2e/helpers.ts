import { type Page } from '@playwright/test';

/** Fake-mode login through the dev user picker (exactly what a developer clicks). */
export async function devLogin(page: Page, userId: string, next = '/') {
  await page.goto(`/dev/login?next=${encodeURIComponent(next)}`);
  await page
    .locator('form', { has: page.locator(`input[name="userId"][value="${userId}"]`) })
    .getByRole('button')
    .click();
  await page.waitForURL((u) => !u.pathname.startsWith('/dev/login'));
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

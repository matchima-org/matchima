import { expect, test } from '@playwright/test';

/** Step 0: old giving URLs (LINE messages, shares, bookmarks) still land on the moved pages, query kept. */
const CASES: [string, string][] = [
  ['/needs?category=MEDICAL', '/giving/needs?category=MEDICAL'],
  ['/needs/seed-need-open-electric', '/giving/needs/seed-need-open-electric'],
  ['/needs/seed-need-open-electric/give', '/giving/needs/seed-need-open-electric/give'],
  ['/temples', '/giving/temples'],
  ['/temples/seed-temple-1', '/giving/temples/seed-temple-1'],
  ['/report?target=NEED&id=x', '/giving/report?target=NEED&id=x'],
];

for (const [from, to] of CASES) {
  test(`redirect ${from} → ${to}`, async ({ request }) => {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers().location).toBe(to);
  });
}

test('old admin routes redirect (permanent) to /admin/giving/*', async ({ request }) => {
  for (const [from, to] of <[string, string][]>[
    ['/admin/identities?tab=receivers', '/admin/giving/identity?tab=receivers'],
    ['/admin/slips', '/admin/giving/slips'],
    ['/admin/overdue', '/admin/giving/overdue'],
    ['/admin/reports', '/admin/giving/reports'],
    ['/admin/stats', '/admin/giving/stats'],
  ]) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status(), from).toBe(308);
    expect(r.headers().location).toBe(to);
  }
});

test('a moved page renders at its new address', async ({ page }) => {
  await page.goto('/needs/seed-need-open-electric');
  await expect(page).toHaveURL(/\/giving\/needs\/seed-need-open-electric$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

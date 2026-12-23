import { expect, test } from '@playwright/test';
import { adminLoginUi, horizontalOverflow } from '../e2e/helpers';

const path = (url: string) => new URL(url).pathname;

test('moderating ลานสนทนา is a role of its own (owner decision 3)', async ({ page, browser }) => {
  // a Verifier without it: no menu row, no page, no api
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/giving');
  await expect(page.getByTestId('admin-nav').getByRole('link', { name: 'ลานสนทนา' })).toHaveCount(
    0,
  );
  await page.goto('/admin/board');
  expect(path(page.url())).toBe('/admin/giving');
  expect((await page.request.get('/bff-admin/admin/board/queue')).status()).toBe(403);

  // a moderator only: this page and nothing else
  const mod = await (await browser.newContext()).newPage();
  await adminLoginUi(mod, 'moderator@example.test');
  await mod.goto('/admin');
  expect(path(mod.url())).toBe('/admin/board');
  await expect(mod.getByTestId('admin-nav').getByRole('link')).toHaveText(['ลานสนทนา']);
  for (const p of ['/admin/giving', '/admin/audit', '/admin/members']) {
    await mod.goto(p);
    expect(path(mod.url()), p).toBe('/admin/board');
  }
  for (const p of ['/admin/queue', '/admin/audit', '/admin/slips'])
    expect((await mod.request.get(`/bff-admin${p}`)).ok(), p).toBe(false);
  expect((await mod.request.get('/bff-admin/admin/board/queue')).status()).toBe(200);

  // both roles: both menus
  const both = await (await browser.newContext()).newPage();
  await adminLoginUi(both, 'verifier-b@example.test');
  await both.goto('/admin/board');
  expect(path(both.url())).toBe('/admin/board');
  await expect(
    both.getByTestId('admin-nav').getByRole('link', { name: 'ลานสนทนา' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    both.getByTestId('admin-nav').getByRole('link', { name: 'Audit Log' }),
  ).toBeVisible();
});

test('the queue on a phone: the list first, then the item that was pressed', async ({ page }) => {
  await adminLoginUi(page, 'moderator@example.test');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/board?tab=review');
  await expect(page.getByTestId('queue-detail')).toBeHidden();
  await page.getByRole('link', { name: '[หัวข้อกระทู้]' }).first().click();
  await expect(page.getByTestId('queue-detail')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'อนุมัติ', exact: true })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

import { expect, test } from '@playwright/test';
import { adminLoginUi, devLogin } from './helpers';

/** Work order step 3: giving inside the one site frame, giving sub-menu, desktop give + my giving, one admin menu. */
const GIVING = [
  ['/giving', 'ภาพรวม'],
  ['/giving/needs', 'รายการร่วมบุญ'],
  ['/giving/needs/seed-need-open-medical', 'รายการร่วมบุญ'],
  ['/giving/needs/seed-need-open-medical/give', 'รายการร่วมบุญ'],
  ['/giving/temples', 'วัดในเครือข่าย'],
  ['/giving/transparency', 'ความโปร่งใส'],
] as const;

for (const [path, current] of GIVING)
  test(`giving sub-menu on ${path} marks "${current}"`, async ({ page }) => {
    await page.goto(path);
    const nav = page.getByTestId('giving-nav');
    await expect(nav).toBeVisible();
    await expect(nav.locator('[aria-current="page"]')).toHaveText(current);
    await expect(nav.getByRole('link', { name: 'สำหรับวัดและพระสงฆ์' })).toHaveAttribute(
      'href',
      '/liff',
    );
    await expect(page.getByTestId('site-header')).toBeVisible();
    await expect(page.getByTestId('site-footer')).toBeVisible();
  });

test('learning pages have no giving sub-menu', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByTestId('giving-nav')).toHaveCount(0);
});

test('desktop give page: summary on the left, amount on the right; mobile: one column', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/giving/needs/seed-need-open-medical/give');
  const back = page.getByRole('link', { name: /กลับไปรายละเอียดรายการ/ });
  await expect(back).toBeVisible();
  await expect(page.getByText(/ไม่ถือเงินและไม่หักค่าธรรมเนียม/)).toBeVisible();
  const aside = await page.locator('aside').boundingBox();
  const amount = await page.getByRole('button', { name: 'แสดง QR สำหรับโอน' }).boundingBox();
  expect(aside!.x + aside!.width).toBeLessThan(amount!.x);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(back).toBeHidden();
});

test('my giving on desktop: stat cards, slip-checking tab and a table', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await devLogin(page, 'seed-donor-1', '/me/giving');
  await expect(page.getByText('รอหลักฐานจากวัด')).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'สถานะ' })).toBeVisible();
  await page.getByRole('link', { name: 'กำลังตรวจสลิป' }).click();
  await expect(page).toHaveURL(/tab=checking/);
  await expect(
    page.getByRole('navigation', { name: 'ของฉัน' }).locator('[aria-current="page"]'),
  ).toHaveText('บุญของฉัน');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('table')).toBeHidden();
});

test('admin: one sidebar grouped ร่วมบุญ · ระบบ, current page marked', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/giving/slips');
  const nav = page.getByTestId('admin-nav');
  await expect(nav.getByRole('heading', { name: 'ร่วมบุญ' })).toBeVisible();
  await expect(nav.getByRole('heading', { name: 'ระบบ' })).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('ยืนยันยอด / สลิป');
  await expect(nav.getByRole('link', { name: 'Audit Log' })).toHaveAttribute(
    'href',
    '/admin/audit',
  );
});

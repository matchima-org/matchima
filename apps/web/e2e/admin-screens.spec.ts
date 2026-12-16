import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import path from 'node:path';
import { adminLoginUi } from './helpers';
import { ADMIN_ROUTES } from './routes';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');
test.use({ viewport: { width: 1440, height: 900 } });

test('admin screens: screenshot + axe', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  for (const r of ADMIN_ROUTES) {
    await page.goto(r.path);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(OUT, `${r.name}-1440.png`), fullPage: true });
    const res = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      res.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map(
          (v) =>
            `${r.name} ${v.id}: ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 3)
              .join(' | ')}`,
        ),
    ).toEqual([]);
  }
});

test('opening a health document is written to the audit log (C6)', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin?id=seed-need-endorsed-medical');
  const popup = page.waitForEvent('popup').catch(() => null);
  await page.getByRole('button', { name: /เอกสารแพทย์/ }).click();
  await expect(page.getByRole('link', { name: /เปิดอีกครั้ง/ })).toBeVisible();
  (await popup)?.close();
  await page.goto('/admin/audit?entity=DOCUMENT&q=seed-doc-medical-1');
  await expect(page.getByRole('cell', { name: 'เปิดดูเอกสาร' }).first()).toBeVisible();
  // Never reachable without a Verifier session.
  await page.context().clearCookies();
  expect(
    (await page.request.get('/bff-admin/admin/documents/seed-doc-medical-1/url')).status(),
  ).toBe(401);
  expect((await page.request.get('/bff/admin/documents/seed-doc-medical-1/url')).status()).toBe(
    401,
  );
});

test('queue: five counters, and the search narrows the open queue (UI-A1)', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/giving');
  const tiles = page.getByRole('navigation', { name: 'คิวตรวจสอบ' });
  await expect(tiles.getByRole('link')).toHaveCount(5);
  await expect(tiles.locator('[aria-current="page"]')).toContainText('Need รอตรวจ');
  await page.getByRole('searchbox', { name: 'ค้นหา' }).fill('ไม่มีรายการชื่อนี้');
  await page.keyboard.press('Enter');
  await expect(page.getByText('ไม่พบรายการที่ตรงกับคำค้นในคิวนี้')).toBeVisible();
});

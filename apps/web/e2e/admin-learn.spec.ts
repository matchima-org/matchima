import { expect, test } from '@playwright/test';
import { adminApi, adminLoginUi, bffCall, devLogin } from './helpers';

/** Work order step 7: learning admin pages in the one sidebar; every view of member data is audited. */
test.use({ viewport: { width: 1440, height: 900 } });

test('sidebar has เรียนธรรม · ร่วมบุญ · ระบบ, with the new pages', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/texts');
  const nav = page.getByTestId('admin-nav');
  for (const g of ['เรียนธรรม', 'ร่วมบุญ', 'ระบบ'])
    await expect(nav.getByRole('heading', { name: g })).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('ฉบับและสิทธิ์');
  for (const [name, href] of [
    ['หลักสูตรและบทเรียน', '/admin/courses'],
    ['ถาม AI', '/admin/ai'],
    ['สมาชิกและคำขอข้อมูล', '/admin/members'],
  ] as const)
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
});

test('texts: editions with rights level; scripture import is locked, no import button', async ({
  page,
}) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/texts');
  await expect(page.getByText('การนำเข้าคัมภีร์ชุดใหม่ถูกล็อก')).toBeVisible();
  await expect(page.getByRole('cell', { name: /\[ชื่อฉบับหลัก\]|\[ฉบับหลัก\]/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /นำเข้า/ })).toHaveCount(0);
});

test('courses lists every track as a blank template; AI page stores nothing', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/courses');
  await expect(page.getByRole('cell', { name: /^นักธรรม › / }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: 'แม่แบบ (เนื้อหาว่าง)' }).first()).toBeVisible();
  await page.goto('/admin/ai');
  await expect(page.getByRole('status')).toContainText('ระบบยังไม่เก็บคำถาม');
});

test('members: requests list and member page are written to the audit log', async ({
  page,
  browser,
}) => {
  const ctx = await browser.newContext();
  const dp = await ctx.newPage();
  await devLogin(dp, 'seed-donor-1');
  await bffCall(dp, 'POST', '/me/requests', { kind: 'EXPORT' });
  await ctx.close();

  const api = await adminApi(page);
  // The audit search matches action, entity id and actor id; `total` counts every match.
  const count = async (q: string) =>
    (await api.get<{ total: number }>(`/admin/audit?q=${encodeURIComponent(q)}`)).total;
  const beforeList = await count('member.requests.view');
  const beforeOne = await count('member.view');

  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/members');
  await expect(page.getByText('ทุกการเปิดดูข้อมูลสมาชิกถูกบันทึกใน Audit Log')).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: 'ขอสำเนาข้อมูล' }).first();
  await expect(row).toContainText('[วันที่ตามกฎหมาย รอทนาย]');
  await page.goto('/admin/members/seed-donor-1');
  await expect(page.getByText('การเปิดดูครั้งนี้ถูกบันทึกใน Audit Log แล้ว')).toBeVisible();
  // No delete / export action exists in the console (owner orders real deletion, MO-2-1).
  await expect(page.getByRole('button', { name: /ลบ|ส่งออก|จัดเตรียมไฟล์/ })).toHaveCount(0);

  expect(await count('member.requests.view')).toBeGreaterThan(beforeList);
  expect(await count('member.view')).toBeGreaterThan(beforeOne);
});

test('a member session cannot open the members console', async ({ page }) => {
  await devLogin(page, 'seed-donor-1');
  await page.goto('/admin/members');
  await expect(page).toHaveURL(/\/admin\/login/);
});

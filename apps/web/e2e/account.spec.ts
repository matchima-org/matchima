import { CONSENT_VERSION } from '@matchima/shared';
import { expect, test } from '@playwright/test';
import { liffLogin } from './helpers';

/** Work order step 2: sign up with consents, first-time settings, /me, /me/account, data requests, sign out. */

test('sign-up needs all three consents before the LINE button works', async ({ page }) => {
  await page.goto('/signup');
  await expect(page.getByRole('button', { name: 'สมัครด้วยบัญชี LINE' })).toBeDisabled();
  const boxes = page.getByRole('checkbox');
  await expect(boxes).toHaveCount(3);
  // Lawyer placeholders stay visible, not filled in.
  await expect(page.getByText('[ถ้อยคำรอทนาย]').first()).toBeVisible();
  await expect(page.getByText('[เกณฑ์อายุรอทนาย]')).toBeVisible();
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(page.getByRole('link', { name: 'สมัครด้วยบัญชี LINE' })).toHaveCount(0);
  await boxes.nth(2).check();
  const go = page.getByRole('link', { name: 'สมัครด้วยบัญชี LINE' });
  await expect(go).toHaveAttribute(
    'href',
    `/dev/login?next=${encodeURIComponent(`/welcome?consent=${CONSENT_VERSION}`)}`,
  );
});

test('welcome records consent, saves name and LINE choices, then opens /me', async ({ page }) => {
  await liffLogin(page, 'สมาชิกใหม่');
  await page.goto(`/welcome?consent=${CONSENT_VERSION}`);
  await page.getByLabel('ชื่อที่แสดง').fill('สมาชิกทดสอบ');
  await page.getByRole('switch', { name: /ข่าวจาก Matchima.org/ }).check();
  await page.getByRole('switch', { name: /รายงานผลร่วมบุญ/ }).uncheck();
  await page.getByRole('button', { name: 'ถัดไป' }).click();
  await page.waitForURL((u) => u.pathname === '/me');
  await expect(page.getByRole('heading', { name: 'สมาชิกทดสอบ' })).toBeVisible();
  const acc = await (await page.request.get('/bff/me/account')).json();
  expect(acc.onboarded).toBe(true);
  expect(acc.notify).toEqual({ lessons: false, givingReports: false, news: true });
  expect(acc.consents.map((c: { kind: string }) => c.kind).sort()).toEqual([
    'AGE',
    'PRIVACY',
    'TERMS',
  ]);
});

test('skip on welcome keeps defaults', async ({ page }) => {
  await liffLogin(page, 'ข้ามตั้งค่า');
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'ข้าม' }).click();
  await page.waitForURL((u) => u.pathname === '/me');
  const acc = await (await page.request.get('/bff/me/account')).json();
  expect(acc).toMatchObject({ displayName: 'ข้ามตั้งค่า', onboarded: true, consents: [] });
  expect(acc.notify.givingReports).toBe(true);
});

test('/me/account: rename, notifications, copy + delete requests (queued only), sign out', async ({
  page,
}) => {
  await liffLogin(page, 'ผู้ใช้บัญชี');
  await page.goto('/me/account');
  await page.getByRole('button', { name: 'แก้ไข' }).click();
  await page.getByLabel('ชื่อที่แสดง').fill('ชื่อใหม่');
  await page.getByRole('button', { name: 'บันทึก' }).click();
  await expect(page.getByText('ชื่อใหม่', { exact: true })).toBeVisible();

  await page.getByRole('switch', { name: /บทเรียนที่เรียนค้างไว้/ }).check();
  await expect
    .poll(async () => (await (await page.request.get('/bff/me/account')).json()).notify.lessons)
    .toBe(true);

  await page.getByRole('button', { name: 'ส่งคำขอ' }).click();
  await page.getByRole('button', { name: 'ขอลบบัญชี' }).click();
  await expect(page.getByText(/ส่งคำขอแล้วเมื่อ/)).toHaveCount(2);
  // Nothing was deleted: the account still works.
  await page.reload();
  await expect(page.getByText('ชื่อใหม่', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
  await page.waitForURL((u) => u.pathname === '/');
  await page.goto('/me/account');
  await expect(page).toHaveURL(/\/login\?next=%2Fme%2Faccount/);
});

test('signed-out visitors are sent to /login from /me and /welcome; login page offers reading as a guest', async ({
  page,
}) => {
  await page.goto('/me');
  await expect(page).toHaveURL(/\/login\?next=%2Fme$/);
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ Matchima.org' })).toBeVisible();
  // Desktop board OnlineLoginDesktop has one LINE button only; the phone board (OnlineStateBrowser) pins the guest link.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('link', { name: 'อ่านต่อโดยไม่เข้าสู่ระบบ' })).toHaveAttribute('href', '/');
  await page.goto('/welcome');
  await expect(page).toHaveURL(/\/login\?next=%2Fwelcome/);
});

test('header shows "ของฉัน" when signed in', async ({ page }) => {
  await liffLogin(page, 'หัวเว็บ');
  await page.goto('/');
  await expect(
    page.getByTestId('site-header').getByRole('link', { name: 'ของฉัน' }),
  ).toHaveAttribute('href', '/me');
});

import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { adminApi, adminLoginUi, bffCall, devLogin, file, horizontalOverflow } from './helpers';

/** Phase 7 DoD. Desktop width; the console refuses < 1024px. */
test.use({ viewport: { width: 1440, height: 900 } });

test('below 1024px the console shows the desktop-only notice', async ({ page }) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.getByText('กรุณาใช้คอมพิวเตอร์สำหรับงานตรวจสอบ')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'เมนูผู้ตรวจ' })).toBeHidden();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

test('verifier approves an endorsed Need → the public page shows it', async ({ page, browser }) => {
  const title = `ค่าน้ำประปา e2e-${randomBytes(3).toString('hex')}`;
  // Monk creates + submits, abbot endorses (through the same /bff the LIFF screens use).
  const sangha = await browser.newContext();
  const sp = await sangha.newPage();
  await devLogin(sp, 'seed-t1-monk');
  const deadline = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
  const n = (await bffCall(sp, 'POST', '/sangha/needs', {
    templeId: 'seed-temple-1',
    type: 'FINANCIAL',
    category: 'UTILITIES',
    title,
    reason: 'ค่าน้ำประปาเดือนนี้',
    targetSatang: 150_000,
    deadline,
  })) as { id: string };
  await bffCall(sp, 'POST', `/sangha/needs/${n.id}/submit`);
  await sangha.clearCookies();
  await devLogin(sp, 'seed-t1-abbot');
  await bffCall(sp, 'POST', `/sangha/needs/${n.id}/endorsement`, { decision: 'ENDORSE' });
  await sangha.close();

  // Not public yet (C1).
  expect((await page.request.get(`/needs/${n.id}`)).status()).toBe(404);

  await adminLoginUi(page, 'verifier-a@example.test');
  await page
    .getByRole('row', { name: new RegExp(title) })
    .getByRole('link', { name: title })
    .click();
  const panel = page.getByRole('region', { name: title });
  const approve = panel.getByRole('button', { name: 'อนุมัติและเผยแพร่' });
  await expect(approve).toBeDisabled();
  for (const box of await panel.getByRole('checkbox').all()) await box.check();
  await approve.click();
  await page.waitForURL((u) => u.pathname === '/admin/giving' && !u.search.includes('id='));

  await page.goto(`/giving/needs/${n.id}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('เปิดรับ').first()).toBeVisible();

  // The decision is in the read-only audit log.
  await page.goto(`/admin/audit?entity=NEED&q=${n.id}`);
  await expect(page.getByRole('cell', { name: 'อนุมัติ Need' })).toBeVisible();
  await expect(page.getByRole('button', { name: /ลบ|แก้ไข/ })).toHaveCount(0);
});

test('receiving-account change needs a second, different verifier (2P)', async ({
  page,
  browser,
}) => {
  const digits = String(Date.now()).slice(-10);
  // A request left by an earlier interrupted run is closed through the normal decision (never deleted: append-only history).
  const va = await adminApi(page);
  for (const c of await va.get<{ id: string; templeId: string }[]>('/admin/receiver-changes'))
    if (c.templeId === 'seed-temple-2')
      await va.post(`/admin/receiver-changes/${c.id}/decision`, {
        approve: false,
        note: 'ปิดคำขอค้างจากการทดสอบ',
      });
  // Steward of temple 2 asks to change the account.
  const temple = await browser.newContext();
  const tp = await temple.newPage();
  await devLogin(tp, 'seed-t2-steward');
  const doc = (await bffCall(tp, 'POST', '/documents', undefined, {
    purpose: 'PASSBOOK',
    file: file('passbook.png'),
  })) as { id: string };
  await bffCall(tp, 'POST', '/sangha/temples/seed-temple-2/receiver-change', {
    receiverType: 'TEMPLE',
    account: { bankCode: 'KTB', accountName: 'สำนักสงฆ์ถ้ำเขาแก้ว', accountNumber: digits },
    passbookDocumentId: doc.id,
    reason: 'เปลี่ยนธนาคาร',
  });
  await temple.close();

  // Verifier A approves: still pending, A cannot approve again.
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/giving/identity?tab=receivers');
  await page
    .getByRole('row', { name: new RegExp(digits.slice(-4)) })
    .first()
    .getByRole('link', { name: /สำนักสงฆ์ถ้ำเขาแก้ว/ })
    .click();
  await page.getByRole('button', { name: 'อนุมัติการเปลี่ยนบัญชี' }).click();
  await page.waitForURL('**/admin/giving/identity?tab=receivers');
  const row = page
    .getByRole('row')
    .filter({ hasText: digits.slice(-4) })
    .filter({ hasText: '1/2' });
  await expect(row.first()).toBeVisible();
  await row
    .first()
    .getByRole('link', { name: /สำนักสงฆ์ถ้ำเขาแก้ว/ })
    .click();
  await expect(page.getByText('ท่านอนุมัติแล้ว ต้องเป็นผู้ตรวจอีกคน')).toBeVisible();
  await expect(page.getByRole('button', { name: 'อนุมัติการเปลี่ยนบัญชี' })).toHaveCount(0);

  // The public temple page still shows the old account until the second approval.
  const before = await (await page.request.get('/temples/seed-temple-2')).text();
  expect(before).not.toContain(digits);

  // Verifier B approves → done.
  await page.context().clearCookies();
  await adminLoginUi(page, 'verifier-b@example.test');
  await page.goto('/admin/giving/identity?tab=receivers');
  await page
    .getByRole('row')
    .filter({ hasText: digits.slice(-4) })
    .first()
    .getByRole('link', { name: /สำนักสงฆ์ถ้ำเขาแก้ว/ })
    .click();
  await page.getByRole('button', { name: 'อนุมัติการเปลี่ยนบัญชี' }).click();
  await page.waitForURL('**/admin/giving/identity?tab=receivers');
  await expect(page.getByRole('row').filter({ hasText: digits.slice(-4) })).toHaveCount(0);
});

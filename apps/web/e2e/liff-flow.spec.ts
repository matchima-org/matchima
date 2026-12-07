import { expect, test, type Browser } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { adminApi, allChecklist, API, devLogin, file, liffLogin } from './helpers';

/**
 * Phase 6 DoD: monk verifies → creates Need → abbot endorses → the Need appears in the admin queue.
 * Runs at LIFF width (390px). Abbot = seeded "seed-t1-abbot"; the monk is a brand-new LINE user each run.
 */
test.use({ viewport: { width: 390, height: 844 } });

async function asAbbot(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await devLogin(page, 'seed-t1-abbot', '/liff/temple');
  return page;
}

test('monk verifies → creates a Need → abbot endorses → admin queue', async ({ page, browser }) => {
  const tag = randomBytes(3).toString('hex');
  const chaya = `ทดสอบ${tag}`;
  const title = `ยาสามัญประจำวัด e2e-${tag}`;

  // 1. Abbot issues an invite code (T5).
  const abbot = await asAbbot(browser);
  await abbot.goto('/liff/temple/members');
  await abbot.getByRole('button', { name: 'พระลูกวัด' }).click();
  await abbot.getByRole('button', { name: 'สร้างรหัสเชิญ' }).click();
  const code = (await abbot.getByLabel('รหัสเชิญ').textContent())!.trim();
  expect(code).toMatch(/^\d{6}$/);

  // 2. New LINE user picks "พระสงฆ์ / ผู้ดูแลวัด" (L0) and submits identity with the code (M0).
  await liffLogin(page, `พระใหม่ ${tag}`);
  await page.goto('/liff/role');
  await page.getByRole('button', { name: /พระสงฆ์ \/ ผู้ดูแลวัด/ }).click();
  await page.waitForURL('**/liff/verify');
  await page.getByRole('button', { name: 'พระลูกวัด' }).click();
  await page.getByLabel('ฉายา').fill(chaya);
  await page.getByLabel('ชื่อ-นามสกุลเดิม').fill(`สมชาย ทดสอบ${tag}`);
  await page.getByLabel('พรรษา').fill('3');
  await page.getByLabel('รหัสเชิญจากวัด (ถ้ามี)').fill(code);
  await page.getByLabel(/รูปใบสุทธิ/).setInputFiles(file('cert.png'));
  await page.getByLabel(/รูปถ่ายท่านคู่กับใบสุทธิ/).setInputFiles(file('selfie.png'));
  await expect(page.getByText('✓ selfie.png')).toBeVisible();
  await expect(page.getByText('✓ cert.png')).toBeVisible();
  await page.getByLabel(/ยินยอมให้เก็บข้อมูล/).check();
  await page.getByRole('button', { name: 'ส่งยืนยันตัวตน' }).click();
  await expect(page.getByText(/ส่งแล้ว รอเจ้าอาวาสรับรอง/)).toBeVisible();

  // Choosing the role granted nothing yet (CLAUDE.md §5).
  expect((await page.request.post('/bff/sangha/needs', { data: {} })).status()).toBe(403);

  // 3. Abbot approves the member (this also endorses the identity).
  await abbot.goto('/liff/temple/members');
  const pending = abbot.locator('section', {
    has: abbot.getByRole('heading', { name: 'รอการอนุมัติ' }),
  });
  await pending
    .locator('div', { hasText: chaya })
    .filter({ has: abbot.getByRole('button', { name: 'อนุมัติ' }) })
    .last()
    .getByRole('button', { name: 'อนุมัติ' })
    .click();
  await expect(abbot.getByRole('listitem').filter({ hasText: chaya })).toBeVisible();

  // 4. A Verifier approves the identity (admin UI comes in Phase 7).
  const admin = await adminApi(page);
  const idv = (await admin.get<{ id: string; chaya: string | null }[]>('/admin/identities')).find(
    (i) => i.chaya === chaya,
  );
  expect(idv).toBeTruthy();
  expect(
    (
      await admin.post(`/admin/identities/${idv!.id}/decision`, {
        decision: 'APPROVE',
        checklist: allChecklist(),
      })
    ).status(),
  ).toBe(200);

  // 5. The monk now lands on "คำขอของฉัน" and sends a request (UI-Mobile-MonkRequest).
  await page.goto('/liff');
  await page.waitForURL('**/liff/requests');
  await page.getByRole('link', { name: 'แจ้งความต้องการ' }).click();
  await expect(page.getByText(/ขอเงิน/)).toHaveCount(0);
  await page.getByRole('button', { name: 'ยาสามัญ' }).click();
  await page.getByLabel('หัวข้อ').fill(title);
  await page.getByLabel('ยอดโดยประมาณ').fill('500');
  await page.getByRole('button', { name: 'ส่งให้ตรวจสอบ' }).click();
  await page.waitForURL('**/liff/requests?tab=review');
  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByText('รอเจ้าอาวาสรับรอง').first()).toBeVisible();

  // 6. Abbot endorses it (UI-T3).
  await abbot.goto('/liff/temple/endorse');
  await abbot.getByRole('link', { name: new RegExp(title) }).click();
  await abbot.getByLabel('ยืนยันว่าเป็นความต้องการของวัด').check();
  await abbot.getByRole('button', { name: 'รับรอง', exact: true }).click();
  await abbot.waitForURL('**/liff/temple/endorse');

  // 7. It is now in the Verifier queue, not public (C1: published only after Verifier approval).
  const queue = await admin.get<{ title: string }[]>('/admin/needs');
  expect(queue.map((q) => q.title)).toContain(title);
  const pub = (await (
    await page.request.get(`${API}/v1/needs?q=${encodeURIComponent(title)}`)
  ).json()) as { items: { title: string }[] };
  expect(pub.items.map((n) => n.title)).not.toContain(title);
  await abbot.context().close();
});

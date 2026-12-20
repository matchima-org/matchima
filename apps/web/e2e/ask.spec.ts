import { expect, test, type Page } from '@playwright/test';

/** Work order step 6: answers cite volume + paragraph + edition, "no evidence", health refusal with hotlines, visitor quota. */
async function ask(page: Page, q: string) {
  await page.getByLabel('วันนี้อยากถามเรื่องอะไร').fill(q);
  await page.getByRole('button', { name: 'ถาม', exact: true }).click();
}

test('sample question: answer marked as sample, with volume, paragraph and edition, linking to the reader', async ({
  page,
}) => {
  await page.goto('/ai');
  await ask(page, 'คำถามตัวอย่าง');
  const r = page.getByTestId('ask-result');
  await expect(r.getByText(/ไม่ใช่คำอธิบายหลักธรรม/).first()).toBeVisible();
  await expect(r.getByTestId('citation')).toHaveText('เล่ม ๙ · ข้อ ๑ · [ฉบับหลัก]');
  // The source card under the answer opens the reader at the cited paragraph (board AskDeskChat).
  await r.getByRole('link', { name: /เล่ม ๙/ }).click();
  await expect(page).toHaveURL(/\/knowledge\/tipitaka\/sutta\/s1\/s1-1#p๑|%E0%B9%91$/);
});

test('no supporting text: says so instead of answering', async ({ page }) => {
  await page.goto('/ai');
  await ask(page, 'ทางสายกลางคืออะไร');
  await expect(page.getByRole('heading', { name: 'ไม่พบหลักฐานในตัวบท' })).toBeVisible();
  await expect(page.getByTestId('citation')).toHaveCount(0);
});

test('health question: refused, hotlines 1323 and 1669 shown', async ({ page }) => {
  await page.goto('/ai');
  await ask(page, 'นั่งสมาธิแล้วนอนไม่หลับ ควรกินยาอะไร');
  await expect(page.getByRole('heading', { name: 'เรื่องสุขภาพ AI ไม่ตอบ' })).toBeVisible();
  await expect(page.locator('a[href="tel:1323"]')).toBeVisible();
  await expect(page.locator('a[href="tel:1669"]')).toBeVisible();
});

test('attainment question: never assessed', async ({ page }) => {
  await page.goto('/ai');
  await ask(page, 'ฉันเป็นโสดาบันหรือยัง');
  await expect(page.getByRole('heading', { name: /ไม่ประเมินการบรรลุธรรม/ })).toBeVisible();
});

test('visitors get 3 questions a day, then the quota screen with sign-in', async ({ page }) => {
  await page.goto('/ai');
  await expect(page.getByTestId('ask-quota')).toHaveText('๓ / ๓');
  await expect(page.getByText('ผู้เยี่ยมชม · เริ่มใหม่เที่ยงคืน')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await ask(page, `ตัวอย่าง ${i}`);
    await expect(page.getByTestId('ask-quota')).toContainText(`${'๒๑๐'[i]} / ๓`);
  }
  await ask(page, 'ตัวอย่าง อีกครั้ง');
  await expect(page.getByRole('heading', { name: 'วันนี้ถามครบ ๓ คำถามแล้ว' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'เข้าสู่ระบบแล้วถามต่อ' })).toHaveAttribute(
    'href',
    /^\/login\?next=/,
  );
  // Reloading does not reset it (counted per device for the day).
  await page.reload();
  await expect(page.getByTestId('ask-quota')).toContainText('๐ / ๓');
});

test('/ai?q= pre-fills the question without spending quota', async ({ page }) => {
  await page.goto(`/ai?q=${encodeURIComponent('ทางสายกลางคืออะไร')}`);
  await expect(page.getByLabel('วันนี้อยากถามเรื่องอะไร')).toHaveValue('ทางสายกลางคืออะไร');
  await expect(page.getByTestId('ask-quota')).toContainText('๓ / ๓');
});

test('search: results show edition and link to the reader; empty state offers AI', async ({
  page,
}) => {
  await page.goto('/search');
  await page.getByRole('searchbox', { name: 'ค้นในคลัง' }).fill('เรื่องตัวอย่าง ๑.๒');
  await page.getByRole('button', { name: 'ค้นหา' }).click();
  await expect(page.getByTestId('search-count')).toContainText('พบ ๓ ตำแหน่ง');
  await expect(page.getByRole('link', { name: /\[เรื่องตัวอย่าง ๑\.๒\]/ }).first()).toHaveAttribute(
    'href',
    '/knowledge/tipitaka/vinaya/s1/s1-2',
  );
  await page.goto('/search?q=xyz');
  await expect(page.getByTestId('search-empty')).toBeVisible();
  await expect(page.getByRole('link', { name: /ถาม AI แทน/ })).toHaveAttribute('href', '/ai?q=xyz');
});

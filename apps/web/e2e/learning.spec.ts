import { expect, test } from '@playwright/test';

/** Work order step 5: templates with blank content; practice pages show 1323 / 1669, no scores or streaks. */
const PRACTICE = [
  '/patipatti',
  '/patipatti/start',
  '/patipatti/safety',
  '/patipatti/samatha/m1',
  '/patipatti/course/sample',
  '/pativedha',
];

for (const path of PRACTICE)
  test(`${path} shows the 1323 and 1669 hotlines as call links`, async ({ page }) => {
    await page.goto(path);
    const h = page.getByTestId('hotlines').first();
    await expect(h.locator('a[href="tel:1323"]')).toBeVisible();
    await expect(h.locator('a[href="tel:1669"]')).toBeVisible();
    await expect(page.getByText(/ไม่ให้คำแนะนำทางการแพทย์/).first()).toBeVisible();
  });

test('pariyatti: track → level → lesson, every lesson blank', async ({ page }) => {
  await page.goto('/pariyatti');
  await page.locator('main a[href="/pariyatti/naktham"]').click();
  await expect(page).toHaveURL(/\/pariyatti\/naktham$/);
  await page.locator('main a[href="/pariyatti/naktham/tri"]').click();
  await expect(page).toHaveURL(/\/pariyatti\/naktham\/tri$/);
  await page.getByRole('link', { name: /เริ่มบทที่ ๑/ }).click();
  await expect(page).toHaveURL(/\/s1-1$/);
  await expect(page.getByRole('heading', { level: 1, name: '[ชื่อบทที่ ๑]' })).toBeVisible();
  await expect(page.getByText('[เนื้อหารอผู้จัดทำหลักสูตร]').first()).toBeVisible();
  await expect(page.getByTestId('blank-note')).toBeVisible();
  expect((await page.goto('/pariyatti/naktham/tri/s9-9'))?.status()).toBe(404);
  expect((await page.goto('/pariyatti/nope'))?.status()).toBe(404);
});

test('no scores, percentages or streaks anywhere in the learning pages', async ({ page }) => {
  for (const path of ['/pariyatti', '/pariyatti/naktham/tri/s1-1', ...PRACTICE]) {
    await page.goto(path);
    const text = await page.locator('main').innerText();
    expect(text, path).not.toMatch(/คะแนน|\d+\s*%|\d+\s*\/\s*100|วันต่อเนื่อง|streak/i);
  }
});

test('course page has the timer; nothing is saved', async ({ page }) => {
  await page.goto('/patipatti/course/sample');
  await expect(page.getByRole('heading', { name: 'ตัวจับเวลา' })).toBeVisible();
  await expect(page.getByText(/เราไม่ประเมินหรือรับรองผล/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

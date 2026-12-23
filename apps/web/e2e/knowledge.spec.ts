import { expect, test } from '@playwright/test';

/** Work order step 4: หอไตร + reading room on sample data, arnon.online connector fake with source/edition and a down state. */

test('หอไตร home: three pitakas, 45 volume spines, editions and tools; sample data is labelled', async ({
  page,
}) => {
  await page.goto('/knowledge');
  await expect(page.getByRole('heading', { level: 1, name: 'หอไตร' })).toBeVisible();
  await expect(page.getByTestId('sample-banner')).toBeVisible();
  for (const p of ['พระวินัยปิฎก', 'พระสุตตันตปิฎก', 'พระอภิธรรมปิฎก'])
    await expect(page.getByRole('link', { name: new RegExp(p) }).first()).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByTestId('spines').getByRole('link')).toHaveCount(45);
  await page.getByRole('searchbox', { name: 'ค้นในพระไตรปิฎก' }).fill('ทดสอบ');
  await page.getByRole('button', { name: 'ค้นหา' }).click();
  await expect(page).toHaveURL(/\/search\?q=%E0%B8%97/);
});

test('tree → reader: reading font, numbered paragraphs, source + edition + permanent arnon.in.th/id link', async ({
  page,
}) => {
  await page.goto('/knowledge/tipitaka');
  await page.getByRole('link', { name: '[เรื่องตัวอย่าง ๑.๒]' }).first().click();
  await expect(page).toHaveURL(/\/knowledge\/tipitaka\/vinaya\/s1\/s1-2$/);
  const text = page.getByTestId('reader-text');
  expect(await text.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('TH Sarabun New');
  await expect(text.getByText(/ไม่ใช่ข้อความจากคัมภีร์/).first()).toBeVisible();
  await expect(page.getByText('ข้อ ๑', { exact: true })).toBeVisible();
  const src = page.getByTestId('source-panel');
  await expect(src).toContainText('คลังข้อมูล arnon.online');
  await expect(src).toContainText('[ฉบับหลัก]');
  await expect(src).toContainText('arnon.in.th/id/tipitaka/vinaya.s1.2');
  await page.getByRole('link', { name: /เรื่องถัดไป/ }).click();
  await expect(page).toHaveURL(/s1-3$/);
  const size = () => text.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const before = await size();
  // Board ReadDeskType: the size tiles are in the type panel (the bar has no ก−/ก+).
  await page.getByRole('button', { name: 'ตัวอักษร', exact: true }).first().click();
  await page.getByRole('button', { name: 'ขนาดตัวอักษร ๒๖' }).click();
  expect(await size()).toBeGreaterThan(before);
});

test('unknown reader path is a 404 inside the site frame', async ({ page }) => {
  const r = await page.goto('/knowledge/tipitaka/sutta/s9/s9-9');
  expect(r?.status()).toBe(404);
  await expect(page.getByTestId('site-header')).toBeVisible();
});

test('/library document says it comes from arnon.online and shows source + edition', async ({
  page,
}) => {
  await page.goto('/library/notes/n-1');
  await expect(page.getByTestId('external-note')).toContainText('arnon.online');
  await expect(page.getByTestId('source-panel')).toContainText('arnon.in.th/id/notes/n-1');
  expect((await page.goto('/library/notes/missing'))?.status()).toBe(404);
});

test('/knowledge/ref: the permanent reference of a text, its editions and a citation to copy (LibRef)', async ({
  page,
}) => {
  await page.goto('/knowledge/ref/notes/n-1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByTestId('ref-id')).toHaveText('arnon.in.th/id/notes/n-1');
  await expect(page.getByRole('heading', { name: 'เปิดอ่านในฉบับ' })).toBeVisible();
  // a document outside the Tipitaka opens on its library page
  await expect(page.locator('main li a').first()).toHaveAttribute('href', '/library/notes/n-1');
  await expect(page.getByTestId('ref-citation')).toContainText('arnon.in.th/id/notes/n-1');
  await expect(page.getByRole('button', { name: 'คัดลอก' })).toBeVisible();
  await expect(page.getByText('ตัวระบุนี้ไม่เปลี่ยน แม้หน้าเว็บจะย้ายหรือฉบับจะปรับ')).toBeVisible();
  expect((await page.goto('/knowledge/ref/notes/missing'))?.status()).toBe(404);
  await page.goto('/knowledge/ref/unavailable/n-1');
  await expect(page.getByTestId('corpus-unavailable')).toBeVisible();
});

test('corpus down: friendly state with retry and a way back to หอไตร', async ({ page }) => {
  await page.goto('/library/unavailable/n-1');
  const s = page.getByTestId('corpus-unavailable');
  await expect(s).toContainText('เปิดเอกสารนี้ไม่ได้ในขณะนี้');
  await expect(s.getByRole('link', { name: 'ลองอีกครั้ง' })).toHaveAttribute(
    'href',
    '/library/unavailable/n-1',
  );
  await expect(s.getByRole('link', { name: 'ไปหอไตร' })).toHaveAttribute('href', '/knowledge');
});

test('commentaries share one template; dictionary waits for rights; sources list edition rights', async ({
  page,
}) => {
  for (const [path, name] of [
    ['/knowledge/atthakatha', 'อรรถกถา'],
    ['/knowledge/tika', 'ฎีกา'],
    ['/knowledge/anutika', 'อนุฎีกา'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.locator('[aria-current="page"]', { hasText: name })).toBeVisible();
  }
  await page.goto('/knowledge/dict');
  await expect(page.getByText('รอตรวจสิทธิ์พจนานุกรม')).toBeVisible();
  await page.goto('/knowledge/sources');
  await expect(page.getByRole('columnheader', { name: 'สิทธิ์' })).toBeVisible();
  await page.getByRole('link', { name: '[ฉบับหลัก]' }).click();
  await expect(page).toHaveURL(/\/knowledge\/sources\/main$/);
  expect((await page.goto('/knowledge/sources/nope'))?.status()).toBe(404);
});

test('reader: selecting text shows copy and dictionary, not highlight or note (no storage yet)', async ({
  page,
}) => {
  await page.goto('/knowledge/tipitaka/sutta/s1/s1-1');
  await page.getByTestId('reader-text').waitFor();
  const bar = page.getByRole('toolbar', { name: 'เครื่องมือข้อความที่เลือก' });
  await expect(bar).toHaveCount(0);
  await expect(async () => {
    await page.evaluate(() => {
      const p = document.querySelector('[data-testid="reader-text"] p')!;
      const sel = getSelection()!;
      sel.removeAllRanges();
      const r = document.createRange();
      r.setStart(p.firstChild!, 0);
      r.setEnd(p.firstChild!, 8);
      sel.addRange(r);
    });
    await expect(bar).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(bar.getByRole('button')).toHaveText(['พจนานุกรม', 'คัดลอก']);
  await bar.getByRole('button', { name: 'พจนานุกรม' }).click();
  await expect(page.getByRole('dialog', { name: 'พจนานุกรม' })).toBeVisible();
});

test('reader on iPad (TipiTreeReaderPad): สารบัญ opens stacked above the text, not as a side sheet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/knowledge/tipitaka/sutta/s1/s1-2');
  const stacked = page.getByTestId('reader-toc-stacked');
  await expect(stacked).toHaveCount(0);
  await page.getByRole('button', { name: 'สารบัญ', exact: true }).first().click();
  await expect(stacked).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const nav = await stacked.boundingBox();
  const body = await page.locator('#reader-body').boundingBox();
  expect(nav!.y + nav!.height).toBeLessThanOrEqual(body!.y + 1);
  expect(nav!.width).toBeGreaterThan(600);
  await expect(stacked.getByRole('searchbox', { name: /กรองในต้นไม้/ })).toBeVisible();
  await stacked.getByRole('button', { name: 'ซ่อนสารบัญ' }).click();
  await expect(stacked).toHaveCount(0);
  // Phones keep the bottom sheet.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'สารบัญ', exact: true }).first().click();
  await expect(page.getByRole('dialog', { name: 'สารบัญ' })).toBeVisible();
});

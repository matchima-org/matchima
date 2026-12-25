import { expect, test } from '@playwright/test';
import path from 'node:path';
import { findForbidden } from '../src/lib/forbidden-words';
import { horizontalOverflow } from './helpers';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');

/**
 * Design-parity round (fix/design-parity-4): each page has the headings of its board, in the board's order, has no
 * sideways scroll at 1440 / 1024 / 390 and keeps a screenshot at those widths in docs/screenshots.
 * Board text that is scripture, doctrine, law or money is not copied: those parts stay `[…]` blanks.
 */
const PAGES: { name: string; path: string; h1: string | RegExp; h2: (string | RegExp)[] }[] = [
  {
    name: 'parity-pariyatti',
    path: '/pariyatti',
    h1: 'เรียนธรรมตามหลักสูตร',
    h2: ['เริ่มที่ไหนดี', 'สายการศึกษา ๕ สาย', 'วิชาที่เปิดเรียน'],
  },
  { name: 'parity-track', path: '/pariyatti/naktham', h1: 'นักธรรม', h2: ['ชั้นในสาย', 'สายอื่น'] },
  {
    name: 'parity-level',
    path: '/pariyatti/naktham/tri',
    h1: 'นักธรรมตรี',
    h2: ['วิชา', /· บทเรียน$/, 'ข้อสอบเก่า'],
  },
  {
    name: 'parity-lesson',
    path: '/pariyatti/naktham/tri/s1-1',
    h1: /บทที่ ๑/,
    h2: ['[ชื่อบทที่ ๑]', 'ตัวบทที่มา'],
  },
  {
    name: 'parity-patipatti',
    path: '/patipatti',
    h1: 'ฝึกปฏิบัติตามที่คัมภีร์สอน',
    h2: [
      'ก่อนนั่งครั้งแรก',
      'แนวทาง ๒ แนว',
      // the board's heading is "ตัวจับเวลา คอร์ส และบันทึก"; the practice log is hidden, so its name is too (MO-14-3)
      'ตัวจับเวลาและคอร์ส',
      'คำถามที่ผู้เริ่มถามบ่อย',
      'ผลของการปฏิบัติตามคัมภีร์',
    ],
  },
  {
    name: 'parity-way',
    path: '/patipatti/samatha/m1',
    h1: '[ชื่อวิธีที่ ๑]',
    h2: ['วิธีฝึก', 'ตัวบทที่มา', 'ข้อควรระวัง', 'วิธีอื่น'],
  },
  {
    name: 'parity-course',
    path: '/patipatti/course/sample',
    h1: '[ชื่อคอร์ส]',
    // PatipattiCourseM: schedule, source, then the timer (beside them from 1024px, PatipattiCourse)
    h2: ['ตารางฝึก', 'ที่มาในพระไตรปิฎก', 'ตัวจับเวลา'],
  },
  { name: 'parity-tree', path: '/knowledge/tipitaka', h1: 'พระไตรปิฎก', h2: ['พระวินัยปิฎก'] },
  {
    name: 'parity-volumes',
    path: '/knowledge/tipitaka/volumes',
    h1: 'แผนที่ ๔๕ เล่ม',
    h2: [/^พระวินัยปิฎก/, /^พระสุตตันตปิฎก/, /^พระอภิธรรมปิฎก/],
  },
  {
    name: 'parity-commentary',
    path: '/knowledge/atthakatha',
    h1: 'อรรถกถา · ฎีกา · อนุฎีกา · คัมภีร์ประกอบ',
    h2: ['ประเภทคัมภีร์', 'อรรถกถารายเล่ม', 'ฎีการายเล่ม', 'อนุฎีการายเล่ม', 'ผูกกับข้อในพระไตรปิฎก'],
  },
  {
    name: 'parity-dict',
    path: '/knowledge/dict?q=%E0%B8%95%E0%B8%B1%E0%B8%A7%E0%B8%AD%E0%B8%A2%E0%B9%88%E0%B8%B2%E0%B8%87',
    h1: 'พจนานุกรมบาลี-ไทย',
    h2: ['ตัวอย่าง', 'ตัวบทที่ใช้ศัพท์นี้'],
  },
  { name: 'parity-sources', path: '/knowledge/sources', h1: 'ที่มาของคลัง', h2: [] },
  {
    name: 'parity-source',
    path: '/knowledge/sources/main',
    h1: '[ฉบับหลัก]',
    h2: ['สิทธิ์ใช้งาน', 'การแก้ไขที่เราทำ'],
  },
  { name: 'parity-ai', path: '/ai', h1: 'วันนี้อยากถามเรื่องอะไร', h2: [] },
  {
    name: 'parity-search',
    path: '/search?q=%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%95%E0%B8%B1%E0%B8%A7%E0%B8%AD%E0%B8%A2%E0%B9%88%E0%B8%B2%E0%B8%87',
    h1: 'ค้นหา',
    h2: ['ถาม AI'],
  },
  { name: 'parity-about', path: '/about', h1: 'เกี่ยวกับ Matchima.org', h2: ['การตรวจเนื้อหา'] },
  { name: 'parity-giving', path: '/giving', h1: 'ร่วมบุญตรงกับสิ่งที่วัดขาดแคลนจริง', h2: [] },
];

const WIDTHS = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1024', width: 1024, height: 900 },
  { label: '390', width: 390, height: 844 },
] as const;

for (const p of PAGES)
  test(`${p.path}: board headings in order, no sideways scroll, screenshots`, async ({ page }) => {
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w.width, height: w.height });
      await page.goto(p.path);
      await page.waitForLoadState('networkidle');
      const h1 = page.locator('main h1, body h1');
      await expect(h1, `${w.label} one h1`).toHaveCount(1);
      if (typeof p.h1 === 'string') await expect(h1).toHaveText(p.h1);
      else await expect(h1).toHaveText(p.h1);
      const h2 = (await page.locator('main h2').allInnerTexts()).map((x) => x.trim());
      let at = -1;
      for (const want of p.h2) {
        const i = h2.findIndex(
          (x, k) => k > at && (typeof want === 'string' ? x === want : want.test(x)),
        );
        expect(
          i,
          `${w.label}: ${String(want)} after the previous heading in ${JSON.stringify(h2)}`,
        ).toBeGreaterThan(at);
        at = i;
      }
      expect(await horizontalOverflow(page), `${w.label}px`).toBeLessThanOrEqual(0);
      expect(findForbidden(await page.locator('body').innerText())).toEqual([]);
      await expect(page).toHaveTitle(/Matchima\.org/);
      await page.screenshot({ path: path.join(OUT, `${p.name}-${w.label}.png`), fullPage: true });
    }
  });

test('/knowledge/tika and /anutika open their own section of the commentary page', async ({
  page,
}) => {
  for (const k of ['tika', 'anutika']) {
    await page.goto(`/knowledge/${k}`);
    await expect(page).toHaveURL(new RegExp(`/knowledge/atthakatha\\?type=${k}#${k}$`));
    await expect(page.locator(`[aria-current="page"][href*="type=${k}"]`)).toBeVisible();
  }
});

test('member-only parts stay hidden while nothing stores them (progress, exercises, practice log)', async ({
  page,
}) => {
  for (const p of [
    '/pariyatti',
    '/pariyatti/naktham/tri',
    '/pariyatti/naktham/tri/s1-1',
    '/patipatti',
    '/patipatti/course/sample',
  ]) {
    await page.goto(p);
    const text = await page.locator('main').innerText();
    expect(text, p).not.toMatch(
      /วาทะ|ผู้ถามแย้งคือ AI|แบบฝึก|ความก้าวหน้า|บันทึกการภาวนา|และบันทึก|เริ่มคอร์ส · เข้าสู่ระบบ/,
    );
    await expect(page.locator('main a[href^="/login"]'), p).toHaveCount(0);
  }
});

test('reader: edition picker and Thai/Pali switch come from the corpus and open that edition', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/knowledge/tipitaka/sutta/s1/s1-2');
  const lang = page.getByRole('group', { name: 'ภาษาของตัวบท' });
  await expect(lang.getByRole('button', { name: 'ไทย', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await lang.getByRole('button', { name: 'บาลี', exact: true }).click();
  await expect(page).toHaveURL(/\?ed=pali$/);
  await expect(page.getByTestId('source-panel')).toContainText('[ฉบับบาลี]');
  await page
    .getByRole('link', { name: /เรื่องถัดไป/ })
    .first()
    .click();
  await expect(page).toHaveURL(/s1-3\?ed=pali$/);
});

test('dictionary: searching a word lists texts that use it, the meaning stays blank', async ({
  page,
}) => {
  await page.goto('/knowledge/dict');
  await page.getByRole('searchbox', { name: 'พิมพ์ศัพท์บาลี' }).fill('ตัวอย่าง');
  await page.getByRole('button', { name: 'ค้นหา', exact: true }).click();
  await expect(page.getByText('[ความหมายจากพจนานุกรม]')).toBeVisible();
  await expect(
    page.locator('section[aria-labelledby="uses"] a[href^="/knowledge/tipitaka/"]').first(),
  ).toBeVisible();
});

test('practice timer: custom minutes work and nothing is stored', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/patipatti');
  const hero = page.getByRole('complementary', { name: 'ตัวจับเวลานั่ง' });
  await hero.getByRole('radio', { name: 'กำหนดเอง' }).click();
  await hero.getByLabel(/กี่นาที/).fill('5');
  await expect(hero.getByLabel('เวลาที่เหลือ')).toHaveText('๐๕:๐๐');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('lesson shows one stage at a time; the stepper opens the others', async ({ page }) => {
  await page.goto('/pariyatti/naktham/tri/s1-1');
  await expect(page.getByRole('heading', { level: 2, name: '[ชื่อบทที่ ๑]' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /^ขั้นที่ ๓/ })).toBeHidden();
  await page.getByRole('tab').nth(2).click();
  await expect(page.getByRole('heading', { level: 2, name: /^ขั้นที่ ๓/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: '[ชื่อบทที่ ๑]' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'เปิดในห้องอ่านพระไตรปิฎก' })).toBeVisible();
});

test('lesson on a phone has one back link, as on PariyattiLessonM', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pariyatti/naktham/tri/s1-1');
  await expect(page.getByRole('link', { name: /^‹ นักธรรมตรี/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ย้อนกลับ', exact: true })).toHaveCount(0);
  // Other deep learning pages keep the shell back row.
  await page.goto('/pariyatti/naktham/tri');
  await expect(page.getByRole('link', { name: 'ย้อนกลับ', exact: true })).toBeVisible();
});

test('in-between widths: no sideways scroll, header items do not overlap, footer and search fit', async ({
  page,
}) => {
  // Small phones: the hero search form and the reader toolbar fit in 320px.
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/knowledge', '/knowledge/dict', '/knowledge/tipitaka/sutta/s1/s1-2']) {
    await page.goto(path);
    expect(await horizontalOverflow(page), path).toBe(0);
  }
  // 320–413px: the wordmark never runs under the search button or the pills.
  for (const width of [320, 360, 375, 390, 414]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/pariyatti');
    const header = page.locator('header').first();
    const word = await header.getByText('Matchima.org').first().boundingBox();
    const search = await header.getByRole('link', { name: 'ค้นหา' }).boundingBox();
    expect(word!.x + word!.width, `wordmark at ${width}`).toBeLessThanOrEqual(search!.x + 1);
  }
  // 1024–1279px: two search columns (the AI pane moves into the list), footer brand on its own row.
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/search?q=' + encodeURIComponent('เรื่อง'));
  await expect(page.getByRole('complementary', { name: 'ถาม AI' })).toBeHidden();
  const footer = page.getByTestId('site-footer');
  const brand = await footer.getByRole('link', { name: 'Matchima.org' }).first().boundingBox();
  const firstCol = await footer.getByRole('heading', { name: 'ปริยัติ' }).last().boundingBox();
  expect(firstCol!.y).toBeGreaterThan(brand!.y + brand!.height);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/search?q=' + encodeURIComponent('เรื่อง'));
  await expect(page.getByRole('complementary', { name: 'ถาม AI' })).toBeVisible();
});

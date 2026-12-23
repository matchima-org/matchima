import { expect, type Page, test } from '@playwright/test';
import { bffCall } from '../e2e/helpers';
import { decide, moderator, NAME, NOTE, person, SUTTA, TEXT, TITLE } from './helpers';

const reader = (path: string) => `/knowledge/tipitaka/${path}`;
const digits = (s: string) =>
  Number(s.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d))).replace(/\D/g, ''));

/** Number beside "กระทู้ที่อ้างข้อนี้ในลานสนทนา" in the อ้างอิง panel; 0 when the row is not there. */
async function shown(page: Page, path: string): Promise<number> {
  await page.goto(reader(path));
  await page.getByRole('button', { name: 'อ้างอิง', exact: true }).first().click();
  await expect(page.getByTestId('source-panel').first()).toBeVisible();
  const link = page.getByTestId('board-link');
  return (await link.count()) ? digits(await link.first().innerText()) : 0;
}
const tagged = async (member: Page, title: string) =>
  (
    (await bffCall(member, 'POST', '/board/threads', {
      room: 'TEXT',
      title,
      body: `${TEXT} @${SUTTA.title} ๙/๒`,
      tags: [
        {
          label: `${SUTTA.title} ๙/๒`,
          path: SUTTA.path,
          edition: 'main',
          n: 2,
          title: SUTTA.title,
          ref: '๙/๒',
          pitaka: 'พระสุตตันตปิฎก',
          editionName: '[ฉบับหลัก]',
        },
      ],
      media: [],
      submit: true,
      consent: { ownMedia: false, noOthers: false, rules: true },
    })) as { id: string }
  ).id;

test('a text nobody cites has no link', async ({ page }) => {
  expect(await shown(page, 'vinaya/s2/s2-2')).toBe(0);
});

test('a thread comes to the reading room when approved, and leaves it when hidden (owner decision 10)', async ({
  page,
  browser,
}) => {
  const title = `${TITLE} ${Date.now()}`;
  const before = await shown(page, SUTTA.path);
  const id = await tagged(await person(browser, NAME), title);
  // public already, but neither old enough (BOARD_READER_DELAY_HOURS) nor approved
  await page.goto(`/pativedha/board/t/${id}`);
  await expect(page.getByTestId('thread')).toContainText(title);
  expect(await shown(page, SUTTA.path)).toBe(before);

  const mod = await moderator(browser);
  await decide(mod, 'reader', id, 'อนุมัติ');
  expect(await shown(page, SUTTA.path)).toBe(before + 1);
  await page.getByTestId('board-link').first().click();
  const panel = page.getByTestId('board-panel').first();
  await expect(panel).toContainText(
    'กระทู้ด้านล่างเป็นข้อเขียนของสมาชิก ไม่ใช่ตัวบท และไม่ใช่คำอธิบายของ Matchima.org',
  );
  await expect(panel.getByRole('link', { name: title })).toHaveAttribute(
    'href',
    `/pativedha/board/t/${id}`,
  );
  await expect(panel.getByRole('link', { name: 'ดูทั้งหมดในลานสนทนา' })).toHaveAttribute(
    'href',
    `/pativedha/board?sutta=${encodeURIComponent(SUTTA.path)}`,
  );

  await decide(mod, 'approved', id, 'ซ่อน', NOTE);
  expect(await shown(page, SUTTA.path)).toBe(before);
});

test('time alone is enough after the delay, and not before it', async ({ page }) => {
  // seeded: old enough and never reported
  expect(await shown(page, 'sutta/s1/s1-1')).toBeGreaterThan(0);
  // seeded: ten hours old, tagged with this text
  await shown(page, 'sutta/s1/s1-2');
  await page.getByTestId('board-link').first().click();
  const panel = page.getByTestId('board-panel').first();
  await expect(panel.locator('a[href$="/seed-board-full"]')).toBeVisible();
  await expect(panel.locator('a[href$="/seed-board-reader-soon"]')).toHaveCount(0);
  await expect(panel).toContainText('เผยแพร่ครบ ๒ วัน โดยไม่ถูกแจ้ง หรือผู้ตรวจอนุมัติ');
});

test('ตั้งกระทู้อ้างข้อนี้ opens the form with the text already tagged', async ({ browser }) => {
  const member = await person(browser, NAME);
  await shown(member, 'sutta/s1/s1-2');
  await member.getByTestId('board-link').first().click();
  await member
    .getByTestId('board-panel')
    .first()
    .getByRole('link', { name: 'ตั้งกระทู้อ้างข้อนี้' })
    .click();
  await member.waitForURL('**/pativedha/board/new?ref=**');
  await expect(member.getByLabel('ข้อความ', { exact: true })).toHaveValue('@[เรื่องตัวอย่าง ๑.๒] ๙/๑ ');
  await expect(member.getByTestId('tagged').getByTestId('tag-row')).toHaveCount(1);
});

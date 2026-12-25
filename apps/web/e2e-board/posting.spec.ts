import { expect, test } from '@playwright/test';
import { adminApi, adminLoginUi, file } from '../e2e/helpers';
import {
  decide,
  moderator,
  NAME,
  NOTE,
  person,
  sent,
  status,
  SUTTA,
  TEXT,
  TITLE,
  VIDEO,
  wav,
} from './helpers';

test('a text-only thread shows at once, and its @ tag opens the reading room at the item', async ({
  page,
  browser,
}) => {
  const title = `${TITLE} ${Date.now()}`;
  const member = await person(browser, NAME);
  await member.goto('/pativedha/board/new');
  await member.getByLabel('ห้อง', { exact: true }).selectOption({ label: 'สนทนาตัวบท' });
  await member.getByLabel('หัวข้อ', { exact: true }).fill(title);
  const text = member.getByLabel('ข้อความ', { exact: true });
  await text.pressSequentially(`${TEXT} @เล่ม ๙ ข้อ ๒`);
  const popup = member.getByTestId('sutta-popup');
  await expect(popup.getByRole('option').first()).toBeVisible();
  // by name: the text wanted, at its first item
  await text.fill('');
  await text.pressSequentially(`${TEXT} @ตัวอย่าง ๒.๓`);
  await popup.getByRole('option', { name: /พระสุตตันตปิฎก.*ฉบับหลัก/ }).click();
  await expect(text).toHaveValue(`${TEXT} @${SUTTA.title} ๙/๑ `);
  await text.pressSequentially(TEXT);
  await expect(member.getByTestId('tagged')).toContainText('พระสูตรที่แท็กในกระทู้นี้ ๑');

  // Enter in a field of one line is no press of the button: nothing is checked and nothing is sent
  const heading = member.getByLabel('หัวข้อ', { exact: true });
  await heading.press('Enter');
  await expect(heading).toBeFocused();
  await expect(member.locator('#consent-error')).toHaveCount(0);

  // the rules box is asked for
  await member.getByRole('button', { name: 'ส่งกระทู้' }).click();
  await expect(member.locator('#consent-error')).toBeVisible();
  await member.getByLabel('ฉันอ่านกติกาลานสนทนาแล้ว').check();
  // also with everything filled in, the thread goes by its button only, and once
  let posts = 0;
  member.on('request', (q) => {
    if (q.method() === 'POST' && new URL(q.url()).pathname === '/bff/board/threads') posts += 1;
  });
  await heading.press('Enter');
  await expect(member.getByRole('button', { name: 'ส่งกระทู้' })).toBeEnabled();
  expect(posts).toBe(0);
  const r = await sent(member, 'ส่งกระทู้');
  expect(posts).toBe(1);
  expect(r.status).toBe('PUBLISHED');
  await member.waitForURL(`**/pativedha/board/t/${r.id}`);

  // a visitor sees it straight away, first in the list, with the poster's display name
  await page.goto('/pativedha/board');
  const card = page.getByTestId('threads').getByRole('listitem').first();
  await expect(card).toContainText(title);
  await expect(card).toContainText(NAME);
  await card.getByRole('link', { name: title }).click();
  await page.waitForURL(`**/pativedha/board/t/${r.id}`);
  const tag = page.getByTestId('post-text').getByRole('link', { name: `@${SUTTA.title} ๙/๑` });
  await tag.click();
  await page.waitForURL(`**/knowledge/tipitaka/${SUTTA.path}?ed=main**`);
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#p๑');
  await expect(page.locator('[id="p๑"]')).toBeInViewport();

  // the list can be narrowed to that text
  await page.goto(`/pativedha/board?sutta=${encodeURIComponent(SUTTA.path)}`);
  await expect(page.getByTestId('sutta-on')).toContainText(SUTTA.title);
  await expect(page.getByTestId('threads')).toContainText(title);
  await page.goto(`/pativedha/board?sutta=${encodeURIComponent('vinaya/s2/s2-2')}`);
  await expect(page.getByText('ยังไม่มีกระทู้ตามที่เลือก')).toBeVisible();
});

test('a thread with media waits, is sent back, and shows after approval; the poster is told each time and the audit log has it all', async ({
  page,
  browser,
}) => {
  const title = `${TITLE} ${Date.now()}`;
  const member = await person(browser, NAME);
  await member.goto('/pativedha/board/new');
  await member.getByLabel('ห้อง', { exact: true }).selectOption({ label: 'สื่อธรรม' });
  await member.getByLabel('หัวข้อ', { exact: true }).fill(title);
  await member.getByLabel('ข้อความ', { exact: true }).fill(TEXT);
  await member.getByTestId('file-image').setInputFiles([file('a.png'), file('b.png')]);
  await member
    .getByTestId('file-audio')
    .setInputFiles({ name: '[ชื่อไฟล์เสียง].wav', mimeType: 'audio/wav', buffer: wav(3) });
  await member.getByRole('button', { name: 'วางลิงก์วิดีโอจากภายนอก' }).click();
  await member.getByLabel('ลิงก์วิดีโอ', { exact: true }).fill('https://other.example.org/x');
  await expect(member.getByText('รับเฉพาะลิงก์วิดีโอจาก video.example.com')).toBeVisible();
  await member.getByLabel('ลิงก์วิดีโอ', { exact: true }).fill(VIDEO);
  await expect(member.getByText('ตรวจลิงก์แล้ว')).toBeVisible();
  await expect(member.locator('[data-testid="attached"][data-state="done"]')).toHaveCount(3);
  await member.getByLabel(/คำบรรยายรูป.*a\.png/).fill('[คำบรรยายรูป]');
  await member.getByLabel('ข้อความถอดเสียง (พิมพ์เอง ไม่บังคับ)').fill('[ข้อความถอดเสียง]');
  // the two boxes about media, and the wording the lawyer still owes, appear only now
  await expect(member.getByText('[ถ้อยคำยินยอมฉบับเต็ม · รอทนายตรวจ]')).toBeVisible();
  for (const box of await member.locator('#consents input').all()) await box.check();
  const r = await sent(member, 'ส่งกระทู้');
  expect(r.status).toBe('PENDING_REVIEW');
  await member.waitForURL('**/me/board');
  const mine = member.getByTestId('mine').filter({ hasText: title });
  await expect(mine).toContainText('รอตรวจสื่อ');

  // nobody else can see the thread or its files, by address either
  const files = await member
    .goto(`/pativedha/board/t/${r.id}`)
    .then(() =>
      member
        .locator('img[src*="/board/media/"]')
        .evaluateAll((x) => x.map((i) => i.getAttribute('src')!)),
    );
  expect(files).toHaveLength(2);
  expect(await status(member, files[0]!)).toBe(200);
  const hidden = async () => {
    expect(await status(page, `/pativedha/board/t/${r.id}`)).toBe(404);
    expect(await status(page, files[0]!)).toBe(404);
    await page.goto('/pativedha/board');
    await expect(page.getByTestId('threads')).not.toContainText(title);
  };
  await hidden();

  // ขอให้แก้: needs a reason, which the poster reads
  const mod = await moderator(browser);
  await mod.goto(`/admin/board?tab=review&id=${r.id}`);
  const detail = mod.getByTestId('queue-detail');
  await expect(detail).toContainText('[คำบรรยายรูป]');
  await detail.getByRole('button', { name: 'ขอให้แก้' }).click();
  await expect(detail.getByRole('alert')).toBeVisible();
  await decide(mod, 'review', r.id, 'ขอให้แก้', NOTE);
  await member.goto('/me/board?tab=notices');
  await expect(member.getByTestId('notice').first()).toContainText('ผู้ตรวจขอให้แก้กระทู้');
  await expect(member.getByTestId('notice').first()).toContainText(NOTE);
  await hidden();

  // แก้ไขแล้วส่งใหม่: one picture less, and it waits again
  await member.goto('/me/board');
  await expect(mine).toContainText(`ข้อความจากผู้ตรวจ: ${NOTE}`);
  await mine.getByRole('link', { name: 'แก้ไขแล้วส่งใหม่' }).click();
  await member.waitForURL('**/pativedha/board/new?id=**');
  await expect(member.getByLabel('หัวข้อ', { exact: true })).toHaveValue(title);
  await member.getByRole('button', { name: 'ลบ รูป ๒' }).click();
  for (const box of await member.locator('#consents input').all()) await box.check();
  expect((await sent(member, 'ส่งกระทู้')).status).toBe('PENDING_REVIEW');
  await hidden();

  // อนุมัติ: now everybody sees it, pictures, sound and link
  await decide(mod, 'review', r.id, 'อนุมัติ');
  await page.goto(`/pativedha/board/t/${r.id}`);
  const thread = page.getByTestId('thread');
  const pictures = thread.locator('img[src*="/board/media/"]');
  await expect(pictures).toHaveCount(1);
  await expect
    .poll(() => pictures.first().evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(0);
  await expect(thread.getByText('00:00 / 00:03')).toBeVisible();
  await thread.getByText('อ่านข้อความถอดเสียง').click();
  await expect(thread.getByText('[ข้อความถอดเสียง]')).toBeVisible();
  await expect(thread.locator(`a[href="${VIDEO}"]`)).toHaveAttribute('rel', /noopener/);
  await member.goto('/me/board?tab=notices');
  await expect(member.getByTestId('notice').first()).toContainText(
    'กระทู้ของคุณผ่านการตรวจและเผยแพร่แล้ว',
  );

  // ซ่อน: gone for everybody else, and the poster knows why
  await decide(mod, 'approved', r.id, 'ซ่อน', NOTE);
  await hidden();
  await member.goto('/me/board?tab=notices');
  await expect(member.getByTestId('notice').first()).toContainText('กระทู้ของคุณถูกซ่อน');
  await member.goto('/me/board');
  await expect(mine).toContainText('ถูกซ่อน');

  // every step is in the audit log, with the moderator as actor and without the text of the thread
  const api = await adminApi(page);
  const { items } = await api.get<{
    items: { action: string; actorKind: string; entityId: string }[];
  }>('/admin/audit?pageSize=200');
  const of = items.filter((x) => x.entityId === r.id);
  expect(of.map((x) => x.action).reverse()).toEqual([
    'board.submit',
    'board.request_changes',
    'board.submit',
    'board.approve',
    'board.hide',
  ]);
  expect(of.filter((x) => x.actorKind === 'MODERATOR')).toHaveLength(3);
  expect(JSON.stringify(of)).not.toContain(TITLE);

  // and the page a Verifier reads the log on opens for these rows too, with the statuses in Thai
  const verifier = await (await browser.newContext()).newPage();
  await adminLoginUi(verifier, 'verifier-b@example.test');
  expect((await verifier.goto('/admin/audit'))!.status()).toBe(200);
  await expect(verifier.getByRole('table')).toContainText('เผยแพร่แล้ว → ถูกซ่อน');
});

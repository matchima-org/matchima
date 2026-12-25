import path from 'node:path';
import { expect, test } from '@playwright/test';
import { API, file } from '../e2e/helpers';
import {
  decide,
  moderator,
  NAME,
  NOTE,
  person,
  sent,
  status,
  TEXT,
  textThread,
  TITLE,
} from './helpers';

const FULL = '/pativedha/board/t/seed-board-full';

test('a visitor reads everything and writes nothing, on the pages and at the api', async ({
  page,
}) => {
  await page.goto(FULL);
  await expect(page.getByTestId('thread')).toContainText(TEXT);
  const main = page.getByRole('main');
  // media open, the thread's address can be copied, and that is all
  await main.getByRole('button', { name: /ดูรูป ๑ เต็มจอ/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  for (const name of ['อนุโมทนา', 'บันทึก', 'แจ้งตรวจสอบ', 'ตอบกลับ', 'ส่งคำตอบ', 'ลบ'])
    await expect(main.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(main.getByRole('textbox')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'คัดลอกลิงก์' })).toHaveCount(1);
  await expect(main.getByRole('link', { name: 'เข้าสู่ระบบ' }).first()).toHaveAttribute(
    'href',
    `/login?next=${encodeURIComponent(FULL)}`,
  );

  await page.goto('/pativedha/board/new');
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
    '/login?next=%2Fpativedha%2Fboard%2Fnew',
  );
  await page.goto('/me/board');
  expect(new URL(page.url()).pathname).toBe('/login');

  const post = 'seed-board-full';
  for (const [method, path] of [
    ['POST', '/board/threads'],
    ['PATCH', `/board/threads/${post}`],
    ['POST', `/board/threads/${post}/replies`],
    ['PATCH', '/board/replies/seed-board-full-r1'],
    ['DELETE', `/board/posts/${post}`],
    ['POST', `/board/posts/${post}/anumodana`],
    ['DELETE', `/board/posts/${post}/anumodana`],
    ['POST', `/board/posts/${post}/save`],
    ['POST', `/board/posts/${post}/report`],
    ['POST', '/board/media'],
    ['DELETE', '/board/media/x'],
    ['GET', '/me/board'],
    ['PATCH', '/me/board/settings'],
    ['GET', '/admin/board/queue'],
    ['POST', `/admin/board/posts/${post}/decision`],
  ] as const) {
    const r = await page.request.fetch(`${API}/v1${path}`, { method });
    expect(r.status(), `api ${method} ${path}`).toBe(401);
  }
  const w = await page.request.post(`/bff/board/posts/${post}/anumodana`);
  expect([401, 403]).toContain(w.status());
});

test('replies: text shows at once and tells the thread’s author; media waits; both can be taken back', async ({
  page,
  browser,
}) => {
  const title = `${TITLE} ${Date.now()}`;
  const author = await person(browser, '[ชื่อที่แสดง ก]');
  const id = await textThread(author, title);
  const member = await person(browser, '[ชื่อที่แสดง ข]');
  const thread = `/pativedha/board/t/${id}`;

  await member.goto(thread);
  await member.getByRole('button', { name: 'ส่งคำตอบ' }).click();
  await expect(member.locator('#reply').getByRole('alert')).toBeVisible();
  await member.locator('#reply-text').fill(`${TEXT} ๑`);
  const text = await sent(member, 'ส่งคำตอบ');
  expect(text.status).toBe('PUBLISHED');
  await expect(member.locator(`[id="r-${text.id}"]`)).toContainText(`${TEXT} ๑`);
  await expect(member.locator('#reply-text')).toHaveValue('');

  await member.locator('#reply-text').fill(`${TEXT} ๒`);
  await member.getByTestId('file-image').setInputFiles(file('a.png'));
  await expect(member.locator('[data-testid="attached"][data-state="done"]')).toHaveCount(1);
  for (const box of await member.locator('#consents input').all()) await box.check();
  const media = await sent(member, 'ส่งคำตอบ');
  expect(media.status).toBe('PENDING_REVIEW');
  await expect(member.locator(`[id="r-${media.id}"]`)).toContainText('รอตรวจสื่อ');

  await page.goto(thread);
  await expect(page.getByTestId('replies-title')).toHaveText('คำตอบ ๑');
  await expect(page.getByTestId('reply')).toHaveCount(1);
  await expect(page.getByTestId('reply')).toContainText(`${TEXT} ๑`);

  await author.goto('/me/board?tab=notices');
  await expect(author.getByTestId('notice')).toHaveCount(1);
  await expect(author.getByTestId('notice')).toContainText('มีคำตอบใหม่ในกระทู้ของคุณ');
  await expect(author.getByTestId('notice')).toContainText('[ชื่อที่แสดง ข] ตอบ');

  // the reply with a picture: approved, then deleted by its author; the text reply too
  await decide(await moderator(browser), 'review', media.id, 'อนุมัติ');
  await page.goto(thread);
  await expect(page.getByTestId('reply')).toHaveCount(2);
  for (const r of [media, text]) {
    await member.goto('/me/board?tab=replies');
    const row = member.getByTestId('mine').first();
    await row.getByRole('button', { name: /^ลบคำตอบ/ }).click();
    await Promise.all([
      member.waitForResponse((x) => x.url().endsWith(`/board/posts/${r.id}`)),
      row.getByRole('button', { name: 'ลบ', exact: true }).click(),
    ]);
  }
  await expect(member.getByText('ยังไม่มีคำตอบของคุณ')).toBeVisible();
  await page.goto(thread);
  await expect(page.getByTestId('reply')).toHaveCount(0);

  // ลบกระทู้: gone for everyone
  await author.goto('/me/board');
  await author.getByRole('button', { name: /^ลบกระทู้/ }).click();
  await author.getByRole('button', { name: 'ลบ', exact: true }).click();
  await expect(author.getByText('ยังไม่มีกระทู้ของคุณ')).toBeVisible();
  expect(await status(page, thread)).toBe(404);
});

test('อนุโมทนา and บันทึก are marks of one’s own: no number, rank or score on any page or in the public api', async ({
  page,
  browser,
}) => {
  const author = await person(browser, NAME);
  const id = await textThread(author, `${TITLE} ${Date.now()}`);
  const thread = `/pativedha/board/t/${id}`;
  for (const name of ['[ชื่อที่แสดง ก]', '[ชื่อที่แสดง ข]']) {
    const member = await person(browser, name);
    await member.goto(thread);
    const head = member.getByTestId('thread');
    await head.getByRole('button', { name: 'อนุโมทนา', exact: true }).click();
    await expect(head.getByRole('button', { name: 'อนุโมทนาแล้ว' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await head.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(head.getByRole('button', { name: 'บันทึกแล้ว' })).toBeVisible();
    await member.reload();
    await expect(head.getByRole('button', { name: 'อนุโมทนาแล้ว' })).toBeVisible();
    await expect(head).not.toContainText(/อนุโมทนา(แล้ว)?\s*[·:(]?\s*[0-9๐-๙]/);
    await member.goto('/me/board?tab=saved');
    await expect(member.getByTestId('mine')).toHaveCount(1);
  }
  // the author hears of it once, without a number or a name
  await author.goto('/me/board?tab=notices');
  await expect(author.getByTestId('notice')).toHaveCount(1);
  await expect(author.getByTestId('notice')).toContainText('มีคนอนุโมทนากระทู้ของคุณ');
  await expect(author.getByTestId('notice')).not.toContainText('[ชื่อที่แสดง ก]');

  // what the public api says to a visitor: no field that counts or ranks
  const keys = new Set<string>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(walk);
    for (const [k, x] of Object.entries(v)) {
      keys.add(k);
      walk(x);
    }
  };
  for (const p of [
    '/board/threads',
    `/board/threads/${id}`,
    '/board/threads/seed-board-full',
    '/board/reader?path=sutta/s1/s1-2',
  ]) {
    const r = await page.request.get(`${API}/v1${p}`);
    expect(r.status(), p).toBe(200);
    walk(await r.json());
  }
  expect([...keys].filter((k) => /count|score|rank|like|streak|point|vote|view/i.test(k))).toEqual(
    [],
  );
  for (const p of ['/pativedha/board', thread, '/pativedha']) {
    await page.goto(p);
    await expect(page.locator('body')).not.toContainText(/อนุโมทนา(แล้ว)?\s*[·:(]?\s*[0-9๐-๙]/);
  }
});

test('แจ้งตรวจสอบ: the post stays until a moderator decides, and its author never learns who reported it', async ({
  page,
  browser,
}) => {
  const title = `${TITLE} ${Date.now()}`;
  const author = await person(browser, NAME);
  const id = await textThread(author, title);
  const thread = `/pativedha/board/t/${id}`;
  const reporters = ['[ผู้แจ้ง ก]', '[ผู้แจ้ง ข]', '[ผู้แจ้ง ค]'];
  for (const name of reporters) {
    const member = await person(browser, name);
    await member.goto(thread);
    await member.getByTestId('thread').getByRole('button', { name: 'แจ้งตรวจสอบ' }).click();
    const dialog = member.getByRole('dialog');
    await expect(dialog.getByRole('radio')).toHaveCount(5);
    await dialog.getByRole('button', { name: 'ส่งเรื่องให้ทีมงาน' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible(); // a reason is needed
    await dialog.getByRole('radio').nth(1).check({ force: true });
    await dialog.getByLabel('รายละเอียดเพิ่มเติม ไม่บังคับ').fill('[รายละเอียด]');
    await dialog.getByRole('button', { name: 'ส่งเรื่องให้ทีมงาน' }).click();
    await expect(member.getByText('ส่งเรื่องให้ทีมงานแล้ว')).toBeVisible();
    await member.reload();
    await expect(member.getByTestId('thread').getByText('แจ้งแล้ว')).toBeVisible();
  }
  // three reports hide nothing by themselves (owner decision 13)
  expect(await status(page, thread)).toBe(200);
  await author.goto(thread);
  for (const name of reporters) await expect(author.locator('body')).not.toContainText(name);
  await author.goto('/me/board?tab=notices');
  await expect(author.getByText('ยังไม่มีแจ้งเตือน')).toBeVisible();

  const mod = await moderator(browser);
  await mod.goto(`/admin/board?tab=reported&id=${id}`);
  const card = mod.getByTestId('queue-detail');
  await expect(card).toContainText('[รายละเอียด]');
  for (const name of reporters) await expect(mod.locator('body')).not.toContainText(name);
  // ซ่อนชั่วคราว while the report is open, then approved again
  await decide(mod, 'reported', id, 'ซ่อน', NOTE);
  expect(await status(page, thread)).toBe(404);
  await mod.goto(`/admin/board?tab=reported&id=${id}`);
  await expect(mod.getByRole('row').filter({ hasText: title })).toContainText('ซ่อนชั่วคราว');
  await author.goto('/me/board?tab=notices');
  await expect(author.getByTestId('notice').first()).toContainText('ถูกซ่อนระหว่างตรวจสอบ');
  await expect(author.getByTestId('notice').first()).toContainText(NOTE);
  await decide(mod, 'reported', id, 'อนุมัติ');
  expect(await status(page, thread)).toBe(200);
  await author.goto('/me/board?tab=notices');
  await expect(author.getByTestId('notice')).toHaveCount(2);
});

test('sound can be recorded in the browser and is played back before it is sent', async ({
  browser,
}) => {
  const member = await person(browser, NAME);
  await member.goto('/pativedha/board/new');
  const policy = (await member.request.get('/pativedha/board/new')).headers()['permissions-policy'];
  expect(policy).toContain('microphone=(self)');
  await member.getByTestId('zone-audio').getByRole('button', { name: 'อัดจากไมโครโฟน' }).click();
  const row = member.getByTestId('recording');
  await expect(row.getByRole('timer')).toContainText('00:02');
  await row.getByRole('button', { name: 'หยุดและใช้เสียงนี้' }).click();
  const sound = member.locator('[data-testid="attached"][data-state="done"]');
  await expect(sound).toContainText('เสียงที่อัดไว้');
  await expect(sound.getByText(/00:00 \/ 00:0[23]/)).toBeVisible();
  await sound.getByRole('button', { name: /เล่นเสียง/ }).click();
  await expect(sound.getByRole('button', { name: /หยุดเสียง/ })).toBeVisible();
  // taken out again: nothing is left to send
  await sound.getByRole('button', { name: /^ลบ/ }).click();
  await expect(member.getByTestId('attached')).toHaveCount(0);
  await expect(member.locator('#consents input')).toHaveCount(1);
});

/** Real sound files with a title, a place, a device and a day written into them: the api's own samples. */
const TAGGED = path.resolve(__dirname, '../../api/test/fixtures/sound');

// DECISIONS MO-11-26. Formats this browser cannot decode (AAC in MP4) are covered by the api's own tests.
test('what is kept of a sound has no tags and still plays: files of every kind, and a recording made here', async ({
  browser,
}) => {
  const member = await person(browser, NAME);
  await member.goto('/pativedha/board/new');
  /** Sends a sound through the form and gives back the id the site kept it under. */
  const sentSound = async (act: () => Promise<unknown>) => {
    const [r] = await Promise.all([
      member.waitForResponse(
        (x) => new URL(x.url()).pathname === '/bff/board/media' && x.request().method() === 'POST',
      ),
      act(),
    ]);
    expect(r.status(), r.ok() ? '' : await r.text()).toBe(201);
    return ((await r.json()) as { id: string }).id;
  };
  /** Reads back what the site kept, looks for the words of the tags, and decodes the sound in this browser. */
  const kept = (id: string) =>
    member.evaluate(async (media) => {
      const r = await fetch(`/pativedha/board/media/${media}`);
      const bytes = await r.arrayBuffer();
      const words = new TextDecoder('latin1').decode(bytes);
      const sound = await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(bytes);
      return {
        status: r.status,
        tagged: /MATCHIMA|13\.7500|2001-02-03|Lavf|Chrome/.test(words),
        seconds: sound.duration,
      };
    }, id);
  const attached = member.locator('[data-testid="attached"][data-state="done"]');

  for (const name of [
    'tagged.wav',
    'tagged.mp3',
    'tagged-opus.ogg',
    'tagged-vorbis.ogg',
    'tagged-opus.webm',
    'tagged-vorbis.webm',
    'tagged-live.webm',
  ]) {
    const id = await sentSound(() =>
      member.getByTestId('file-audio').setInputFiles(path.join(TAGGED, name)),
    );
    await expect(attached, name).toHaveCount(1);
    const sound = await kept(id);
    expect(sound, name).toMatchObject({ status: 200, tagged: false });
    // 0.4 seconds of one tone; decoders differ by a few hundredths at the ends
    expect(sound.seconds, name).toBeGreaterThan(0.3);
    expect(sound.seconds, name).toBeLessThan(0.6);
    await attached.getByRole('button', { name: /^ลบ/ }).click();
    await expect(member.getByTestId('attached')).toHaveCount(0);
  }

  // a recording: the browser writes it while it records, with no lengths, and names itself as the writing program
  const id = await sentSound(async () => {
    await member.getByTestId('zone-audio').getByRole('button', { name: 'อัดจากไมโครโฟน' }).click();
    const row = member.getByTestId('recording');
    await expect(row.getByRole('timer')).toContainText('00:02');
    await row.getByRole('button', { name: 'หยุดและใช้เสียงนี้' }).click();
  });
  const sound = await kept(id);
  expect(sound).toMatchObject({ status: 200, tagged: false });
  expect(sound.seconds).toBeGreaterThan(1.5);
  expect(sound.seconds).toBeLessThan(4);
});

test('LINE messages are off until the member switches them on', async ({ browser }) => {
  const member = await person(browser, NAME);
  await member.goto('/me/board?tab=notices');
  const line = member.getByRole('checkbox', { name: /แจ้งทาง LINE/ });
  await expect(line).not.toBeChecked();
  await expect(member.getByText('[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]')).toBeVisible();
  await Promise.all([
    member.waitForResponse((r) => r.url().endsWith('/bff/me/board/settings') && r.ok()),
    line.click(),
  ]);
  await member.reload();
  await expect(line).toBeChecked();
});

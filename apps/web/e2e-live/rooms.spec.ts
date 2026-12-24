import { devices, expect, test } from '@playwright/test';
import {
  at,
  enter,
  HOST,
  HOST_1,
  name,
  openRoom,
  person,
  ROOM,
  schedule,
  TAG,
  team,
} from './helpers';

test('a visitor sees the schedule: who hosts, what is tagged, and where to sign in', async ({
  page,
  browser,
}) => {
  const id = await schedule(await team(browser), { tags: [TAG] });
  await page.goto('/pativedha');
  await page.getByTestId('live-card').getByRole('link', { name: 'ดูห้องและตาราง' }).click();
  await page.waitForURL('**/pativedha/live');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ห้องสนทนาสด');
  const card = page.getByTestId('room-card').filter({ has: page.locator(`a[href="${at(id)}"]`) });
  await expect(card).toContainText(ROOM);
  await expect(card).toContainText(`ผู้ดูแลห้อง ${HOST}`);
  await expect(card).toContainText('สนทนาตัวบท');
  // the tag opens the reading room at that item, the card opens the room
  await expect(card.getByRole('link', { name: `@${TAG.title}` })).toHaveAttribute(
    'href',
    `/knowledge/tipitaka/${TAG.path}?ed=main#p๒`,
  );
  await expect(card.getByRole('link', { name: 'เตือนฉันเมื่อเปิดห้อง' })).toHaveAttribute(
    'href',
    `/login?next=${encodeURIComponent('/pativedha/live')}`,
  );
  // a room whose host was taken off the list is not announced: it cannot open
  await expect(page.locator('a[href="/pativedha/live/seed-live-blocked"]')).toHaveCount(0);
  await expect(page.getByText('ไม่รับรองการบรรลุของใคร')).toBeVisible();

  await card.getByRole('link', { name: `@${TAG.title}` }).click();
  await page.waitForURL(/\/knowledge\/tipitaka\/sutta\/s1\/s1-2/);
  await expect(page.locator('#p๒')).toBeInViewport();
});

test('เตือนฉันเมื่อเปิดห้อง: chosen by the member, told on the web when the room opens', async ({
  browser,
}) => {
  const id = await schedule(await team(browser));
  const a = await person(browser, { name: name('ก') });
  const b = await person(browser, { name: name('ข') });
  await a.goto('/pativedha/live');
  const card = a.getByTestId('room-card').filter({ has: a.locator(`a[href="${at(id)}"]`) });
  await card.getByRole('button', { name: 'เตือนฉันเมื่อเปิดห้อง' }).click();
  await expect(card.getByRole('status')).toHaveText('จะแจ้งในเว็บเมื่อเปิดห้อง');
  // LINE is a choice of its own and starts switched off; the words of the consent wait for the lawyer
  const line = card.getByRole('checkbox', { name: 'แจ้งทาง LINE ด้วย' });
  await expect(line).not.toBeChecked();
  await expect(card).toContainText('[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]');
  await line.check();
  // it can be pressed again once it has been saved
  await expect(line).toBeEnabled();
  await a.reload();
  await expect(line).toBeChecked();

  // the page of a room that is not open yet waits for it by itself
  await b.goto(at(id));
  await expect(b.getByRole('button', { name: 'เตือนฉันเมื่อเปิดห้อง' })).toBeVisible();

  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  for (const p of ['/pativedha/live', '/pativedha']) {
    await a.goto(p);
    await expect(a.getByTestId('opened')).toContainText('ห้องที่คุณให้เตือนเปิดแล้ว');
    await expect(a.getByTestId('opened').locator(`a[href="${at(id)}"]`)).toBeVisible();
  }
  await b.goto('/pativedha/live');
  await expect(b.getByTestId('opened')).toHaveCount(0);
  await a
    .getByTestId('opened')
    .locator(`a[href="${at(id)}"]`)
    .click();
  await expect(a.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await host.context().close();
});

test('a page that was open before the room opened offers to come in', async ({ browser }) => {
  test.setTimeout(150_000);
  const id = await schedule(await team(browser));
  const a = await person(browser, { name: name('ก') });
  await a.goto(at(id));
  await expect(a.getByRole('button', { name: 'เตือนฉันเมื่อเปิดห้อง' })).toBeVisible();
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  // it looks twice a minute; nobody is taken into a room by surprise
  await a.getByRole('button', { name: 'เข้าฟัง' }).click({ timeout: 70_000 });
  await expect(a.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await expect(a.getByRole('heading', { level: 1 })).toBeFocused();
  await host.context().close();
});

const LINE_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 Line/14.9.0/IAB';

test.describe('browsers that cannot do it', () => {
  test('no live sound inside LINE: says so, and leads to the browser of the machine', async ({
    browser,
  }) => {
    const id = await schedule(await team(browser));
    const host = await person(browser, { member: HOST_1 });
    await openRoom(host, id);
    const { viewport, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
    const page = await person(
      browser,
      { name: name('ก') },
      {
        userAgent: LINE_AGENT,
        viewport,
        deviceScaleFactor,
        isMobile,
        hasTouch,
      },
    );
    await page.addInitScript(() => {
      delete (window as { RTCPeerConnection?: unknown }).RTCPeerConnection;
    });
    await page.goto(at(id));
    const box = page.getByTestId('elsewhere');
    await expect(box).toContainText('เบราว์เซอร์นี้ใช้เสียงสดไม่ได้');
    const out = box.getByRole('link', { name: 'เปิดในเบราว์เซอร์ของเครื่อง' });
    await expect(out).toHaveAttribute('href', /\/pativedha\/live\/[^?]+\?openExternalBrowser=1$/);
    // nobody is left with buttons that do nothing
    await expect(page.getByTestId('room-bar')).toHaveCount(0);
    await host.context().close();
  });

  test('no microphone: listening goes on, and the window says how to speak', async ({
    browser,
  }) => {
    const id = await schedule(await team(browser));
    const host = await person(browser, { member: HOST_1 });
    await openRoom(host, id);
    const page = await person(browser, { name: name('ก') });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
    });
    await enter(page, id);
    await page.getByRole('button', { name: 'ยกมือขอพูด' }).click();
    const d = page.getByRole('dialog', { name: 'ก่อนขึ้นพูด' });
    await expect(d.getByTestId('elsewhere')).toContainText('เบราว์เซอร์นี้ใช้ไมโครโฟนไม่ได้');
    await d.getByRole('button', { name: 'คัดลอกลิงก์' }).click();
    await expect(d.getByText('คัดลอกลิงก์แล้ว')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(at(id));
    await expect(d.getByRole('button', { name: 'ยกมือขอพูด' })).toBeDisabled();
    await d.getByRole('button', { name: 'ยกเลิก' }).click();
    await expect(page.getByTestId('listener')).toHaveCount(1);
    await host.context().close();
  });

  test('a sound server that does not answer: the page says so and offers to try again', async ({
    browser,
  }) => {
    const id = await schedule(await team(browser));
    const host = await person(browser, { member: HOST_1 });
    await openRoom(host, id);
    const page = await person(browser, { name: name('ก') });
    await page.routeWebSocket(/55880/, () => undefined);
    await page.goto(at(id));
    await expect(page.getByTestId('out')).toContainText('ต่อเสียงของห้องนี้ไม่ได้', {
      timeout: 30_000,
    });
    await expect(page.getByRole('button', { name: 'เข้าห้องอีกครั้ง' })).toBeVisible();
    await host.context().close();
  });
});

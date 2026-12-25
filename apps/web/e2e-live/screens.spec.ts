import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import path from 'node:path';
import { adminLoginUi, devLogin, horizontalOverflow } from '../e2e/helpers';
import { findForbidden } from '../src/lib/forbidden-words';
import {
  at,
  confirmAndSend,
  enter,
  HOST_1,
  mic,
  name,
  openRoom,
  person,
  schedule,
  TAG,
  team,
  TEAM,
} from './helpers';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');
/** The three widths of the owner's order for ห้องสนทนาสด. */
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
/** The PO's order of 2026-12-25 asks for the widths of the boards. */
const BOARD_WIDTHS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];
type Kind = 'page' | 'dialog' | 'admin';

/** What holds for every page and every width; the picture goes to docs/screenshots. */
async function check(page: Page, shot: string, kind: Kind, widths = WIDTHS) {
  for (const w of widths) {
    await page.setViewportSize(w);
    const place = `${shot} @${w.width}`;
    await expect(page.locator('h1'), place).toHaveCount(1);
    expect(findForbidden(await page.locator('body').innerText()), place).toEqual([]);
    expect(await horizontalOverflow(page), place).toBeLessThanOrEqual(0);
    if (kind !== 'admin') {
      // owner decision 13: on every page of ห้องสนทนาสด
      const help = page.getByTestId('hotlines').filter({ visible: true });
      await expect(help.locator('a[href="tel:1323"]').first(), place).toBeVisible();
      await expect(help.locator('a[href="tel:1669"]').first(), place).toBeVisible();
      await expect(page.locator('body'), place).toContainText(/ไม่รับรองการบรรลุ|รับรองการบรรลุธรรม/);
      await expect(page.locator('body'), place).toContainText(/ไม่บันทึกเสียง/);
      const header = await page.getByTestId('site-header').boundingBox();
      expect(header?.height, place).toBe(w.width < 768 ? 56 : 72);
      await expect(page.locator('meta[name="robots"]'), place).toHaveAttribute(
        'content',
        /noindex/,
      );
    }
    if (kind === 'page') await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: path.join(OUT, `${shot}-${w.width}.png`),
      fullPage: kind !== 'dialog',
    });
  }
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const a11y = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const bad = a11y.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${shot} ${width}px ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await horizontalOverflow(page), `${shot} @360`).toBeLessThanOrEqual(0);
}

/** An open room with a host, someone on the stage, someone with a hand up and a listener who has just come in. */
async function fullRoom(browser: Browser) {
  const id = await schedule(await team(browser), { tags: [TAG] });
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  await mic(host).click();
  await confirmAndSend(host, 'เปิดไมค์');
  const [speaker, hand, listener] = [
    await person(browser, { name: name('ก') }),
    await person(browser, { name: name('ข') }),
    await person(browser, { name: name('ค') }),
  ];
  for (const p of [speaker, hand]) {
    await enter(p, id);
    await p.getByRole('button', { name: 'ยกมือขอพูด' }).click();
    await confirmAndSend(p, 'ยกมือขอพูด');
  }
  await host.getByRole('button', { name: `ให้ขึ้นพูด: ${name('ก')}` }).click();
  await mic(speaker).click();
  await expect(mic(speaker)).toHaveText('ไมค์ของฉัน เปิดอยู่');
  await listener.goto('/pativedha/live');
  await listener
    .locator(`a[href="${at(id)}"]`)
    .first()
    .click();
  await expect(listener.getByTestId('on-stage')).toHaveCount(2);
  await expect(listener.getByTestId('listener')).toHaveCount(2);
  return { id, host, speaker, hand, listener };
}

test('ปฏิเวธ and the list with a room that is open (PativedhaHome, MC-Live)', async ({
  browser,
  page,
}) => {
  const { host } = await fullRoom(browser);
  await devLogin(page, 'seed-live-3', '/me');
  await page.goto('/pativedha/live');
  await expect(page.getByTestId('room-card').first()).toContainText('กำลังสด');
  await expect(page.getByTestId('site-footer')).toBeVisible();
  await check(page, 'live-list', 'page');
  await page.goto('/pativedha');
  await expect(page.getByTestId('board-card')).toBeVisible();
  await expect(page.getByTestId('live-card')).toBeVisible();
  for (const w of WIDTHS) {
    await page.setViewportSize(w);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: path.join(OUT, `live-pativedha-${w.width}.png`),
      fullPage: true,
    });
  }
  await host.context().close();
});

test('in a room: a listener, the host, the window before speaking (MC-Live-Room, -Host, -Join)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { host, listener } = await fullRoom(browser);
  await check(listener, 'live-room', 'page');
  await check(host, 'live-host', 'page');
  await listener.setViewportSize(WIDTHS[0]!);
  await listener.getByRole('button', { name: 'ยกมือขอพูด' }).click();
  await listener.getByRole('dialog').getByRole('button', { name: 'ทดสอบเสียง' }).click();
  await expect(listener.getByRole('dialog').getByRole('status')).toHaveText('ไมโครโฟนได้ยินเสียงแล้ว');
  await check(listener, 'live-join', 'dialog');
  await listener.getByRole('button', { name: 'ยกเลิก' }).click();
  await listener.getByRole('button', { name: 'แจ้งผู้ดูแลห้อง' }).click();
  await check(listener, 'live-report', 'dialog');
  await host.context().close();
});

test('a room before it opens, for a visitor and for its host; and one that is over', async ({
  browser,
  page,
}) => {
  await page.goto(at('seed-live-next'));
  await expect(page.getByRole('link', { name: 'เตือนฉันเมื่อเปิดห้อง' })).toBeVisible();
  await check(page, 'live-planned', 'page');
  const host = await person(browser, { member: HOST_1 });
  await host.goto(at('seed-live-next'));
  await expect(host.getByRole('button', { name: 'เปิดห้อง', exact: true })).toBeVisible();
  await check(host, 'live-planned-host', 'page');
  await page.goto(at('seed-live-ended'));
  await expect(page.getByTestId('ended')).toBeVisible();
  await check(page, 'live-ended', 'page');
});

test('a full room, and what is left of a cancelled one (MC-Live, MC-Live-M, MC-Admin-Live of 25 Dec)', async ({
  browser,
  page,
}) => {
  const id = await schedule(await team(browser), { tags: [TAG], maxListeners: 1 });
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const inside = await person(browser, { name: name('ก') });
  await enter(inside, id);

  // the member who had asked to be told about the room that was cancelled
  await devLogin(page, 'seed-live-1', '/me');
  await page.goto('/pativedha/live');
  const card = page.getByTestId('room-card').filter({ has: page.locator(`a[href="${at(id)}"]`) });
  await expect(card).toContainText('ห้องเต็ม');
  await expect(page.getByTestId('cancelled')).toBeVisible();
  await check(page, 'live-full-and-cancelled', 'page', BOARD_WIDTHS);
  await page.goto(at(id));
  await expect(page.getByRole('button', { name: 'ห้องเต็ม · ลองใหม่ภายหลัง' })).toBeDisabled();
  await check(page, 'live-full-room', 'page', BOARD_WIDTHS);

  const admin = await team(browser);
  await admin.goto('/admin/live');
  await admin
    .getByRole('button', { name: /^ยกเลิกห้อง/ })
    .first()
    .click();
  await expect(admin.getByRole('button', { name: 'ไม่ยกเลิก' })).toBeVisible();
  await check(admin, 'live-admin-cancel', 'admin', [BOARD_WIDTHS[0]!]);
  await inside.context().close();
  await host.context().close();
});

test('/admin/live, all four parts (MC-Admin-Live)', async ({ page }) => {
  await adminLoginUi(page, TEAM);
  for (const [shot, to] of [
    ['live-admin', '/admin/live'],
    ['live-admin-room', '/admin/live?id=seed-live-ended'],
    ['live-admin-hosts', '/admin/live?tab=hosts'],
    ['live-admin-reports', '/admin/live?tab=reports'],
    ['live-admin-log', '/admin/live?tab=log'],
  ] as const) {
    await page.goto(to);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ห้องสนทนาสด');
    await check(page, shot, 'admin');
  }
});

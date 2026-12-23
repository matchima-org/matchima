import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import path from 'node:path';
import { adminLoginUi, devLogin, horizontalOverflow } from '../e2e/helpers';
import { findForbidden } from '../src/lib/forbidden-words';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');
/** The three widths of the owner's order for ลานสนทนา. */
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const MEMBER = 'seed-board-1';
const THREAD = '/pativedha/board/t/seed-board-full';
const READER = '/knowledge/tipitaka/sutta/s1/s1-2';

interface Screen {
  name: string;
  board: string;
  path: string;
  /** Seeded member, "admin" = the moderator, none = a visitor. */
  as?: string;
  /** A page of the board itself: hotlines, the no-claim box and the site frame are on it. */
  frame?: boolean;
  act?: (page: Page) => Promise<void>;
}

const openSources = async (page: Page) => {
  await page.getByRole('button', { name: 'อ้างอิง', exact: true }).first().click();
  await expect(page.getByTestId('board-link').first()).toBeVisible();
};
const SCREENS: Screen[] = [
  { name: 'board-list', board: 'MC-Board', path: '/pativedha/board', as: MEMBER, frame: true },
  {
    name: 'board-list-sutta',
    board: 'MC-Board',
    path: '/pativedha/board?sutta=sutta%2Fs1%2Fs1-2',
    frame: true,
  },
  { name: 'board-thread', board: 'MC-Board-Thread', path: THREAD, as: MEMBER, frame: true },
  { name: 'board-thread-guest', board: 'MC-Board-Thread-Guest', path: THREAD, frame: true },
  {
    name: 'board-new',
    board: 'MC-Board-New',
    path: '/pativedha/board/new?id=seed-board-mine-changes',
    as: MEMBER,
    frame: true,
  },
  {
    name: 'board-report',
    board: 'MC-Board-Report',
    path: THREAD,
    as: MEMBER,
    act: async (page) => {
      await page.getByTestId('thread').getByRole('button', { name: 'แจ้งตรวจสอบ' }).click();
      await expect(page.getByRole('dialog').getByRole('radio')).toHaveCount(5);
    },
  },
  { name: 'board-mine', board: 'MC-Board-Mine', path: '/me/board', as: MEMBER, frame: true },
  {
    name: 'board-notices',
    board: 'MC-Board-Notif',
    path: '/me/board?tab=notices',
    as: MEMBER,
    frame: true,
  },
  {
    name: 'board-admin',
    board: 'MC-Admin-Board',
    path: '/admin/board?tab=review&id=seed-board-queue-sound',
    as: 'admin',
  },
  { name: 'board-reader-cite', board: 'ReadDeskCite', path: READER, act: openSources },
  {
    name: 'board-reader-panel',
    board: 'ReadDeskBoard',
    path: READER,
    act: async (page) => {
      await openSources(page);
      await page.getByTestId('board-link').first().click();
      await expect(page.getByTestId('board-panel').first()).toBeVisible();
    },
  },
  { name: 'board-pativedha', board: 'PativedhaHome', path: '/pativedha' },
];

async function open(page: Page, s: Screen) {
  const r = await page.goto(s.path);
  expect(r?.status()).toBe(200);
  await page.waitForLoadState('networkidle');
  await s.act?.(page);
}
async function signIn(page: Page, s: Screen) {
  if (s.as === 'admin') await adminLoginUi(page, 'moderator@example.test');
  else if (s.as) await devLogin(page, s.as, '/me');
}

for (const s of SCREENS) {
  test(`${s.name} (${s.board}): frame, hotlines, banned words, screenshots`, async ({ page }) => {
    await signIn(page, s);
    for (const w of WIDTHS) {
      await page.setViewportSize(w);
      await open(page, s);
      const at = `${s.name} @${w.width}`;
      await expect(page.locator('h1'), at).toHaveCount(1);
      expect(findForbidden(await page.locator('body').innerText()), at).toEqual([]);
      expect(await horizontalOverflow(page), at).toBeLessThanOrEqual(0);
      if (s.frame) {
        // owner decision 14: on every page of ลานสนทนา
        const help = page.getByTestId('hotlines').filter({ visible: true });
        await expect(help.locator('a[href="tel:1323"]').first(), at).toBeVisible();
        await expect(help.locator('a[href="tel:1669"]').first(), at).toBeVisible();
        await expect(
          page.getByTestId('no-claim').filter({ visible: true }).first(),
          at,
        ).toContainText('ไม่รับรองการบรรลุของใคร');
        const header = await page.getByTestId('site-header').boundingBox();
        expect(header?.height, at).toBe(w.width < 768 ? 56 : 72);
        await expect(page.getByTestId('site-footer'), at).toBeVisible();
        // not in search engines until the owner decides (MO-11)
        await expect(page.locator('meta[name="robots"]'), at).toHaveAttribute('content', /noindex/);
      }
      await page.screenshot({
        path: path.join(OUT, `${s.name}-${w.width}.png`),
        // a window over the page and the reading room are drawn as one screen
        fullPage: !s.act,
      });
    }
  });

  test(`${s.name}: axe at 390 and 1440, nothing wider than 360`, async ({ page }) => {
    await signIn(page, s);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, s);
      const a11y = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const bad = a11y.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${width}px ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
    await page.setViewportSize({ width: 360, height: 780 });
    await open(page, s);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

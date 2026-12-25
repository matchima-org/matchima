import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { findForbidden } from '../src/lib/forbidden-words';
import { hiddenSections, hiddenTraces, type PartKey } from '../src/lib/hidden-parts';
import { devLogin, horizontalOverflow } from './helpers';
import { DONOR_ROUTES } from './routes';
import { HIDDEN_ROUTES, SITE_ROUTES, THREE_WIDTHS } from './site-routes';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');

/**
 * Work order step 1 + §7: one header, one footer and one logo size on every page, at desktop / iPad / mobile;
 * no banned words on any page users see; screenshots at three widths (docs/screenshots).
 */
const ALL = [...SITE_ROUTES, ...DONOR_ROUTES.map((r) => ({ ...r }))];
/** Pages whose phone board draws the giving bottom bar: หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส. */
const GIVING_TABS = new Set<string>([
  '/giving',
  '/giving/needs',
  '/giving/temples',
  '/giving/transparency',
  '/me/giving',
]);

/**
 * Full-screen app pages whose boards draw no site footer (TipiTree, TipiVolMap, AskDeskHome; owner 2026-12-21,
 * MO-10-36). They must NOT show the footer; every other page must show all 6 columns.
 */
const NO_FOOTER = new Set(['/knowledge/tipitaka', '/knowledge/tipitaka/volumes', '/ai']);
/**
 * Below 768px these deep pages draw a title bar (back · title · search · ร่วมบุญ) in place of the logo, as their phone
 * boards do (owner 2026-12-21, MO-10-39). The reading room has no site header on phones: its own tool bar is the bar.
 */
const PHONE_BAR = new Set([
  '/about',
  '/methodology',
  '/changelog',
  '/contact',
  '/privacy',
  '/terms',
  '/knowledge/tipitaka',
  '/knowledge/tipitaka/volumes',
  '/knowledge/atthakatha',
  '/knowledge/dict',
  '/knowledge/sources',
  '/knowledge/sources/main',
  '/library/notes/n-1',
  '/library/unavailable/n-1',
  '/pariyatti/naktham',
  '/pariyatti/naktham/tri',
  '/patipatti/start',
  '/patipatti/safety',
  '/patipatti/samatha/m1',
  '/pativedha',
  '/ai',
  '/giving/needs/seed-need-open-electric',
  '/giving/needs/seed-need-closed-1',
  '/giving/needs/seed-need-open-electric/give',
  '/giving/temples/seed-temple-1',
  '/me/giving',
]);
const PHONE_NO_HEADER = new Set(['/knowledge/tipitaka/sutta/s1/s1-2']);
/**
 * What is switched off in this run: every section lib/visibility.ts hides, and the three parts behind a switch
 * (ลานสนทนา, ห้องสนทนาสด and /support are off here; with their switch on: e2e-board, e2e-live).
 */
const HIDDEN: PartKey[] = [...hiddenSections(), 'board', 'live', 'support'];
/** The site's own addresses on the page, the ones in folded menus too. */
const ownLinks = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
      .filter((a) => a.origin === location.origin)
      .map((a) => a.pathname + a.search + a.hash),
  );

async function open(page: Page, r: { path: string; login?: string }) {
  if (r.login) await devLogin(page, r.login, r.path);
  else await page.goto(r.path);
  await page.waitForLoadState('networkidle');
}

for (const r of ALL) {
  test.describe(r.name, () => {
    for (const w of THREE_WIDTHS) {
      test(`shell + banned words @${w.label}`, async ({ page }) => {
        await page.setViewportSize({ width: w.width, height: w.height });
        await open(page, r);
        const header = page.getByTestId('site-header');
        const phone = w.width < 768;
        if (phone && PHONE_NO_HEADER.has(r.path)) {
          await expect(header).toBeHidden();
        } else {
          const box = await header.boundingBox();
          expect(box?.height).toBe(phone ? 56 : 72); // work order step 1
          if (phone && PHONE_BAR.has(r.path)) {
            await expect(page.getByTestId('site-logo')).toBeHidden();
            const bar = page.getByTestId('site-bar');
            await expect(bar.getByRole('link', { name: 'ย้อนกลับ' })).toBeVisible();
            await expect(header.getByRole('link', { name: 'ร่วมบุญ' })).toBeVisible();
            await expect(header.getByRole('link', { name: 'ค้นหา' })).toBeVisible();
          } else {
            await expect(page.getByTestId('site-bar')).toBeHidden();
            const logo = page.getByTestId('site-logo');
            const icon = await logo.locator('svg').boundingBox();
            expect(icon?.width).toBe(30);
            expect(await logo.locator('span').evaluate((e) => getComputedStyle(e).fontSize)).toBe(
              '21px',
            );
          }
        }
        if (NO_FOOTER.has(r.path)) {
          await expect(page.getByTestId('site-footer')).toHaveCount(0);
        } else {
          await expect(page.getByTestId('site-footer')).toBeVisible();
          const cols = page.getByTestId('site-footer').locator('h2');
          // 6 columns; mobile renders each title in the fold and the open list (one is display:none)
          expect(await cols.count()).toBe(12);
        }
        const text = await page.locator('body').innerText();
        expect(findForbidden(text)).toEqual([]);
        // PO 2026-12-25: no sentence, button or link on any page speaks of a part that is switched off
        expect(hiddenTraces(HIDDEN, text, await ownLinks(page))).toEqual([]);
        // Below 768px the giving overview pages carry the giving menu in the bottom bar (UI-M-Home, MO-12-3)
        const bottomNav = page.getByTestId(GIVING_TABS.has(r.path) ? 'giving-tabs' : 'bottom-nav');
        if (w.width < 768) await expect(bottomNav).toBeVisible();
        else await expect(bottomNav).toBeHidden();
        if (GIVING_TABS.has(r.path)) await expect(page.getByTestId('bottom-nav')).toHaveCount(0);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        ).toBe(true);
      });
    }
  });
}

for (const r of SITE_ROUTES) {
  test(`${r.name} screenshots + axe + 360px`, async ({ page }) => {
    for (const w of THREE_WIDTHS) {
      await page.setViewportSize({ width: w.width, height: w.height });
      await open(page, r);
      await page.screenshot({ path: path.join(OUT, `${r.name}-${w.label}.png`), fullPage: true });
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, r);
      const a11y = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const bad = a11y.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${width}px ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
    await page.setViewportSize({ width: 360, height: 780 });
    await open(page, r);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

test('the four main menus, giving button and sign-in are in the header', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'เมนูหลัก' }).first();
  for (const m of ['ปริยัติ', 'ปฏิบัติ', 'ปฏิเวธ', 'หอไตร']) {
    await expect(nav.getByRole('link', { name: m })).toBeVisible();
  }
  const header = page.getByTestId('site-header');
  await expect(header.getByRole('link', { name: 'ค้นหา' })).toHaveAttribute('href', '/search');
  await expect(header.getByRole('link', { name: 'ร่วมบุญ' })).toHaveAttribute('href', '/giving');
  await expect(header.getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible();
});

test('home does not show a scripture quote while no edition is imported', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('ข้อความจากพระไตรปิฎก')).toHaveCount(0);
});

/** The longest that one page may take, `next dev` building it included. */
const PAGE_MS = 60_000;

test('every link of the header and the footer leads to a page, and its #part is on that page', async ({
  page,
}) => {
  await page.goto('/about');
  const hrefs = await page
    .locator('header a[href^="/"], [data-testid="site-footer"] a[href^="/"]')
    .evaluateAll((l) => [...new Set(l.map((a) => a.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(15);
  // `next dev` builds each page when it is asked for: up to half a minute on a busy machine. The time goes by the page
  test.setTimeout(hrefs.length * PAGE_MS);
  for (const href of hrefs) {
    const r = await page.request.get(href, { timeout: PAGE_MS });
    expect(r.status(), href).toBe(200);
    const part = href.split('#')[1];
    if (part) expect(await r.text(), href).toContain(`id="${part}"`);
  }
});

test('the chips and the pages of the giving lists stay in the giving section', async ({ page }) => {
  for (const at of ['/giving', '/giving/needs']) {
    await page.goto(at);
    const hrefs = await page
      .locator('main a[href*="?"]')
      .evaluateAll((l) => l.map((a) => a.getAttribute('href')!));
    expect(hrefs.length, at).toBeGreaterThan(0);
    for (const href of hrefs) expect(href, at).toMatch(/^\/(giving|login)\b/);
  }
});

test('the title is in the head of the page as it is sent, also where the page waits for data', async ({
  page,
}) => {
  const pages = ['/', '/giving', '/giving/needs', '/search', '/knowledge/tipitaka'];
  test.setTimeout(pages.length * PAGE_MS);
  for (const at of pages) {
    const html = await (await page.request.get(at, { timeout: PAGE_MS })).text();
    expect(html.slice(0, html.indexOf('</head>')), at).toContain('<title>');
  }
});

test('unknown page shows the 404 state inside the site frame', async ({ page }) => {
  const r = await page.goto('/this-page-does-not-exist');
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'ไม่พบหน้า (404)' })).toBeVisible();
  await expect(page.getByTestId('site-footer')).toBeVisible();
});

for (const p of HIDDEN_ROUTES) {
  test(`hidden section ${p} answers 404`, async ({ page }) => {
    const r = await page.goto(p);
    expect(r?.status()).toBe(404);
  });
}

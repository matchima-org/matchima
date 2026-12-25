import { expect, test } from '@playwright/test';
import { preview } from '../src/i18n/th-preview';
import { findForbidden } from '../src/lib/forbidden-words';

/** SITE_MODE=preview (DECISIONS MO-9-2): read-only site, banner everywhere, nobody signs in, crawlers stay out. */

test('reading pages are open, carry the banner, noindex, and no sign-in button', async ({
  page,
}) => {
  for (const path of ['/', '/knowledge', '/pariyatti', '/patipatti', '/ai', '/search', '/giving']) {
    const r = await page.goto(path);
    expect(r!.status(), path).toBe(200);
    expect(r!.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
    await expect(page.getByTestId('preview-banner'), path).toHaveText(preview.banner);
    await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute(
      'content',
      /noindex, nofollow/,
    );
    await expect(
      page.getByTestId('site-header').getByRole('link', { name: 'เข้าสู่ระบบ' }),
      path,
    ).toHaveCount(0);
    expect(findForbidden(await page.locator('body').innerText()), path).toEqual([]);
  }
});

test('sign-in, account, admin, LIFF, dev, support, report and give pages show the preview notice', async ({
  page,
}) => {
  for (const path of [
    '/login',
    '/signup',
    '/welcome',
    '/me',
    '/me/account',
    '/admin',
    '/admin/login',
    '/liff',
    '/liff/temple/new',
    '/dev/login',
    '/support',
    '/giving/report',
    '/giving/needs/seed-need-open-electric/give',
  ]) {
    const r = await page.goto(path);
    expect(r!.status(), path).toBe(200);
    expect(new URL(page.url()).pathname, path).toBe(path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(preview.closed.title);
    // no sign-in form, no fake user picker, no slip upload
    await expect(page.locator('input[type="file"]'), path).toHaveCount(0);
    await expect(page.locator('form'), path).toHaveCount(0);
  }
});

test('writes through the proxies are refused and no session is created', async ({ page }) => {
  for (const [method, path] of [
    ['post', '/bff/me/delete'],
    ['post', '/bff/needs/x/donations'],
    ['patch', '/bff/me/account'],
    ['post', '/bff-admin/admin/needs/x/verify'],
  ] as const) {
    const r = await page.request[method](path, { data: {} });
    expect(r.status(), `${method} ${path}`).toBe(403);
    expect(await r.json()).toMatchObject({ code: 'PREVIEW_READ_ONLY' });
  }
  const sessionLogin = await page.request.post('/auth/dev-login', {
    form: { userId: 'seed-donor-1' },
    maxRedirects: 0,
  });
  expect(sessionLogin.status()).not.toBe(303);
  expect((await page.context().cookies()).map((c) => c.name)).not.toContain('sd_at');
});

test('ลานสนทนา and ห้องสนทนาสด stay off in preview even with their switches on', async ({
  page,
}) => {
  for (const path of [
    '/pativedha/board',
    '/pativedha/board/new',
    '/pativedha/board/t/x',
    '/pativedha/board/media/x',
    '/me/board',
    '/admin/board',
    '/bff/board/suttas?q=x',
    '/pativedha/live',
    '/pativedha/live/x',
    '/admin/live',
  ])
    expect((await page.request.get(path)).status(), path).toBe(404);
  for (const path of ['/', '/pativedha', '/knowledge/tipitaka/sutta/s1/s1-2']) {
    await page.goto(path);
    await expect(page.locator('a[href*="/board"], a[href*="/live"]'), path).toHaveCount(0);
    expect(await page.content(), path).not.toMatch(/ลานสนทนา|ห้องสนทนาสด/);
  }
});

test('robots.txt closes the site and /health answers', async ({ page }) => {
  const robots = await (await page.request.get('/robots.txt')).text();
  expect(robots).toMatch(/Disallow: \/\s*$/m);
  expect(robots).not.toContain('Sitemap');
  expect((await page.request.get('/health')).status()).toBe(200);
  expect((await page.request.get('/healthz')).status()).toBe(200);
});

test('mobile bottom menu has the four menus and no sign-in', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/knowledge');
  const nav = page.getByTestId('bottom-nav');
  await expect(nav.getByRole('link')).toHaveCount(4);
  await expect(nav.getByRole('link', { name: 'เข้าสู่ระบบ' })).toHaveCount(0);
});

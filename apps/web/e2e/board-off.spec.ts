import { expect, test } from '@playwright/test';
import { adminLoginUi, API, devLogin, liffLogin } from './helpers';

/**
 * ลานสนทนา (docs/PRD.md §15) is behind BOARD_ENABLED, off by default. While it is off nothing answers, nothing links
 * to it and the rest of the site is as it was. With the switch on: e2e-board/.
 */
const PAGES = [
  '/pativedha/board',
  '/pativedha/board?room=TEXT',
  '/pativedha/board/new',
  '/pativedha/board/t/seed-board-full',
  '/pativedha/board/media/x',
  '/me/board',
  '/me/board?tab=notices',
  '/admin/board',
  '/admin/board/media/x',
  '/bff/board/suttas?q=x',
];
const API_ROUTES = [
  ['GET', '/board/config'],
  ['GET', '/board/threads'],
  ['GET', '/board/threads/x'],
  ['GET', '/board/reader?path=sutta/s1/s1-2'],
  ['GET', '/board/media/x'],
  ['POST', '/board/threads'],
  ['POST', '/board/posts/x/anumodana'],
  ['POST', '/board/posts/x/report'],
  ['GET', '/me/board'],
  ['GET', '/admin/board/queue'],
  ['POST', '/admin/board/posts/x/decision'],
] as const;

/** No address and no word of it, in anything the page sends (menus that are folded away count too). */
async function noTrace(page: import('@playwright/test').Page) {
  await expect(page.locator('a[href*="/board"]')).toHaveCount(0);
  expect(await page.content()).not.toContain('ลานสนทนา');
}

test('every address of ลานสนทนา answers 404 to a visitor, a member and a Verifier', async ({
  page,
}) => {
  const all404 = async (who: string) => {
    for (const p of PAGES) expect((await page.request.get(p)).status(), `${who} ${p}`).toBe(404);
  };
  await all404('visitor');
  await liffLogin(page, '[ชื่อที่แสดง]');
  await all404('member');
  await adminLoginUi(page, 'verifier-b@example.test');
  await all404('verifier');
  const r = await page.goto('/pativedha/board');
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'ไม่พบหน้า (404)' })).toBeVisible();
});

test('the api refuses every request for it, with or without a session', async ({ page }) => {
  for (const [method, path] of API_ROUTES) {
    const r = await page.request.fetch(`${API}/v1${path}`, { method });
    expect(r.status(), `${method} ${path}`).toBe(404);
  }
  await liffLogin(page, '[ชื่อที่แสดง]');
  const w = await page.request.post('/bff/board/threads', {
    headers: {
      'x-sd-csrf': (await page.context().cookies()).find((c) => c.name === 'sd_csrf')?.value ?? '',
    },
    data: { title: '[หัวข้อกระทู้]', body: '[ข้อความ]' },
  });
  expect(w.status()).toBe(404);
});

test('nothing links to it: ปฏิเวธ, the reading room, /me and the public pages', async ({ page }) => {
  for (const p of [
    '/',
    '/pativedha',
    '/patipatti',
    '/knowledge',
    '/knowledge/tipitaka/sutta/s1/s1-2',
    '/giving',
  ]) {
    await page.goto(p);
    await noTrace(page);
  }
  await devLogin(page, 'seed-donor-1', '/me');
  for (const p of ['/me', '/me/account', '/me/giving']) {
    await page.goto(p);
    await noTrace(page);
  }
});

test('/admin has no menu row for it, and the microphone stays closed', async ({ page }) => {
  await adminLoginUi(page, 'verifier-b@example.test');
  await page.goto('/admin/giving');
  await noTrace(page);
  await page.goto('/admin/audit');
  await noTrace(page);
  const policy = (await page.request.get('/pativedha')).headers()['permissions-policy'];
  expect(policy).toContain('microphone=()');
});

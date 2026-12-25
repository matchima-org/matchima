import { expect, type Page, test } from '@playwright/test';
import { adminLoginUi, API, devLogin, liffLogin } from './helpers';

/**
 * ห้องสนทนาสด (docs/PRD.md §16) is behind LIVE_ENABLED, off by default. While it is off nothing answers, nothing links
 * to it, and no page may use the microphone or reach a sound server. With the switch on: e2e-live/.
 */
const PAGES = [
  '/pativedha/live',
  '/pativedha/live/seed-live-next',
  '/admin/live',
  '/admin/live?tab=hosts',
];
const API_ROUTES = [
  ['GET', '/live/rooms'],
  ['GET', '/live/rooms/x'],
  ['GET', '/live/rooms/x/state'],
  ['POST', '/live/rooms/x/remind'],
  ['POST', '/live/rooms/x/join'],
  ['POST', '/live/rooms/x/open'],
  ['POST', '/live/rooms/x/hand'],
  ['POST', '/live/rooms/x/report'],
  ['POST', '/live/rooms/x/host'],
  ['POST', '/live/rooms/x/reports/y/ack'],
  ['GET', '/admin/live/rooms'],
  ['POST', '/admin/live/rooms'],
  ['GET', '/admin/live/hosts'],
  ['POST', '/admin/live/hosts'],
  ['GET', '/admin/live/reports'],
  ['GET', '/admin/live/log'],
] as const;

/** No address and no word of it, in anything the page sends (menus that are folded away count too). */
async function noTrace(page: Page) {
  await expect(page.locator('a[href*="/live"]')).toHaveCount(0);
  expect(await page.content()).not.toContain('ห้องสนทนาสด');
}

test('every address of ห้องสนทนาสด answers 404 to a visitor, a member and a Verifier', async ({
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
  const r = await page.goto('/pativedha/live');
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'ไม่พบหน้า (404)' })).toBeVisible();
});

test('the api refuses every request for it, with or without a session', async ({ page }) => {
  for (const [method, path] of API_ROUTES) {
    const r = await page.request.fetch(`${API}/v1${path}`, { method });
    expect(r.status(), `${method} ${path}`).toBe(404);
  }
  await liffLogin(page, '[ชื่อที่แสดง]');
  const csrf = (await page.context().cookies()).find((c) => c.name === 'sd_csrf')?.value ?? '';
  for (const [method, path] of API_ROUTES.filter(([, p]) => p.startsWith('/live/'))) {
    const r = await page.request.fetch(`/bff${path}`, {
      method,
      headers: { 'x-sd-csrf': csrf },
      ...(method === 'POST' && { data: {} }),
    });
    expect(r.status(), `member ${method} ${path}`).toBe(404);
  }
});

test('nothing links to it: ปฏิเวธ, the public pages, /me and /admin', async ({ page }) => {
  test.slow(); // ten pages and two sign-ins: it took 90 s, the whole limit, on a busy machine
  for (const p of ['/', '/pativedha', '/patipatti', '/knowledge', '/giving', '/about']) {
    await page.goto(p);
    await noTrace(page);
  }
  await devLogin(page, 'seed-donor-1', '/me');
  for (const p of ['/me', '/me/account']) {
    await page.goto(p);
    await noTrace(page);
  }
  await adminLoginUi(page, 'verifier-b@example.test');
  for (const p of ['/admin/giving', '/admin/audit']) {
    await page.goto(p);
    await noTrace(page);
  }
});

test('no page may use the microphone or connect anywhere new', async ({ page }) => {
  const h = (await page.request.get('/pativedha')).headers();
  expect(h['permissions-policy']).toContain('microphone=()');
  const connect = /connect-src ([^;]*)/.exec(h['content-security-policy'] ?? '')?.[1] ?? '';
  // "ws:" alone is the dev server's own reload channel
  expect(connect.split(' ').filter((x) => !/^('self'|ws:|https:\/\/\*\.line)/.test(x))).toEqual([]);
});

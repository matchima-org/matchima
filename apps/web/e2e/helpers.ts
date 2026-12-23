import { IDENTITY_CHECKLIST } from '@matchima/shared';
import { createHmac, randomBytes } from 'node:crypto';
import { type Page } from '@playwright/test';

/** Fake-mode login through the dev user picker (exactly what a developer clicks). */
export async function devLogin(page: Page, userId: string, next = '/') {
  await page.goto(`/dev/login?next=${encodeURIComponent(next)}`);
  await page
    .locator('form', { has: page.locator(`input[name="userId"][value="${userId}"]`) })
    .getByRole('button')
    .click();
  await page.waitForURL((u) => !u.pathname.startsWith('/dev/login'));
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

export const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
/** Seeded local Verifiers (apps/api/prisma/seed.ts). Local-only credentials, never used outside dev. */
const ADMIN = {
  password: process.env.E2E_ADMIN_PASSWORD ?? 'local-dev-only-password',
  totpSecret: process.env.E2E_TOTP_SECRET ?? 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD',
};

/** A fresh LINE user per run (fake auth only accepts "fake:<lineUserId>:<name>"). Cookies land in the page's context. */
export async function liffLogin(page: Page, name: string) {
  const id = `e2e-${randomBytes(6).toString('hex')}`;
  const r = await page.request.post('/auth/liff', { data: { idToken: `fake:${id}:${name}` } });
  if (r.status() !== 204) throw new Error(`liff login failed: ${r.status()}`);
}

function base32(s: string) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '')) bits += a.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
}
export function totp(secret: string, now = Date.now()) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const h = createHmac('sha1', base32(secret)).update(msg).digest();
  const o = h[h.length - 1]! & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Verifier api session (the admin UI arrives in Phase 7; here the api is called directly). */
export async function adminApi(page: Page, email = 'verifier-a@example.test') {
  const r = await page.request.post(`${API}/v1/admin/auth/login`, {
    data: { email, password: ADMIN.password, totp: totp(ADMIN.totpSecret) },
  });
  if (!r.ok()) throw new Error(`admin login failed: ${r.status()} ${await r.text()}`);
  const { accessToken } = (await r.json()) as { accessToken: string };
  const headers = { authorization: `Bearer ${accessToken}` };
  return {
    get: async <T>(path: string) =>
      (await (await page.request.get(`${API}/v1${path}`, { headers })).json()) as T,
    post: async (path: string, data: unknown) =>
      page.request.post(`${API}/v1${path}`, { headers, data }),
  };
}

export const allChecklist = () => Object.fromEntries(IDENTITY_CHECKLIST.map(([k]) => [k, true]));

/** 1×1 PNG: valid image for upload tests (the api re-encodes and strips metadata). */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
export const file = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });

/** Browser-session call through /bff (what the UI does), with the CSRF double-submit header. */
export async function bffCall(
  page: Page,
  method: 'POST' | 'GET' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
  multipart?: Record<string, string | { name: string; mimeType: string; buffer: Buffer }>,
) {
  const csrf = (await page.context().cookies()).find((c) => c.name === 'sd_csrf')?.value ?? '';
  const r = await page.request.fetch(`/bff${path}`, {
    method,
    headers: { 'x-sd-csrf': csrf },
    ...(multipart ? { multipart } : data !== undefined ? { data } : {}),
  });
  if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
}

/** Signs in to /admin through the real login form once per worker, then reuses that Verifier session. */
const uiSessions = new Map<string, { name: string; value: string }[]>();
export async function adminLoginUi(page: Page, email: string) {
  const cached = uiSessions.get(email);
  if (cached) {
    const url = new URL(page.url().startsWith('http') ? page.url() : 'http://localhost:3000');
    await page
      .context()
      .addCookies(cached.map((c) => ({ ...c, url: process.env.E2E_BASE_URL ?? url.origin })));
    await page.goto('/admin');
    return;
  }
  // A TOTP code lives 30 s and the api accepts only the current one. On a cold dev server the first submit compiles
  // the login action, which can outlast the code (the 401 flake of 13 Dec 2026). So: start each attempt with at least
  // 20 s left in the window, and give a code that expired in flight one more try with a fresh code. A wrong password
  // or secret still fails twice.
  for (let attempt = 1; ; attempt++) {
    const left = 30_000 - (Date.now() % 30_000);
    if (left < 20_000) await page.waitForTimeout(left + 200);
    await page.goto('/admin/login');
    await page.getByLabel('อีเมล').fill(email);
    await page.getByLabel('รหัสผ่าน').fill(ADMIN.password);
    await page.getByLabel('รหัส 2FA (6 หลัก)').fill(totp(ADMIN.totpSecret));
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    // a Verifier lands on /admin/giving, a moderator of ลานสนทนา on /admin/board
    const inside = (u: URL) => /^\/admin\/(?!login$)/.test(u.pathname);
    await page.waitForURL((u) => inside(u) || u.searchParams.has('error'));
    if (inside(new URL(page.url()))) break;
    if (attempt >= 2) throw new Error(`admin login failed twice for ${email}`);
  }
  uiSessions.set(
    email,
    (await page.context().cookies())
      .filter((c) => c.name === 'sd_adm' || c.name === 'sd_csrf')
      .map(({ name, value }) => ({ name, value })),
  );
}

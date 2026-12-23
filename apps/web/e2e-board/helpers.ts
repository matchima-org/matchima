import type { BoardWriteResult } from '@matchima/shared';
import { type Browser, expect, type Page } from '@playwright/test';
import { adminLoginUi, bffCall, liffLogin } from '../e2e/helpers';

/** Texts of these tests are the boards' own blanks: nothing here teaches, claims or names anything. */
export const TITLE = '[หัวข้อกระทู้]';
export const TEXT = '[ข้อความ]';
export const NAME = '[ชื่อที่แสดง]';
export const NOTE = '[เหตุผล]';
export const VIDEO = 'https://video.example.com/watch?v=sample';

/** Sample text of the corpus with a thread of its own per test run is not possible, so tests share this one. */
export const SUTTA = { path: 'sutta/s2/s2-3', title: '[เรื่องตัวอย่าง ๒.๓]' };

/** A second person with their own cookies. */
export async function person(browser: Browser, name?: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  if (name) await liffLogin(page, name);
  return page;
}
export async function moderator(browser: Browser): Promise<Page> {
  const page = await person(browser);
  await adminLoginUi(page, 'moderator@example.test');
  return page;
}

/** A silent sound of the given length (8 kHz WAV). */
export function wav(seconds: number): Buffer {
  const rate = 8000;
  const b = Buffer.alloc(44 + rate * seconds, 128);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(36 + rate * seconds, 4);
  b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(rate * seconds, 40);
  return b;
}

/** Presses a send button and gives back what the api answered. */
export async function sent(page: Page, button: string): Promise<BoardWriteResult> {
  const [r] = await Promise.all([
    page.waitForResponse(
      (x) => /\/bff\/board\/(threads|replies)/.test(x.url()) && x.request().method() !== 'GET',
    ),
    page.getByRole('button', { name: button, exact: true }).click(),
  ]);
  expect(r.ok(), `${r.status()} ${r.ok() ? '' : await r.text()}`).toBe(true);
  return (await r.json()) as BoardWriteResult;
}

/** A text-only thread straight through /bff, for tests about something else than the form. */
export async function textThread(page: Page, title = TITLE): Promise<string> {
  const r = (await bffCall(page, 'POST', '/board/threads', {
    room: 'TEXT',
    title,
    body: TEXT,
    tags: [],
    media: [],
    submit: true,
    consent: { ownMedia: false, noOthers: false, rules: true },
  })) as BoardWriteResult;
  expect(r.status).toBe('PUBLISHED');
  return r.id;
}

/** One decision in the queue, as a moderator makes it. */
export async function decide(
  mod: Page,
  tab: 'review' | 'reported' | 'reader' | 'approved',
  id: string,
  decision: 'อนุมัติ' | 'ขอให้แก้' | 'ซ่อน',
  note?: string,
) {
  await mod.goto(`/admin/board?tab=${tab}&id=${id}`);
  const card = mod.getByTestId('queue-detail');
  if (note) await card.getByRole('textbox').fill(note);
  await card.getByRole('button', { name: decision, exact: true }).click();
  await mod.waitForURL((u) => !u.searchParams.has('id'));
}

/** What a visitor gets for an address: the status only. */
export const status = async (page: Page, path: string) => (await page.request.get(path)).status();

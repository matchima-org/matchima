import type { LiveJoinView, LiveRoomInput, LiveStateView } from '@matchima/shared';
import { type Browser, type BrowserContextOptions, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { adminLoginUi, bffCall, devLogin, liffLogin } from '../e2e/helpers';

/** Texts of these tests are the boards' own blanks; a letter tells two people apart. Nobody real is named. */
export const ROOM = '[หัวข้อห้อง]';
export const HOST = '[ชื่อผู้ดูแลห้อง]';
export const name = (letter: string) => `[ชื่อที่แสดง ${letter}]`;
/** Seeded members who hold the role, and the team account that makes rooms (apps/api/prisma/seed-live.ts). */
export const HOST_1 = 'seed-live-host-1';
export const HOST_2 = 'seed-live-host-2';
export const TEAM = 'live@example.test';
/** The first text of the sample corpus, at its second item. */
export const TAG = {
  label: '[เรื่องตัวอย่าง ๑.๒] ๙/๒',
  path: 'sutta/s1/s1-2',
  edition: 'main',
  n: 2,
  title: '[เรื่องตัวอย่าง ๑.๒]',
  ref: '๙/๒',
  pitaka: 'พระสุตตันตปิฎก',
  editionName: '[ฉบับหลัก]',
};

declare global {
  interface Window {
    /** Every connection the page has opened, see `person`. */
    pcs: RTCPeerConnection[];
    /** An intruder's own program, see `intruder`. */
    LivekitClient: typeof import('livekit-client');
    room: import('livekit-client').Room;
    gone: string | null;
    data: number;
  }
}

/**
 * Somebody with a browser of their own. The connections their page opens are kept where a test finds them, so that what
 * is heard can be read from the browser itself and not from what the app says about it.
 */
export async function person(
  browser: Browser,
  as: { member: string } | { name: string } | null = null,
  options?: BrowserContextOptions,
): Promise<Page> {
  const context = await browser.newContext(options);
  await context.addInitScript(() => {
    // A visitor's browser plays no sound before a press. Playwright's own questions to the page count as one, so the
    // rule is kept here: only a real press on this page counts.
    let pressed = false;
    for (const what of ['pointerdown', 'keydown'])
      window.addEventListener(what, (e) => (pressed ||= e.isTrusted), { capture: true });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return pressed
        ? play.call(this)
        : Promise.reject(new DOMException('no press yet', 'NotAllowedError'));
    };
    window.pcs = [];
    if (!window.RTCPeerConnection) return;
    window.RTCPeerConnection = new Proxy(window.RTCPeerConnection, {
      construct(Real, args: ConstructorParameters<typeof RTCPeerConnection>) {
        const pc = new Real(...args);
        window.pcs.push(pc);
        return pc;
      },
    });
  });
  const page = await context.newPage();
  if (as && 'member' in as) await devLogin(page, as.member, '/me');
  else if (as) await liffLogin(page, as.name);
  return page;
}

export async function team(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await adminLoginUi(page, TEAM);
  return page;
}

/** What the pages of /admin send, with the same header. */
export async function adminCall(
  page: Page,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  to: string,
  data?: unknown,
) {
  const csrf = (await page.context().cookies()).find((c) => c.name === 'sd_csrf')?.value ?? '';
  return page.request.fetch(`/bff-admin${to}`, {
    method,
    headers: { 'x-sd-csrf': csrf },
    ...(data !== undefined && { data }),
  });
}

/** A room in the schedule, an hour from now. The form that makes one is tested in admin.spec.ts. */
export async function schedule(mod: Page, over: Partial<LiveRoomInput> = {}): Promise<string> {
  const r = await adminCall(mod, 'POST', '/admin/live/rooms', {
    title: ROOM,
    room: 'TEXT',
    startsAt: new Date(Date.now() + 3600_000).toISOString(),
    hostIds: [HOST_1],
    ...over,
  });
  expect(r.status(), await r.text()).toBe(201);
  return ((await r.json()) as { id: string }).id;
}

export const at = (id: string) => `/pativedha/live/${id}`;

/** A host opens a room the way a host does. */
export async function openRoom(host: Page, id: string) {
  await host.goto(at(id));
  await host.getByRole('button', { name: 'เปิดห้อง', exact: true }).click();
  await expect(host.getByTestId('hands')).toBeVisible();
}

/** Comes in by the address. Inside = the page offers to raise a hand. */
export async function enter(page: Page, id: string) {
  await page.goto(at(id));
  await expect(page.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
}

/** ก่อนขึ้นพูด (MC-Live-Join): the three lines, the test of the microphone, then the button at the end. */
export async function confirmAndSend(page: Page, button: 'ยกมือขอพูด' | 'เปิดไมค์') {
  const d = page.getByRole('dialog', { name: 'ก่อนขึ้นพูด' });
  for (const box of await d.getByRole('checkbox').all()) await box.check();
  await d.getByRole('button', { name: 'ทดสอบเสียง' }).click();
  await expect(d.getByRole('status')).toHaveText('ไมโครโฟนได้ยินเสียงแล้ว');
  await d.getByRole('button', { name: button }).click();
  await expect(d).toBeHidden();
}

export const mic = (page: Page) => page.getByTestId('my-mic');

/** How much sound reached this browser in a second and a half; 0 = silence. */
export async function heard(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const energy = async () => {
      let sum = 0;
      for (const pc of window.pcs)
        for (const s of (await pc.getStats()).values())
          if (s.type === 'inbound-rtp' && s.kind === 'audio') sum += s.totalAudioEnergy ?? 0;
      return sum;
    };
    const before = await energy();
    await new Promise((r) => setTimeout(r, 1500));
    return (await energy()) - before;
  });
}
/** The test microphone beeps at least once a second, so a second and a half always holds a beep. */
export async function hears(page: Page) {
  await expect.poll(() => heard(page), { timeout: 20_000 }).toBeGreaterThan(1e-4);
}
export async function hearsNothing(page: Page) {
  await expect.poll(() => heard(page), { timeout: 20_000 }).toBeLessThan(1e-6);
}

// ---- past our pages ------------------------------------------------------------------------------------------------

/** What the api answers a member who comes in. */
export const pass = (page: Page, id: string) =>
  bffCall(page, 'POST', `/live/rooms/${id}/join`) as Promise<LiveJoinView>;
export const state = (page: Page, id: string) =>
  bffCall(page, 'GET', `/live/rooms/${id}/state`) as Promise<LiveStateView>;

/**
 * Somebody who talks to the sound server with a program of their own: livekit-client and a pass, none of our pages. The
 * address is answered by the test itself; localhost, because a browser gives the microphone to secure pages only.
 */
export async function intruder(browser: Browser): Promise<Page> {
  // a page that the test answers itself has no address, and Chromium lets such a page reach this computer only if allowed
  const context = await browser.newContext({ permissions: ['microphone', 'local-network-access'] });
  const page = await context.newPage();
  const program = path.resolve(
    __dirname,
    '../node_modules/livekit-client/dist/livekit-client.umd.js',
  );
  await page.route('http://localhost:55899/**', (r) =>
    r.request().url().endsWith('.js')
      ? r.fulfill({ path: program, contentType: 'text/javascript' })
      : r.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><title>-</title><script src="/client.js"></script>',
        }),
  );
  await page.goto('http://localhost:55899/');
  return page;
}

/** true = the sound server let them in. */
export async function connect(page: Page, p: Pick<LiveJoinView, 'url' | 'token'>) {
  return page.evaluate(
    async ([url, token]) => {
      const L = window.LivekitClient;
      const room = new L.Room();
      window.room = room;
      window.gone = null;
      window.data = 0;
      room.on(L.RoomEvent.Disconnected, (r) => {
        window.gone = r === undefined ? 'unknown' : L.DisconnectReason[r]!;
      });
      room.on(L.RoomEvent.DataReceived, () => void window.data++);
      return room.connect(url!, token!).then(
        () => true,
        () => false,
      );
    },
    [p.url, p.token] as const,
  );
}
/** Tries to speak. "on" = the server took the sound; without the right it does not even answer. */
export async function shout(page: Page): Promise<'on' | 'refused' | 'no answer'> {
  return page.evaluate(() =>
    Promise.race([
      window.room.localParticipant.setMicrophoneEnabled(true).then(
        () => 'on' as const,
        () => 'refused' as const,
      ),
      new Promise<'no answer'>((r) => setTimeout(() => r('no answer'), 4000)),
    ]),
  );
}
/** Sounds the server offers to this connection. */
export const offered = (page: Page) =>
  page.evaluate(() =>
    [...window.room.remoteParticipants.values()].reduce((n, p) => n + p.trackPublications.size, 0),
  );

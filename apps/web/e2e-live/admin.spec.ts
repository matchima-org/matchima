import { expect, test } from '@playwright/test';
import { adminLoginUi, horizontalOverflow, liffLogin } from '../e2e/helpers';
import { adminCall, at, HOST, name, person, ROOM, schedule, TAG, TEAM, team } from './helpers';

const path = (url: string) => new URL(url).pathname;
/** What a date-and-time field takes, so many hours from now in Bangkok. */
const field = (hours: number) =>
  new Date(Date.now() + (hours + 7) * 3600_000).toISOString().slice(0, 16);

test('4 · /admin/live is for the team of ลานสนทนา, not for every Verifier (owner decision 1)', async ({
  page,
  browser,
}) => {
  await adminLoginUi(page, 'verifier-a@example.test');
  await page.goto('/admin/giving');
  await expect(page.getByTestId('admin-nav').getByRole('link', { name: 'ห้องสนทนาสด' })).toHaveCount(
    0,
  );
  await page.goto('/admin/live');
  expect(path(page.url())).toBe('/admin/giving');
  for (const [method, to] of [
    ['GET', '/admin/live/rooms'],
    ['POST', '/admin/live/rooms'],
    ['GET', '/admin/live/reports'],
  ] as const)
    expect((await adminCall(page, method, to, method === 'POST' ? {} : undefined)).status()).toBe(
      403,
    );

  const mod = await team(browser);
  await mod.goto('/admin/live');
  await expect(mod.getByTestId('admin-nav').getByRole('link')).toHaveText([
    'ลานสนทนา',
    'ห้องสนทนาสด',
  ]);
  await expect(
    mod.getByTestId('admin-nav').getByRole('link', { name: 'ห้องสนทนาสด' }),
  ).toHaveAttribute('aria-current', 'page');
});

test('a room is made with the form, found in the table, and changed with the same form', async ({
  page,
}) => {
  await adminLoginUi(page, TEAM);
  await page.goto('/admin/live');
  const side = page.getByTestId('live-side');
  await side.getByRole('button', { name: 'บันทึกตาราง' }).click();
  await expect(side.getByRole('alert')).toHaveText('ใส่หัวข้อห้อง');
  await expect(side.getByLabel('หัวข้อห้อง')).toBeFocused();

  const title = `${ROOM} ${Date.now()}`;
  await side.getByLabel('หัวข้อห้อง').fill(title);
  await side.getByLabel('หมวด').selectOption('PRACTICE');
  await side.getByLabel('วันและเวลา').fill(field(30));
  await side.getByRole('button', { name: 'บันทึกตาราง' }).click();
  await expect(side.getByRole('alert')).toHaveText('เลือกผู้ดูแลห้องอย่างน้อย 1 คน');
  await side.getByLabel('ผู้ดูแลห้อง').selectOption('seed-live-host-1');

  // the invited speaker is found by name, the text by its name in the corpus
  const speaker = side.getByLabel('ผู้พูดที่เชิญ');
  await speaker.pressSequentially('[ชื่อที่แสดง]');
  await expect(page.getByTestId('member-popup').getByRole('option').first()).toBeVisible();
  await speaker.press('Enter');
  await expect(side.getByRole('button', { name: 'นำ [ชื่อที่แสดง] ออก' })).toBeVisible();
  const tag = side.getByLabel('พระสูตรที่แท็ก');
  await tag.pressSequentially('@เรื่องตัวอย่าง ๑.๒');
  await expect(page.getByTestId('sutta-popup').getByRole('option').first()).toBeVisible();
  await tag.press('Enter');
  await expect(side.getByText(`@${TAG.title}`)).toBeVisible();
  // จำนวนผู้เข้าห้องสูงสุด (PO 2026-12-25): starts with the number of the environment, which is also the most
  const most = side.getByLabel('จำนวนผู้เข้าห้องสูงสุด');
  const limit = Number(await most.inputValue());
  expect(limit).toBeGreaterThan(0);
  await most.fill(String(limit + 1));
  await side.getByRole('button', { name: 'บันทึกตาราง' }).click();
  await expect(side.getByRole('alert')).toHaveText(`จำนวนผู้เข้าห้องสูงสุดต้องไม่เกิน ${limit} คน`);
  await most.fill('7');
  await side.getByRole('button', { name: 'บันทึกตาราง' }).click();
  await expect(side.getByRole('status')).toHaveText('บันทึกตารางแล้ว');

  const row = page.getByRole('row').filter({ hasText: title });
  await expect(row).toContainText('กำหนดไว้');
  await expect(row).toContainText(HOST);
  await row.getByRole('link', { name: `เปิดดู ${title}` }).click();
  await expect(side.getByLabel('หัวข้อห้อง')).toHaveValue(title);
  await expect(side.getByText(`@${TAG.title}`)).toBeVisible();
  await expect(most).toHaveValue('7');
  // another host, another title
  await side.getByRole('button', { name: `นำ ${HOST} ออก` }).click();
  await side.getByLabel('ผู้ดูแลห้อง').selectOption('seed-live-host-2');
  await side.getByLabel('หัวข้อห้อง').fill(`${title} ก`);
  await side.getByRole('button', { name: 'บันทึกตาราง' }).click();
  await expect(side.getByRole('status')).toHaveText('บันทึกตารางแล้ว');
  await expect(page.getByRole('row').filter({ hasText: `${title} ก` })).toBeVisible();
});

test('a room whose host lost the role cannot open; a new host makes it open again', async ({
  page,
  browser,
}) => {
  await adminLoginUi(page, TEAM);
  await page.goto('/admin/live?id=seed-live-blocked');
  const row = page.getByRole('row').filter({ has: page.locator('[aria-current="true"]') });
  await expect(row).toContainText('เปิดไม่ได้');
  await expect(row).toContainText('ยังไม่มีผู้ดูแล');
  await expect(page.getByTestId('live-side')).toContainText('ถูกถอนแล้ว');

  // appoint somebody by name, give them a room, take the role back
  const who = await person(browser);
  const letter = String(Date.now());
  await liffLogin(who, name(letter));
  await page.goto('/admin/live?tab=hosts');
  const side = page.getByTestId('live-side');
  // exact: the list that opens under the field is named after members too
  const member = side.getByLabel('สมาชิก', { exact: true });
  await member.pressSequentially(letter);
  await expect(page.getByTestId('member-popup').getByRole('option')).toContainText(name(letter));
  await member.press('Enter');
  await side.getByRole('button', { name: 'แต่งตั้ง', exact: true }).click();
  await expect(side.getByRole('status')).toHaveText(`แต่งตั้ง ${name(letter)} แล้ว`);
  const host = page.getByRole('row').filter({ hasText: name(letter) });
  await expect(host).toBeVisible();

  const hosts = (await (await adminCall(page, 'GET', '/admin/live/hosts')).json()) as {
    id: string;
    name: string;
  }[];
  const id = await schedule(page, { hostIds: [hosts.find((h) => h.name === name(letter))!.id] });
  await who.goto(`/pativedha/live/${id}`);
  await expect(who.getByRole('button', { name: 'เปิดห้อง', exact: true })).toBeVisible();

  await host.getByRole('button', { name: `ถอน ${name(letter)}` }).click();
  await host.getByRole('button', { name: 'ถอน', exact: true }).click();
  await expect(host).toHaveCount(0);
  await who.reload();
  await expect(who.getByRole('button', { name: 'เปิดห้อง', exact: true })).toHaveCount(0);
  expect((await who.request.get('/pativedha/live')).ok()).toBe(true);
  expect(await (await who.request.get('/pativedha/live')).text()).not.toContain(
    `/pativedha/live/${id}`,
  );
});

// PO 2026-12-25 (DECISIONS MO-13-7), board MC-Admin-Live
test('ยกเลิกห้อง: asked first, off the web at once, and those who asked are told until its time', async ({
  page,
  browser,
}) => {
  await adminLoginUi(page, TEAM);
  const title = `${ROOM} ${Date.now()}`;
  // soon, so that it stands at the top of the table; far enough for the notice to be read
  const id = await schedule(page, {
    title,
    startsAt: new Date(Date.now() + 20 * 60_000).toISOString(),
  });
  const asked = await person(browser, { name: name('ก') });
  const other = await person(browser, { name: name('ข') });
  await asked.goto('/pativedha/live');
  const card = asked.getByTestId('room-card').filter({ has: asked.locator(`a[href="${at(id)}"]`) });
  await card.getByRole('button', { name: 'เตือนฉันเมื่อเปิดห้อง' }).click();
  await expect(card.getByRole('status')).toHaveText('จะแจ้งในเว็บเมื่อเปิดห้อง');

  await page.goto('/admin/live');
  await expect(page.getByText('ยกเลิกห้องได้จนกว่าห้องจะเปิด และต้องยืนยันก่อนยกเลิก')).toBeVisible();
  // only a room that has not opened can be cancelled: the two kinds the board draws the button for
  const rows = page.getByRole('row');
  const buttons = (status: string) =>
    rows
      .filter({ hasText: status })
      .first()
      .getByRole('button', { name: /^ยกเลิกห้อง/ });
  for (const status of ['จบแล้ว', 'ยกเลิกแล้ว']) await expect(buttons(status)).toHaveCount(0);
  // on whichever page of the table it stands
  await page.goto('/admin/live?id=seed-live-blocked');
  await expect(buttons('เปิดไม่ได้')).toHaveCount(1);
  await page.goto('/admin/live');

  const row = rows.filter({ hasText: title });
  await expect(row).toContainText('กำหนดไว้');
  await row.getByRole('button', { name: `ยกเลิกห้อง ${title}` }).click();
  const question = row.getByRole('group', { name: `ยกเลิกห้อง ${title}? ยกเลิกแล้วเปิดใหม่ไม่ได้` });
  await expect(question.getByRole('button', { name: 'ยกเลิกห้อง', exact: true })).toBeFocused();
  await question.getByRole('button', { name: 'ไม่ยกเลิก' }).click();
  await expect(row.getByRole('button', { name: `ยกเลิกห้อง ${title}` })).toBeFocused();
  await expect(row).toContainText('กำหนดไว้');
  expect((await asked.request.get('/pativedha/live')).ok()).toBe(true);
  expect(await (await asked.request.get('/pativedha/live')).text()).toContain(at(id));

  await row.getByRole('button', { name: `ยกเลิกห้อง ${title}` }).click();
  await question.getByRole('button', { name: 'ยกเลิกห้อง', exact: true }).click();
  await expect(row).toContainText('ยกเลิกแล้ว');
  await expect(row.getByRole('button')).toHaveCount(0);
  // what is kept of it is read only: when it was cancelled, and no form to change it
  await row.getByRole('link', { name: `เปิดดู ${title}` }).click();
  const side = page.getByTestId('live-side');
  await expect(side).toContainText('ยกเลิกเมื่อ');
  await expect(side.getByRole('button', { name: 'บันทึกตาราง' })).toHaveCount(0);
  // the api is the one that refuses a second time, whatever a page still shows
  const again = await adminCall(page, 'POST', `/admin/live/rooms/${id}/cancel`);
  expect([again.status(), ((await again.json()) as { message: string }).message]).toEqual([
    409,
    'ห้องนี้ถูกยกเลิกแล้ว',
  ]);

  // off the web at once: the schedule, the page of ปฏิเวธ and its own address
  const visitor = await person(browser);
  for (const p of ['/pativedha/live', '/pativedha']) {
    await visitor.goto(p);
    await expect(visitor.locator(`a[href="${at(id)}"]`)).toHaveCount(0);
    await expect(visitor.getByTestId('cancelled')).toHaveCount(0);
    await expect(visitor.locator('body')).not.toContainText(title);
  }
  expect((await visitor.request.get(at(id))).status()).toBe(404);

  // the member who asked reads the one sentence on both pages; nobody else does
  for (const p of ['/pativedha/live', '/pativedha']) {
    await asked.goto(p);
    await expect(asked.getByTestId('cancelled').getByRole('listitem')).toHaveText(
      new RegExp(`^ห้อง ${title.replace(/[[\]]/g, '\\$&')} ที่กำหนดไว้ .+ น\\. ถูกยกเลิก$`),
    );
    await expect(asked.locator(`a[href="${at(id)}"]`)).toHaveCount(0);
    expect(await horizontalOverflow(asked)).toBeLessThanOrEqual(0);
    await other.goto(p);
    await expect(other.getByTestId('cancelled')).toHaveCount(0);
  }
  for (const p of [asked, other, visitor]) await p.context().close();
});

test('reports and the record of what hosts did: reasons and names, never who reported', async ({
  page,
}) => {
  await adminLoginUi(page, TEAM);
  await page.goto('/admin/live?tab=reports');
  await expect(page.getByRole('columnheader')).toHaveText(['เหตุผลที่แจ้ง', 'ถึง', 'ห้อง', 'เวลา', '']);
  await expect(page.getByText('ระบบไม่แสดงว่าใครเป็นผู้แจ้ง')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'รับทราบแล้ว' }).first()).toBeVisible();
  await page.goto('/admin/live?tab=log');
  await expect(page.getByRole('row').filter({ hasText: 'เชิญออกจากห้อง' }).last()).toContainText(
    HOST,
  );
  await expect(page.getByText('ไม่มีเสียงหรือเนื้อหาที่พูด')).toBeVisible();
});

test('the schedule on a phone: the room that was pressed comes first', async ({ page }) => {
  await adminLoginUi(page, TEAM);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/live');
  await page
    .getByRole('link', { name: `เปิดดู ${ROOM}` })
    .first()
    .click();
  await page.waitForURL(/id=/);
  await expect(page.getByTestId('live-side')).toBeInViewport();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

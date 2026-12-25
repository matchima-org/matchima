import { expect, test } from '@playwright/test';
import { bffCall } from '../e2e/helpers';
import {
  adminCall,
  at,
  confirmAndSend,
  connect,
  enter,
  heard,
  hears,
  hearsNothing,
  HOST,
  HOST_1,
  HOST_2,
  intruder,
  mic,
  name,
  offered,
  openRoom,
  pass,
  person,
  ROOM,
  schedule,
  shout,
  state,
  TAG,
  team,
} from './helpers';

/** The numbers are the pass criteria of the work order (docs/PRD.md §16). Every sound here goes through LiveKit. */
const CONFIRM = {
  noClaims: true,
  noHealthAdvice: true,
  othersMayRecord: true,
  version: 'v0-draft-2026-12',
};

test('2 · a room from opening to closing: listen, raise a hand, speak, be muted, be sent out', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const mod = await team(browser);
  const id = await schedule(mod, { tags: [TAG] });
  const host = await person(browser, { member: HOST_1 });
  const a = await person(browser, { name: name('ก') });
  const b = await person(browser, { name: name('ข') });

  // before a host is there nobody comes in, whatever the clock says
  await a.goto(at(id));
  await expect(a.getByText('ห้องเปิดได้เมื่อผู้ดูแลห้องเข้าห้องแล้วเท่านั้น')).toBeVisible();
  await expect(a.getByRole('button', { name: 'เข้าฟัง' })).toHaveCount(0);

  await openRoom(host, id);
  await expect(host.getByRole('heading', { level: 1 })).toHaveText(ROOM);
  await expect(mic(host)).toHaveText('ไมค์ของฉัน ปิดอยู่');

  // two listeners: one from the list, one by the address
  await a.goto('/pativedha/live');
  await a
    .locator(`a[href="${at(id)}"]`)
    .first()
    .click();
  await expect(a.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await enter(b, id);
  await expect(host.getByRole('heading', { name: 'ผู้ฟัง ๒' })).toBeVisible();
  await expect(host.getByTestId('listener')).toHaveCount(2);
  for (const p of [a, b]) await expect(mic(p)).toBeDisabled();

  // the host confirms the three lines, then speaks; both hear it
  await mic(host).click();
  await confirmAndSend(host, 'เปิดไมค์');
  await expect(mic(host)).toHaveText('ไมค์ของฉัน เปิดอยู่');
  await hears(a);
  // whoever came by the address has pressed nothing yet, so the browser waits for it and the page says so
  await b.getByRole('button', { name: 'เปิดเสียงห้องนี้' }).click();
  await expect(b.getByRole('button', { name: 'เปิดเสียงห้องนี้' })).toHaveCount(0);
  await hears(b);
  const stage = b.getByTestId('on-stage');
  await expect(stage).toHaveCount(1);
  await expect(stage).toContainText(HOST);
  await expect(stage).toContainText('ไมค์เปิด');
  await mic(host).click();
  await expect(mic(host)).toHaveText('ไมค์ของฉัน ปิดอยู่');
  await hearsNothing(a);
  await hearsNothing(b);

  // a hand, an answer, a voice
  await a.getByRole('button', { name: 'ยกมือขอพูด' }).click();
  await confirmAndSend(a, 'ยกมือขอพูด');
  await expect(a.getByText('ยกมือแล้ว รอผู้ดูแลห้อง')).toBeVisible();
  await expect(host.getByTestId('hands')).toContainText('ยกมือขอพูด ๑');
  await host.getByRole('button', { name: `ให้ขึ้นพูด: ${name('ก')}` }).click();
  await expect(a.getByText('ผู้ดูแลห้องให้คุณขึ้นพูดแล้ว')).toBeVisible();
  await expect(mic(a)).toHaveText('ไมค์ของฉัน ปิดอยู่');
  await mic(a).click();
  await expect(mic(a)).toHaveText('ไมค์ของฉัน เปิดอยู่');
  await hears(b);
  await hears(host);

  // muted by the host: silence for everyone, and the speaker is told; they may turn it on again themselves
  await host.getByRole('button', { name: `ปิดไมค์: ${name('ก')}` }).click();
  await expect(a.getByText('ไมค์ของคุณถูกปิดแล้ว')).toBeVisible();
  await expect(mic(a)).toHaveText('ไมค์ของฉัน ปิดอยู่');
  await hearsNothing(b);
  await mic(a).click();
  await hears(b);

  // sent out: silence, a reason, and no way back in
  await host.getByRole('button', { name: `เชิญออกจากห้อง: ${name('ก')}` }).click();
  await host.getByRole('button', { name: 'เชิญออก', exact: true }).click();
  await expect(a.getByTestId('out')).toContainText('ผู้ดูแลห้องเชิญคุณออกจากห้องนี้แล้ว');
  await hearsNothing(b);
  await a.reload();
  await expect(a.getByTestId('out')).toContainText('ผู้ดูแลห้องเชิญคุณออกจากห้องนี้แล้ว');
  await expect(host.getByRole('heading', { name: 'ผู้ฟัง ๑' })).toBeVisible();

  // closed for everyone; nothing to play afterwards
  await host.getByRole('button', { name: 'ปิดห้อง', exact: true }).click();
  await host
    .getByRole('group', { name: 'ปิดห้องนี้สำหรับทุกคน?' })
    .getByRole('button', { name: 'ปิดห้อง', exact: true })
    .click();
  for (const p of [host, b]) {
    await expect(p.getByTestId('ended')).toContainText('ห้องนี้ปิดแล้ว ไม่มีเสียงย้อนหลัง');
    await expect(p.locator('audio, video')).toHaveCount(0);
  }
  await expect(b.getByRole('link', { name: 'สนทนาต่อเป็นกระทู้' })).toHaveAttribute(
    'href',
    /\/pativedha\/board\/new\?.*s1-2/,
  );
  await expect(b.getByTestId('tag-row').getByRole('link')).toHaveAttribute(
    'href',
    `/knowledge/tipitaka/${TAG.path}?ed=main#p๒`,
  );

  // 6 · what the host did is on record, with who and to whom, and nothing of what was said
  await mod.goto('/admin/live?tab=log');
  const log = mod.getByRole('row');
  for (const what of ['ปิดไมค์', 'เชิญออกจากห้อง'])
    await expect(
      log
        .filter({ hasText: what })
        .filter({ hasText: HOST })
        .filter({ hasText: name('ก') })
        .first(),
    ).toBeVisible();
});

test('3 · a pass that was given for listening lets nobody speak, not even past our pages', async ({
  browser,
}) => {
  const id = await schedule(await team(browser));
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const [c, d] = [
    await person(browser, { name: name('ค') }),
    await person(browser, { name: name('ง') }),
  ];

  // two programs of their own, each with the pass the api gave its member
  const [loud, ear] = [await intruder(browser), await intruder(browser)];
  expect(await connect(loud, await pass(c, id))).toBe(true);
  expect(await connect(ear, await pass(d, id))).toBe(true);
  await expect(host.getByRole('heading', { name: 'ผู้ฟัง ๒' })).toBeVisible();

  expect(await shout(loud)).not.toBe('on');
  // no written message either: there is no chat in a room (owner decision 11)
  await loud.evaluate(() =>
    Promise.race([
      window.room.localParticipant
        .publishData(new TextEncoder().encode('x'), { reliable: true })
        .catch(() => undefined),
      new Promise((r) => setTimeout(r, 2000)),
    ]),
  );
  expect(await offered(ear)).toBe(0);
  expect(await ear.evaluate(() => window.data)).toBe(0);
  await hearsNothing(host);

  // and the api gives a listener nothing of a host's
  const me = (await state(c, id)).me!;
  expect(me.seat).toBe('LISTENER');
  for (const [path, data] of [
    [`/live/rooms/${id}/host`, { action: 'ALLOW', person: me.id }],
    [`/live/rooms/${id}/host`, { action: 'MUTE_ALL' }],
    [`/live/rooms/${id}/host`, { action: 'CLOSE' }],
    [`/live/rooms/${id}/open`, undefined],
  ] as const)
    await expect(bffCall(c, 'POST', path, data)).rejects.toThrow(/: (403|409) /);
  // a hand without the three lines is no hand
  await expect(bffCall(c, 'POST', `/live/rooms/${id}/hand`, { up: true })).rejects.toThrow(
    /: 400 /,
  );
  expect((await state(c, id)).status).toBe('LIVE');
});

test('3 · a pass kept from the stage is worth nothing after being sent out', async ({
  browser,
}) => {
  const id = await schedule(await team(browser));
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const listener = await person(browser, { name: name('ข') });
  await listener.goto('/pativedha/live');
  await listener
    .locator(`a[href="${at(id)}"]`)
    .first()
    .click();
  await expect(listener.getByTestId('room-bar')).toBeVisible();

  const c = await person(browser, { name: name('ค') });
  const own = await intruder(browser);
  const first = await pass(c, id);
  expect(await connect(own, first)).toBe(true);
  await expect.poll(async () => (await state(c, id)).me?.seat).toBe('LISTENER');
  await bffCall(c, 'POST', `/live/rooms/${id}/hand`, { up: true, confirm: CONFIRM });
  await host.getByRole('button', { name: `ให้ขึ้นพูด: ${name('ค')}` }).click();
  await expect
    .poll(() => own.evaluate(() => window.room.localParticipant.permissions?.canPublish))
    .toBe(true);
  expect(await shout(own)).toBe('on');
  await hears(listener);

  // the server of the sound renews a pass by itself while someone is there; this is the best one they can keep
  const kept = await own.evaluate(
    () => (window.room as unknown as { engine: { token: string } }).engine.token,
  );
  await host.getByRole('button', { name: `เชิญออกจากห้อง: ${name('ค')}` }).click();
  await host.getByRole('button', { name: 'เชิญออก', exact: true }).click();
  await expect.poll(() => own.evaluate(() => window.gone)).toBe('PARTICIPANT_REMOVED');
  await expect(bffCall(c, 'POST', `/live/rooms/${id}/join`)).rejects.toThrow(/: 403 /);

  for (const token of [kept, first.token]) {
    if (!(await connect(own, { url: first.url, token }))) continue;
    // back in with an old pass: nobody plays them, and the api's next look sends them out again
    const trying = shout(own).catch(() => undefined);
    expect(await heard(listener)).toBeLessThan(1e-6);
    await expect
      .poll(() => own.evaluate(() => window.gone), { timeout: 15_000 })
      .toBe('PARTICIPANT_REMOVED');
    await trying;
  }
  await hearsNothing(listener);
});

test('4 · a visitor cannot come in, a member without the role cannot make or open a room', async ({
  browser,
}) => {
  const mod = await team(browser);
  const id = await schedule(mod);
  const member = await person(browser, { name: name('ก') });
  await member.goto(at(id));
  await expect(member.getByRole('button', { name: 'เปิดห้อง', exact: true })).toHaveCount(0);
  await expect(bffCall(member, 'POST', `/live/rooms/${id}/join`)).rejects.toThrow(/: 403 /);
  await expect(bffCall(member, 'POST', `/live/rooms/${id}/open`)).rejects.toThrow(/: 403 /);
  expect((await adminCall(member, 'POST', '/admin/live/rooms', {})).status()).toBe(401);

  // a host of other rooms is a member like any other in this one
  const other = await person(browser, { member: HOST_2 });
  await other.goto(at(id));
  await expect(other.getByRole('button', { name: 'เปิดห้อง', exact: true })).toHaveCount(0);
  await expect(bffCall(other, 'POST', `/live/rooms/${id}/open`)).rejects.toThrow(/: 403 /);

  // not even its own host can open it without being in it
  const host = await person(browser, { member: HOST_1 });
  await expect(bffCall(host, 'POST', `/live/rooms/${id}/open`)).rejects.toThrow(/: 4\d\d /);
  await openRoom(host, id);

  const visitor = await person(browser);
  await visitor.goto('/pativedha/live');
  await visitor
    .locator(`a[href="${at(id)}"]`)
    .first()
    .click();
  await expect(visitor.getByRole('link', { name: 'เข้าสู่ระบบเพื่อเข้าฟัง' })).toHaveAttribute(
    'href',
    `/login?next=${encodeURIComponent(at(id))}`,
  );
  await expect(visitor.getByTestId('on-stage')).toHaveCount(0);
  await expect(visitor.getByTestId('listener')).toHaveCount(0);
  expect((await visitor.request.get(`/bff/live/rooms/${id}/state`)).status()).toBe(401);
  expect((await visitor.request.post(`/bff/live/rooms/${id}/join`)).ok()).toBe(false);
  await host.context().close();
});

test('5 · a room closes by itself when its host is gone too long, not when they come back', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const id = await schedule(await team(browser));
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const a = await person(browser, { name: name('ก') });
  await enter(a, id);

  await host.reload();
  await expect(host.getByTestId('hands')).toBeVisible();
  await expect(host.getByRole('heading', { name: 'ผู้ฟัง ๑' })).toBeVisible();
  expect((await state(a, id)).status).toBe('LIVE');

  // a browser that is closed says no goodbye
  await host.context().close();
  await expect(a.getByTestId('ended')).toBeVisible({ timeout: 90_000 });
  const mod = await team(browser);
  await mod.goto(`/admin/live?id=${id}`);
  await expect(mod.getByTestId('live-side')).toContainText('ห้องปิดเองเพราะไม่มีผู้ดูแลห้องอยู่');
});

test('two hosts: hand the room over, mute everyone, bring a speaker down, refuse a hand', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const id = await schedule(await team(browser), { hostIds: [HOST_1, HOST_2] });
  const [one, two] = [
    await person(browser, { member: HOST_1 }),
    await person(browser, { member: HOST_2 }),
  ];
  await openRoom(one, id);
  // the second host comes into a room that is open already
  await two.goto(at(id));
  await expect(two.getByTestId('hands')).toBeVisible();
  const a = await person(browser, { name: name('ก') });
  await enter(a, id);

  await a.getByRole('button', { name: 'ยกมือขอพูด' }).click();
  await confirmAndSend(a, 'ยกมือขอพูด');
  await two.getByRole('button', { name: `ยังไม่ให้: ${name('ก')}` }).click();
  await expect(a.getByText('ผู้ดูแลห้องยังไม่ให้ขึ้นพูดตอนนี้')).toBeVisible();
  // the three lines are asked once in a room
  await a.getByRole('button', { name: 'ยกมือขอพูด' }).click();
  await expect(a.getByRole('dialog')).toHaveCount(0);
  await one.getByRole('button', { name: `ให้ขึ้นพูด: ${name('ก')}` }).click();
  await mic(a).click();
  await expect(mic(a)).toHaveText('ไมค์ของฉัน เปิดอยู่');
  await hears(one);
  await one.getByRole('button', { name: 'ปิดไมค์ทุกคน' }).click();
  await expect(a.getByText('ไมค์ของคุณถูกปิดแล้ว')).toBeVisible();
  await hearsNothing(one);
  await one.getByRole('button', { name: `เชิญลงจากเวที: ${name('ก')}` }).click();
  await expect(a.getByText('ผู้ดูแลห้องเชิญคุณลงจากเวทีแล้ว')).toBeVisible();
  await expect(a.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await expect(mic(a)).toBeDisabled();

  // handing over: the giver listens, the other goes on
  await one.getByRole('button', { name: 'ส่งต่อให้ผู้ดูแลอีกคน' }).click();
  const d = one.getByRole('dialog', { name: 'ส่งต่อให้ผู้ดูแลอีกคน' });
  await d.getByRole('radio', { name: HOST }).check();
  await d.getByRole('button', { name: 'ส่งต่อ', exact: true }).click();
  await expect(one.getByText('คุณเป็นผู้ฟังในห้องนี้แล้ว')).toBeVisible();
  await expect(one.getByTestId('hands')).toHaveCount(0);
  await expect(one.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await expect(two.getByTestId('hands')).toBeVisible();
  await expect(bffCall(one, 'POST', `/live/rooms/${id}/host`, { action: 'CLOSE' })).rejects.toThrow(
    /: 403 /,
  );
  await bffCall(two, 'POST', `/live/rooms/${id}/host`, { action: 'CLOSE' });
  await expect(a.getByTestId('ended')).toBeVisible();
});

test('a listener reports someone: the host and the team see it, nobody sees who reported', async ({
  browser,
}) => {
  const mod = await team(browser);
  const id = await schedule(mod);
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const [a, b] = [
    await person(browser, { name: name('ก') }),
    await person(browser, { name: name('ข') }),
  ];
  await enter(a, id);
  await enter(b, id);
  await expect(b.getByRole('heading', { name: 'ผู้ฟัง ๒' })).toBeVisible();

  await b.getByRole('button', { name: 'แจ้งผู้ดูแลห้อง' }).click();
  const d = b.getByRole('dialog', { name: 'แจ้งผู้ดูแลห้อง' });
  await expect(d.getByRole('radio')).toHaveCount(5);
  await d.getByRole('button', { name: 'ส่งให้ผู้ดูแลห้อง' }).click();
  await expect(d.getByRole('alert')).toHaveText('เลือกผู้ที่ต้องการแจ้ง');
  await d.getByLabel('ผู้ที่ต้องการแจ้ง').selectOption({ label: `${name('ก')} · ผู้ฟัง` });
  await d.getByRole('radio', { name: 'ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ' }).check();
  await d.getByRole('button', { name: 'ส่งให้ผู้ดูแลห้อง' }).click();
  await expect(b.getByText('แจ้งผู้ดูแลห้องแล้ว')).toBeVisible();

  const box = host.getByTestId('reports');
  const about = `ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ · ถึง ${name('ก')}`;
  await expect(box).toContainText(about);
  await expect(box).not.toContainText(name('ข'));
  // the one who was reported is told nothing
  expect(JSON.stringify(await state(a, id))).not.toContain('HEALTH_ADVICE');

  await mod.goto('/admin/live?tab=reports');
  const row = mod
    .getByRole('row')
    .filter({ hasText: name('ก') })
    .first();
  await expect(row).toContainText('ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ');
  await expect(mod.getByRole('table')).not.toContainText(name('ข'));
  await box.getByRole('button', { name: `รับทราบ: ${about}` }).click();
  await expect(box).toContainText('รายการที่ผู้ฟังแจ้ง ๐');
  await mod.reload();
  await expect(
    mod
      .getByRole('row')
      .filter({ hasText: name('ก') })
      .first(),
  ).toContainText(`รับทราบแล้ว · ${HOST}`);
  await host.context().close();
});

test('coming in from a second window ends the first one, with a way back', async ({ browser }) => {
  const id = await schedule(await team(browser));
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const a = await person(browser, { name: name('ก') });
  await enter(a, id);
  const second = await a.context().newPage();
  await enter(second, id);
  await expect(a.getByTestId('out')).toContainText('คุณเข้าห้องนี้จากหน้าต่างหรือเครื่องอื่นแล้ว');
  await a.getByRole('button', { name: 'เข้าห้องอีกครั้ง' }).click();
  await expect(a.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await expect(second.getByTestId('out')).toBeVisible();
  await host.context().close();
});

/** PO 2026-12-25, MO-13-19. */
test('a full room: the card and the page say so, the api and the sound server let nobody more in', async ({
  browser,
}) => {
  const id = await schedule(await team(browser), {
    title: `${ROOM} ${Date.now()}`,
    maxListeners: 1,
  });
  const host = await person(browser, { member: HOST_1 });
  await openRoom(host, id);
  const a = await person(browser, { name: name('ก') });
  await enter(a, id);

  const b = await person(browser, { name: name('ข') });
  const card = b.getByTestId('room-card').filter({ has: b.locator(`a[href="${at(id)}"]`) });
  await b.goto('/pativedha/live');
  await expect(card).toContainText('ห้องเต็ม');
  await expect(card).toContainText('กำลังฟัง ๑ จาก ๑');
  await expect(card.getByRole('button', { name: 'ห้องเต็ม · ลองใหม่ภายหลัง' })).toBeDisabled();
  await b.goto(at(id));
  await expect(b.getByRole('button', { name: 'ห้องเต็ม · ลองใหม่ภายหลัง' })).toBeDisabled();
  await expect(b.getByTestId('room-bar')).toHaveCount(0);
  // not just a button: the api refuses, whatever page asks
  await expect(bffCall(b, 'POST', `/live/rooms/${id}/join`)).rejects.toThrow(/409 .*ROOM_FULL/s);

  // Whoever is inside comes in again from another window, and nobody is sent out for it.
  const again = await a.context().newPage();
  await enter(again, id);
  await expect(a.getByTestId('out')).toBeVisible();

  // The sound server holds the same number: one listener and the host of the room. A pass from before is no way round.
  const kept = await pass(again, id);
  // Two rounds of the api's own look at the room: it has seen them inside, so their place is free when they leave.
  await again.waitForTimeout(4_000);
  await again.close();
  await a.close();
  await expect(async () => {
    await b.goto('/pativedha/live');
    await expect(card).not.toContainText('ห้องเต็ม', { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await enter(b, id);
  const stranger = await intruder(browser);
  const { exp } = JSON.parse(Buffer.from(kept.token.split('.')[1]!, 'base64url').toString());
  expect(exp * 1000).toBeGreaterThan(Date.now()); // it is the number that keeps them out, not the clock
  expect(await connect(stranger, kept)).toBe(false);
  await expect(b.getByRole('button', { name: 'ยกมือขอพูด' })).toBeVisible();
  await host.context().close();
});

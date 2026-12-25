import { LIVE_CONSENT_VERSION, liveCancelledText } from '@matchima/shared';
import { ENV } from '../src/config/config.module';
import type { Env } from '../src/config/env';
import { LIVE, type LiveConfig } from '../src/config/live';
import { FakeClock } from '../src/domain/clock';
import { UNOPENED_HOURS } from '../src/domain/live-state-machine';
import { ActorService } from '../src/modules/auth/actor.service';
import type { FakeAudioProvider } from '../src/modules/live/audio/fake-audio.provider';
import { LIVE_AUDIO, PASS_SECONDS } from '../src/modules/live/audio/live-audio.provider';
import { LiveLifecycleService } from '../src/modules/live/live-lifecycle.service';
import { LiveNoticesService } from '../src/modules/live/live-notices.service';
import { LiveSyncService } from '../src/modules/live/live-sync.service';
import { LiveAdminController, LiveController } from '../src/modules/live/live.controller';
import { type FakeNotifier, NOTIFIER } from '../src/modules/notifications/notifier';
import { OutboxService } from '../src/modules/notifications/outbox.service';
import { DELETE_CONFIRM } from '../src/modules/privacy/privacy.controller';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';
import { bearer, routesOf, withEnv } from './switch';

/**
 * ห้องสนทนาสด (owner 2026-12-24, docs/PRD.md §16) with the stand-in for the sound provider. The same steps against a real
 * LiveKit server, with sound, are in apps/web/e2e-live. Numbers in the titles are the pass criteria of the work order.
 */
const GRACE = 60;
/** LIVE_ROOM_MAX_LISTENERS of these tests: the most a room may be given, and what a room has when it was given none. */
const MOST = 50;
const LIVE_ENV = {
  LIVE_ENABLED: 'true',
  LIVE_AUDIO_PROVIDER: 'fake',
  LIVE_HOST_GRACE_SECONDS: String(GRACE),
  LIVE_ROOM_MAX_LISTENERS: String(MOST),
};
const HOUR = 3600_000;
const ROUTES = routesOf([LiveController, LiveAdminController]);
const CONFIRM = {
  noClaims: true,
  noHealthAdvice: true,
  othersMayRecord: true,
  version: LIVE_CONSENT_VERSION,
};

describe('ห้องสนทนาสด, switch off (criterion 1)', () => {
  let t: TestApp;
  let member: string;
  let verifier: string;
  beforeAll(async () => {
    t = await createTestApp();
    const world = await makeWorld(t.prisma);
    member = await t.login(world.donor);
    verifier = await t.adminLogin(world.verifierA);
  });
  afterAll(() => t.app.close());

  it('knows all live routes', () => {
    expect(ROUTES).toHaveLength(23);
  });
  it.each(ROUTES.map((r) => [r.method, r.url] as const))(
    '%s %s answers 404 to guest, member and team alike',
    async (method, url) => {
      for (const h of [{}, bearer(member), bearer(verifier)]) {
        const r = await t.http()[method](url).set(h);
        expect(r.status).toBe(404);
        expect(r.body.code).toBe('NOT_FOUND');
      }
    },
  );
  it('stays off in preview even when LIVE_ENABLED=true', async () => {
    const p = await withEnv({ ...LIVE_ENV, SITE_MODE: 'preview', AUTH_PROVIDER: 'disabled' }, () =>
      createTestApp(),
    );
    try {
      // Preview refuses every write before it looks at the route, so those never get as far as a 404.
      for (const r of ROUTES)
        expect((await p.http()[r.method](r.url)).status).toBe(r.method === 'get' ? 404 : 403);
    } finally {
      await p.app.close();
    }
  });
});

describe('ห้องสนทนาสด, switch on', () => {
  let t: TestApp;
  let audio: FakeAudioProvider;
  let sync: LiveSyncService;
  const id = {
    mod: uid('mod'),
    host: uid('host'),
    host2: uid('host2'),
    a: uid('listener-a'),
    b: uid('listener-b'),
  };
  const tok = {} as Record<keyof typeof id | 'verifier', string>;
  const clock = new FakeClock(new Date());

  beforeAll(async () => {
    t = await withEnv(LIVE_ENV, () => createTestApp({ clock }));
    audio = t.app.get(LIVE_AUDIO);
    sync = t.app.get(LiveSyncService);
    await t.prisma.user.createMany({
      data: Object.values(id).map((u) => ({ id: u, displayName: `ชื่อ ${u}`, lineUserId: `U${u}` })),
    });
    await t.prisma.roleAssignment.create({ data: { userId: id.mod, role: 'BOARD_MODERATOR' } });
    const world = await makeWorld(t.prisma);
    tok.verifier = await t.adminLogin(world.verifierA);
    tok.mod = await t.adminLogin(id.mod);
    for (const k of ['host', 'host2', 'a', 'b'] as const) tok[k] = await t.login(id[k]);
    for (const h of [id.host, id.host2])
      await t
        .http()
        .post('/v1/admin/live/hosts')
        .set(bearer(tok.mod))
        .send({ userId: h })
        .expect(201);
  });
  afterAll(() => t.app.close());

  // ---- helpers ----------------------------------------------------------------------------------------------------
  type Who = keyof typeof tok;
  const post = (who: Who, path: string, body?: object) =>
    t.http().post(`/v1/${path}`).set(bearer(tok[who])).send(body);
  const get = (who: Who | null, path: string) =>
    t
      .http()
      .get(`/v1/${path}`)
      .set(who ? bearer(tok[who]) : {});
  const later = (ms: number) => clock.set(new Date(clock.now().getTime() + ms));
  const form = (over: object = {}) => ({
    title: '[หัวข้อห้อง]',
    room: 'TEXT',
    startsAt: new Date(clock.now().getTime() + HOUR).toISOString(),
    hostIds: [id.host],
    ...over,
  });
  const schedule = async (over: object = {}) =>
    (await post('mod', 'admin/live/rooms', form(over)).expect(201)).body.id as string;
  /** A room with its host in it, open. */
  const openRoom = async (over: object = {}) => {
    const room = await schedule(over);
    await post('host', `live/rooms/${room}/join`).expect(200);
    await post('host', `live/rooms/${room}/open`).expect(200);
    return room;
  };
  /** Comes in and is seen there. Returns who they are in this room. */
  const enter = async (who: Who, room: string) => {
    const r = await post(who, `live/rooms/${room}/join`).expect(200);
    await sync.room(room);
    return r.body.me as string;
  };
  const state = async (who: Who, room: string) =>
    (await get(who, `live/rooms/${room}/state`).expect(200)).body;
  const act = (who: Who, room: string, action: string, person?: string) =>
    post(who, `live/rooms/${room}/host`, { action, ...(person && { person }) });
  const askToSpeak = (who: Who, room: string) =>
    post(who, `live/rooms/${room}/hand`, { up: true, confirm: CONFIRM });
  const speaker = async (who: Who, room: string) => {
    const me = await enter(who, room);
    await askToSpeak(who, room).expect(200);
    await act('host', room, 'ALLOW', me).expect(200);
    return me;
  };
  const audit = (room: string) =>
    t.prisma.auditLog.findMany({
      where: { entityType: 'LiveRoom', entityId: room },
      orderBy: { createdAt: 'asc' },
    });
  const actions = async (room: string) => (await audit(room)).map((x) => x.action);

  // ---- who may do what (criterion 4) --------------------------------------------------------------------------------

  describe('the team', () => {
    it('only a moderator of the team schedules rooms and appoints hosts', async () => {
      await post('verifier', 'admin/live/rooms', form()).expect(403);
      await post('verifier', 'admin/live/hosts', { userId: id.a }).expect(403);
      await get('verifier', 'admin/live/rooms').expect(403);
      for (const who of ['host', 'a'] as const) {
        await post(who, 'admin/live/rooms', form()).expect(401);
        await post(who, 'admin/live/hosts', { userId: id.a }).expect(401);
      }
      await t.http().post('/v1/admin/live/rooms').send(form()).expect(401);
    });
    it('a moderator gets in while only the live rooms are on, and the board stays shut', async () => {
      const me = await get('mod', 'admin/me').expect(200);
      expect(me.body.roles).toEqual([{ role: 'BOARD_MODERATOR' }]);
      await get('mod', 'admin/board/queue').expect(404);
      await get('mod', 'admin/stats').expect(403);
    });
    it('a room needs an appointed host, a category and a date that makes sense', async () => {
      const bad: [object, RegExp][] = [
        [{ hostIds: [] }, /อย่างน้อย 1 คน/],
        [{ hostIds: [id.a] }, /ได้รับแต่งตั้งก่อน/],
        [{ hostIds: [id.host], speakerIds: [id.host] }, /ผู้ดูแลห้องพูดได้อยู่แล้ว/],
        [{ speakerIds: ['nobody'] }, /ไม่พบบัญชี/],
        [{ room: 'CHAT' }, /เลือกหมวด/],
        [{ title: ' ' }, /ใส่หัวข้อห้อง/],
        [{ startsAt: new Date(clock.now().getTime() - 2 * HOUR).toISOString() }, /ยังไม่ผ่านไป/],
        [{ startsAt: '2569-12-24T12:00:00Z' }, /ภายใน 1 ปี/],
      ];
      for (const [over, message] of bad) {
        const r = await post('mod', 'admin/live/rooms', form(over));
        expect([r.status, r.body.message]).toEqual([400, expect.stringMatching(message)]);
      }
    });
    it('a room whose host lost the role cannot open; the team sees it and gives it another host', async () => {
      const temp = uid('temp');
      await t.prisma.user.create({ data: { id: temp, displayName: temp, lineUserId: `U${temp}` } });
      const tempTok = await t.login(temp);
      await post('mod', 'admin/live/hosts', { userId: temp }).expect(201);
      await post('mod', 'admin/live/hosts', { userId: temp }).expect(409);
      const room = await schedule({ hostIds: [temp] });
      await t.http().delete(`/v1/admin/live/hosts/${temp}`).set(bearer(tok.mod)).expect(200);
      const shown = (await get('mod', `admin/live/rooms/${room}`).expect(200)).body;
      expect(shown).toMatchObject({ status: 'BLOCKED', hosts: [] });
      expect(shown.hostRefs).toMatchObject([{ id: temp, active: false }]);
      // not announced, and its former host cannot get in
      const list = (await get(null, 'live/rooms').expect(200)).body;
      expect(JSON.stringify(list)).not.toContain(room);
      await t.http().post(`/v1/live/rooms/${room}/join`).set(bearer(tempTok)).expect(403);
      await t
        .http()
        .patch(`/v1/admin/live/rooms/${room}`)
        .set(bearer(tok.mod))
        .send(form({ hostIds: [id.host2] }))
        .expect(200);
      expect((await get(null, `live/rooms/${room}`).expect(200)).body.hosts).toEqual([
        `ชื่อ ${id.host2}`,
      ]);
      expect(await actions(room)).toEqual(['live.schedule', 'live.edit']);
      const roleRows = await t.prisma.auditLog.findMany({
        where: { entityType: 'User', entityId: temp, action: { startsWith: 'live.host' } },
        orderBy: { createdAt: 'asc' },
      });
      expect(roleRows.map((x) => [x.action, x.actorId])).toEqual([
        ['live.host.appoint', id.mod],
        ['live.host.revoke', id.mod],
      ]);
    });
    it('finds members by the name they show, never more than that', async () => {
      const r = await get('mod', `admin/live/members?q=${encodeURIComponent(id.a)}`).expect(200);
      expect(r.body).toEqual([{ id: id.a, name: `ชื่อ ${id.a}`, since: expect.any(String) }]);
      await get('mod', 'admin/live/members?q=x').expect(400);
    });
  });

  describe('visitors and members before a room opens', () => {
    it('everyone sees the schedule, with names of hosts and no account ids (criterion 4)', async () => {
      const room = await schedule({ speakerIds: [id.a] });
      for (const who of [null, 'b'] as const) {
        const list = (await get(who, 'live/rooms').expect(200)).body;
        const card = list.scheduled.find((c: { id: string }) => c.id === room);
        expect(card).toMatchObject({
          title: '[หัวข้อห้อง]',
          hosts: [`ชื่อ ${id.host}`],
          invited: 1,
          speakers: 0,
          listeners: 0,
          canOpen: false,
          reminder: null,
        });
        expect(JSON.stringify(card)).not.toContain(id.a);
      }
      expect((await get('host', `live/rooms/${room}`)).body.canOpen).toBe(true);
    });
    it('nobody but its own host gets in or opens it (owner decisions 1, 2, 5)', async () => {
      const room = await schedule();
      await t.http().post(`/v1/live/rooms/${room}/join`).expect(401);
      await t.http().post(`/v1/live/rooms/${room}/open`).expect(401);
      await t.http().get(`/v1/live/rooms/${room}/state`).expect(401);
      for (const who of ['a', 'host2'] as const) {
        await post(who, `live/rooms/${room}/join`).expect(403);
        await post(who, `live/rooms/${room}/open`).expect(403);
      }
      // the host has not come in: the room does not open
      await post('host', `live/rooms/${room}/open`).expect(403);
      const me = (await post('host', `live/rooms/${room}/join`).expect(200)).body.me as string;
      audio.disconnect(room, me);
      const r = await post('host', `live/rooms/${room}/open`).expect(409);
      expect(r.body.message).toMatch(/ต้องเข้าห้องก่อน/);
      expect((await get(null, `live/rooms/${room}`)).body.status).toBe('SCHEDULED');
      await post('host', `live/rooms/${room}/join`).expect(200);
      await post('host', `live/rooms/${room}/open`).expect(200);
      expect((await get(null, `live/rooms/${room}`)).body).toMatchObject({
        status: 'LIVE',
        hosts: [`ชื่อ ${id.host}`],
        canOpen: false,
      });
      const [, open] = await audit(room);
      expect(open).toMatchObject({
        action: 'live.open',
        actorKind: 'USER',
        actorId: id.host,
        actorRole: 'LIVE_HOST',
        before: { status: 'SCHEDULED' },
        after: { status: 'LIVE' },
      });
      await act('host', room, 'CLOSE').expect(200);
    });
    it('tells those who asked, on LINE only those who chose it (owner decision 10)', async () => {
      const room = await schedule();
      await t.http().post(`/v1/live/rooms/${room}/remind`).send({ on: true }).expect(401);
      await post('a', `live/rooms/${room}/remind`, { on: true, line: true }).expect(200);
      // an account that has no LINE is told so, not left waiting for a message that cannot come
      await t.prisma.user.update({ where: { id: id.b }, data: { lineUserId: null } });
      await post('b', `live/rooms/${room}/remind`, { on: true, line: true }).expect(400);
      await t.prisma.user.update({ where: { id: id.b }, data: { lineUserId: `U${id.b}` } });
      await post('b', `live/rooms/${room}/remind`, { on: true }).expect(200);
      expect((await get('a', `live/rooms/${room}`)).body.reminder).toEqual({ line: true });
      expect((await get('b', `live/rooms/${room}`)).body.reminder).toEqual({ line: false });
      await post('host2', `live/rooms/${room}/remind`, { on: true }).expect(200);
      await post('host2', `live/rooms/${room}/remind`, { on: false }).expect(200);
      const queued = () =>
        t.prisma.notificationOutbox.findMany({
          where: { template: 'live.opened', payload: { path: ['roomId'], equals: room } },
        });
      expect(await queued()).toHaveLength(0);
      await post('host', `live/rooms/${room}/join`).expect(200);
      await post('host', `live/rooms/${room}/open`).expect(200);
      expect((await queued()).map((n) => n.userId)).toEqual([id.a]);
      // the notice on the web: the open room, marked as one they asked for
      const list = (await get('b', 'live/rooms').expect(200)).body;
      expect(list.live.find((c: { id: string }) => c.id === room).reminder).toEqual({
        line: false,
      });
      expect(await t.prisma.liveReminder.count({ where: { roomId: room, sentAt: null } })).toBe(0);
      await post('b', `live/rooms/${room}/remind`, { on: true }).expect(409);
      await act('host', room, 'CLOSE').expect(200);
      // the reminders have done their work: who asked is not kept
      expect(await t.prisma.liveReminder.count({ where: { roomId: room } })).toBe(0);
    });

    it('records which consent text a member saw when they turn LINE on or off, and nothing else', async () => {
      const room = await schedule();
      for (const [on, line] of [
        [true, false],
        [true, true],
        [true, true],
        [true, false],
        [true, true],
        [false, true],
        [false, false],
      ])
        await post('a', `live/rooms/${room}/remind`, { on, line }).expect(200);
      expect((await get('a', `live/rooms/${room}`)).body.reminder).toBeNull();
      const rows = await t.prisma.auditLog.findMany({
        where: { action: 'live.line', meta: { path: ['roomId'], equals: room } },
        orderBy: { createdAt: 'asc' },
      });
      expect(rows.map((r) => (r.meta as { on: boolean }).on)).toEqual([true, false, true, false]);
      expect(rows[0]).toMatchObject({
        actorKind: 'USER',
        actorId: id.a,
        entityType: 'User',
        entityId: id.a,
        meta: { on: true, roomId: room, consentVersion: LIVE_CONSENT_VERSION },
      });
    });
  });

  // ---- ยกเลิกห้อง (PO 2026-12-25, MO-13-7) ---------------------------------------------------------------------------

  describe('the team cancels a room that has not opened', () => {
    const cancel = (who: Who, room: string) => post(who, `admin/live/rooms/${room}/cancel`);
    const shown = async (room: string) =>
      (await get('mod', `admin/live/rooms/${room}`).expect(200)).body;
    const listed = async (who: Who | null) => (await get(who, 'live/rooms').expect(200)).body;
    const told = (room: string) =>
      t.prisma.notificationOutbox.findMany({
        where: { template: 'live.cancelled', payload: { path: ['roomId'], equals: room } },
      });
    /** The row of a room in ตารางห้อง, on whichever page it stands. */
    const tableRow = async (room: string) => {
      for (let page = 1; ; page += 1) {
        const { items } = (await get('mod', `admin/live/rooms?page=${page}`).expect(200)).body;
        const row = items.find((r: { id: string }) => r.id === room);
        if (row || !items.length) return row as { status: string; listeners: number } | undefined;
      }
    };

    it('only whoever may schedule a room may cancel one', async () => {
      const room = await schedule();
      await cancel('verifier', room).expect(403);
      for (const who of ['host', 'a'] as const) await cancel(who, room).expect(401);
      await t.http().post(`/v1/admin/live/rooms/${room}/cancel`).expect(401);
      await cancel('mod', 'no-such-room').expect(404);
      expect(await shown(room)).toMatchObject({ status: 'SCHEDULED', endReason: null });
      expect(await actions(room)).toEqual(['live.schedule']);
    });

    it('it leaves the web at once, stays in the table of the team, and is in the Audit Log', async () => {
      const room = await schedule({ speakerIds: [id.a] });
      expect(JSON.stringify(await listed(null))).toContain(room);
      expect((await cancel('mod', room).expect(200)).body).toEqual({ id: room });
      for (const who of [null, 'a', 'host'] as const) {
        expect(JSON.stringify(await listed(who))).not.toContain(room);
        // its own address answers like a room that never was, also for the host it was planned with
        const r = await get(who, `live/rooms/${room}`).expect(404);
        expect(r.body.code).toBe('NOT_FOUND');
      }
      expect(await shown(room)).toMatchObject({
        status: 'CANCELLED',
        endReason: 'CANCELLED',
        openedAt: null,
        endedAt: clock.now().toISOString(),
        // who it was planned with stays on record
        hosts: [`ชื่อ ${id.host}`],
        listeners: 0,
      });
      expect(await tableRow(room)).toMatchObject({ status: 'CANCELLED', listeners: 0 });
      const [, row] = await audit(room);
      expect(row).toMatchObject({
        action: 'live.cancel',
        actorKind: 'MODERATOR',
        actorId: id.mod,
        actorRole: 'BOARD_MODERATOR',
        before: { status: 'SCHEDULED' },
        after: { status: 'ENDED' },
        meta: { reason: 'CANCELLED', title: '[หัวข้อห้อง]' },
      });
    });

    it('a cancelled room never opens again: the team schedules a new one', async () => {
      const room = await schedule();
      // its host is already inside, waiting to open it
      await post('host', `live/rooms/${room}/join`).expect(200);
      expect(await audio.openRooms()).toContain(room);
      await cancel('mod', room).expect(200);
      expect(await audio.openRooms()).not.toContain(room);
      const refused = async (r: Promise<{ status: number; body: { message: string } }>) => {
        const { status, body } = await r;
        expect([status, body.message]).toEqual([409, 'ห้องนี้ถูกยกเลิกแล้ว']);
      };
      await refused(cancel('mod', room));
      await refused(post('host', `live/rooms/${room}/join`));
      await refused(post('a', `live/rooms/${room}/remind`, { on: true }));
      // the seat its host took to open it went with the room
      await post('host', `live/rooms/${room}/open`).expect(403);
      await refused(
        t.http().patch(`/v1/admin/live/rooms/${room}`).set(bearer(tok.mod)).send(form()),
      );
      expect(await shown(room)).toMatchObject({ status: 'CANCELLED', openedAt: null });
      expect(await actions(room)).toEqual(['live.schedule', 'live.cancel']);
      // nothing the jobs do later brings it back or ends it a second time
      await sync.sweep();
      await sync.tidy();
      expect(await actions(room)).toEqual(['live.schedule', 'live.cancel']);
    });

    it('also a room that cannot open for want of a host, and never one that is open or over', async () => {
      const temp = uid('temp');
      await t.prisma.user.create({ data: { id: temp, displayName: temp, lineUserId: `U${temp}` } });
      await post('mod', 'admin/live/hosts', { userId: temp }).expect(201);
      const blocked = await schedule({ hostIds: [temp] });
      await t.http().delete(`/v1/admin/live/hosts/${temp}`).set(bearer(tok.mod)).expect(200);
      expect((await shown(blocked)).status).toBe('BLOCKED');
      await cancel('mod', blocked).expect(200);
      expect((await shown(blocked)).status).toBe('CANCELLED');

      const open = await openRoom();
      const live = await cancel('mod', open).expect(409);
      expect(live.body.message).toBe('ห้องนี้เปิดอยู่แล้ว');
      expect((await shown(open)).status).toBe('LIVE');
      await act('host', open, 'CLOSE').expect(200);
      const over = await cancel('mod', open).expect(409);
      expect(over.body.message).toBe('ห้องนี้จบแล้ว');
      expect(await shown(open)).toMatchObject({ status: 'ENDED', endReason: 'HOST_CLOSED' });
    });

    it('those who asked are told the way they chose, on the web until the planned time', async () => {
      const startsAt = new Date(clock.now().getTime() + 5 * 60_000).toISOString();
      const room = await schedule({ title: '[หัวข้อห้อง] ก', startsAt });
      await post('a', `live/rooms/${room}/remind`, { on: true, line: true }).expect(200);
      await post('b', `live/rooms/${room}/remind`, { on: true }).expect(200);
      expect((await listed('a')).cancelled).toEqual([]);
      await cancel('mod', room).expect(200);

      // LINE: one message, to the one who chose LINE, in the PO's sentence
      const queued = await told(room);
      expect(queued.map((n) => [n.userId, n.idempotencyKey])).toEqual([
        [id.a, `live-cancel:${room}:${id.a}`],
      ]);
      expect(queued[0]!.payload).toEqual({
        template: 'live.cancelled',
        roomId: room,
        title: '[หัวข้อห้อง] ก',
        startsAt,
      });
      expect(
        await t.prisma.notificationOutbox.count({
          where: { template: 'live.opened', payload: { path: ['roomId'], equals: room } },
        }),
      ).toBe(0);
      const line = t.app.get<FakeNotifier>(NOTIFIER);
      await t.app.get(OutboxService).deliver(500);
      expect(line.messagesTo(`U${id.a}`)).toContain(liveCancelledText('[หัวข้อห้อง] ก', startsAt));
      expect(line.messagesTo(`U${id.b}`).join('\n')).not.toMatch(/ถูกยกเลิก/);

      // the web: both of them, and nobody else
      const notice = { id: room, title: '[หัวข้อห้อง] ก', startsAt };
      for (const who of ['a', 'b'] as const)
        expect((await listed(who)).cancelled).toEqual([notice]);
      for (const who of [null, 'host', 'host2'] as const)
        expect(JSON.stringify(await listed(who))).not.toContain(room);
      expect(liveCancelledText(notice.title, notice.startsAt)).toMatch(
        /^ห้อง \[หัวข้อห้อง\] ก ที่กำหนดไว้ .+ น\. ถูกยกเลิก$/,
      );
      // the jobs leave the notice alone while its time has not come
      await sync.tidy();
      expect(await t.prisma.liveReminder.count({ where: { roomId: room } })).toBe(2);

      // from the planned time on there is nothing to show, and who asked is not kept
      later(5 * 60_000);
      for (const who of ['a', 'b'] as const) expect((await listed(who)).cancelled).toEqual([]);
      await sync.tidy();
      expect(await t.prisma.liveReminder.count({ where: { roomId: room } })).toBe(0);
      expect(await told(room)).toHaveLength(1);
    });

    it('cancelled after its time: LINE is still told, the web has nothing left to show', async () => {
      const room = await schedule({
        startsAt: new Date(clock.now().getTime() - 10 * 60_000).toISOString(),
      });
      await post('a', `live/rooms/${room}/remind`, { on: true, line: true }).expect(200);
      await post('b', `live/rooms/${room}/remind`, { on: true }).expect(200);
      await cancel('mod', room).expect(200);
      expect((await told(room)).map((n) => n.userId)).toEqual([id.a]);
      for (const who of ['a', 'b'] as const) expect((await listed(who)).cancelled).toEqual([]);
      expect(await t.prisma.liveReminder.count({ where: { roomId: room } })).toBe(0);
    });

    it('a member who turns the reminder off is told nothing, and may drop the notice', async () => {
      const room = await schedule();
      await post('a', `live/rooms/${room}/remind`, { on: true, line: true }).expect(200);
      await post('a', `live/rooms/${room}/remind`, { on: false }).expect(200);
      await post('b', `live/rooms/${room}/remind`, { on: true }).expect(200);
      await cancel('mod', room).expect(200);
      expect(await told(room)).toHaveLength(0);
      expect((await listed('a')).cancelled).toEqual([]);
      expect((await listed('b')).cancelled).toHaveLength(1);
      await post('b', `live/rooms/${room}/remind`, { on: false }).expect(200);
      expect((await listed('b')).cancelled).toEqual([]);
    });
  });

  // ---- in the room --------------------------------------------------------------------------------------------------

  describe('in a live room', () => {
    let room: string;
    beforeEach(async () => {
      room = await openRoom({ speakerIds: [id.b] });
    });
    afterEach(async () => {
      if ((await get(null, `live/rooms/${room}`)).body.status === 'LIVE')
        await act('host', room, 'CLOSE').expect(200);
    });

    it('a listener is let in to listen, and cannot send sound with their own pass (criterion 3)', async () => {
      const me = await enter('a', room);
      expect(audio.speak(room, me)).toBe(false);
      const s = await state('a', room);
      expect(s).toMatchObject({
        status: 'LIVE',
        listeners: 1,
        host: null,
        me: { id: me, seat: 'LISTENER', hand: false, confirmed: false },
      });
      expect(s.people).toEqual([
        expect.objectContaining({ name: `ชื่อ ${id.host}`, seat: 'HOST' }),
        { id: me, name: `ชื่อ ${id.a}`, seat: 'LISTENER', mic: false, hand: false },
      ]);
      // no account id reaches a browser
      for (const u of Object.values(id))
        expect(JSON.stringify(s)).not.toMatch(new RegExp(`"${u}"`));
      // asking the api directly gives no right either
      for (const action of ['ALLOW', 'MUTE', 'DOWN', 'REMOVE', 'HANDOVER'])
        await act('a', room, action, me).expect(403);
      for (const action of ['MUTE_ALL', 'CLOSE']) await act('a', room, action).expect(403);
      expect(audio.speak(room, me)).toBe(false);
      expect(await actions(room)).toEqual(['live.schedule', 'live.open']);
      // the state is only for people the api let in
      await get('b', `live/rooms/${room}/state`).expect(403);
    });

    it('a hand needs the three lines, a host lets them speak, and every step is in the log (6, 7)', async () => {
      const me = await enter('b', room);
      await post('b', `live/rooms/${room}/hand`, { up: true }).expect(400);
      await post('b', `live/rooms/${room}/hand`, {
        up: true,
        confirm: { ...CONFIRM, noClaims: false },
      }).expect(400);
      await act('host', room, 'ALLOW', me).expect(409);
      await askToSpeak('b', room).expect(200);
      let s = await state('host', room);
      expect(s.host.hands).toEqual([
        { id: me, name: `ชื่อ ${id.b}`, at: expect.any(String), invited: true },
      ]);
      expect(s.host.graceSeconds).toBe(GRACE);
      // not yet
      await act('host', room, 'DECLINE', me).expect(200);
      expect((await state('b', room)).me).toMatchObject({ hand: false, confirmed: true });
      // confirmed once is enough for this room
      await post('b', `live/rooms/${room}/hand`, { up: true }).expect(200);
      await act('host', room, 'ALLOW', me).expect(200);
      expect((await state('b', room)).me.seat).toBe('SPEAKER');
      expect(audio.speak(room, me)).toBe(true);
      await sync.room(room);
      s = await state('host', room);
      expect(s.people.find((p: { id: string }) => p.id === me).mic).toBe(true);

      await act('host', room, 'MUTE', me).expect(200);
      expect((await audio.people(room)).find((p) => p.id === me)!.micOn).toBe(false);
      expect(audio.speak(room, me)).toBe(true); // may turn it on again while on the stage
      await act('host', room, 'MUTE_ALL').expect(200);
      expect((await audio.people(room)).every((p) => !p.micOn)).toBe(true);

      await act('host', room, 'DOWN', me).expect(200);
      expect(audio.speak(room, me)).toBe(false);
      expect((await state('b', room)).me.seat).toBe('LISTENER');
      await act('host', room, 'REMOVE', me).expect(200);
      expect((await audio.people(room)).some((p) => p.id === me)).toBe(false);
      const r = await post('b', `live/rooms/${room}/join`).expect(403);
      expect(r.body.message).toMatch(/เชิญคุณออก/);
      await get('b', `live/rooms/${room}/state`).expect(403);

      const log = (await audit(room)).slice(2);
      expect(log.map((x) => x.action)).toEqual([
        'live.decline',
        'live.allow',
        'live.mute',
        'live.mute_all',
        'live.down',
        'live.remove',
      ]);
      for (const x of log) {
        expect(x).toMatchObject({ actorId: id.host, actorRole: 'LIVE_HOST', entityId: room });
        const meta = x.meta as { target?: string; targets?: string[] };
        expect(meta.target ?? meta.targets![0]).toBe(id.b);
      }
      // บันทึกการปิดไมค์และเชิญออก in /admin
      const tab = (await get('mod', 'admin/live/log').expect(200)).body.items.filter(
        (x: { room: { id: string } }) => x.room.id === room,
      );
      expect(tab.map((x: { action: string }) => x.action)).toEqual([
        'live.remove',
        'live.down',
        'live.mute_all',
        'live.mute',
      ]);
      expect(tab[0]).toMatchObject({ by: `ชื่อ ${id.host}`, who: `ชื่อ ${id.b}` });
    });

    it('a pass or a right kept from earlier is worth nothing after the next sweep (criterion 3)', async () => {
      const pass = (await post('a', `live/rooms/${room}/join`).expect(200)).body.token as string;
      const me = await speaker('a', room);
      expect(audio.speak(room, me)).toBe(true);
      await act('host', room, 'REMOVE', me).expect(200);
      expect(audio.connect(pass)).toBe(true); // the provider alone would let them back in …
      await audio.setSpeaker(room, me, true); // … with the right they had
      await sync.sweep();
      expect((await audio.people(room)).some((p) => p.id === me)).toBe(false);
      // a listener who got the right in any other way loses it, a stranger is sent out
      const b = await enter('b', room);
      await audio.setSpeaker(room, b, true);
      await audio.token(room, 'stranger');
      await sync.sweep();
      expect(await audio.people(room)).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: b, canSpeak: false })]),
      );
      expect((await audio.people(room)).some((p) => p.id === 'stranger')).toBe(false);
    });

    it('a host confirms the three lines too before their microphone works (owner decision 6)', async () => {
      const me = (await state('host', room)).me;
      expect(me).toMatchObject({ seat: 'HOST', confirmed: false });
      expect(audio.speak(room, me.id)).toBe(false);
      await post('host', `live/rooms/${room}/hand`, { up: false, confirm: CONFIRM }).expect(200);
      expect(audio.speak(room, me.id)).toBe(true);
      await post('host', `live/rooms/${room}/hand`, { up: true }).expect(409);
    });

    it('a mute that did not reach the provider leaves no row and says so', async () => {
      const me = await speaker('b', room);
      const before = await actions(room);
      audio.down = true;
      try {
        const r = await act('host', room, 'MUTE', me).expect(503);
        expect(r.body.code).toBe('UNAVAILABLE');
        // sending out is recorded at once and carried out as soon as the provider answers
        await act('host', room, 'REMOVE', me).expect(200);
      } finally {
        audio.down = false;
      }
      expect(await actions(room)).toEqual([...before, 'live.remove']);
      expect((await audio.people(room)).some((p) => p.id === me)).toBe(true);
      await sync.sweep();
      expect((await audio.people(room)).some((p) => p.id === me)).toBe(false);
    });

    it('ปิดไมค์ทุกคน that reached only some of the stage is in the log with those it reached (7)', async () => {
      const b = await speaker('b', room);
      const a = await speaker('a', room);
      for (const p of [a, b]) expect(audio.speak(room, p)).toBe(true);
      const mics = async () =>
        Object.fromEntries((await audio.people(room)).map((p) => [p.id, p.micOn]));
      const before = await audit(room);

      audio.deaf.add(a);
      try {
        // one microphone is off, so the row is there; the host hears that it was not all of them
        const r = await act('host', room, 'MUTE_ALL').expect(503);
        expect(r.body.code).toBe('UNAVAILABLE');
        expect(await mics()).toMatchObject({ [a]: true, [b]: false });
        const [row, ...more] = (await audit(room)).slice(before.length);
        expect(more).toEqual([]);
        expect(row).toMatchObject({
          action: 'live.mute_all',
          actorId: id.host,
          meta: { targets: [id.b], failed: [id.a] },
        });

        // none could be turned off: nothing happened, so nothing is written
        audio.deaf.add(b);
        expect(audio.speak(room, b)).toBe(true);
        await act('host', room, 'MUTE_ALL').expect(503);
        expect(await audit(room)).toHaveLength(before.length + 1);
        expect(await mics()).toMatchObject({ [a]: true, [b]: true });
      } finally {
        audio.deaf.clear();
      }

      // pressed again once the provider answers: the rest is off, with a row of its own
      await act('host', room, 'MUTE_ALL').expect(200);
      expect(await mics()).toMatchObject({ [a]: false, [b]: false });
      const last = (await audit(room)).at(-1)!;
      expect(last.action).toBe('live.mute_all');
      expect((last.meta as { targets: string[] }).targets.sort()).toEqual([id.a, id.b].sort());
      expect(last.meta).not.toHaveProperty('failed');
    });

    it('hands over only to another ผู้ดูแลห้อง who is in the room', async () => {
      const a = await enter('a', room);
      await act('host', room, 'HANDOVER', a).expect(403);
      const other = await enter('host2', room);
      expect((await state('host2', room)).me.seat).toBe('LISTENER');
      expect((await state('host', room)).host.others).toEqual([
        { id: other, name: `ชื่อ ${id.host2}` },
      ]);
      await act('host', room, 'HANDOVER', other).expect(200);
      expect((await state('host2', room)).host).not.toBeNull();
      expect((await state('host', room)).host).toBeNull();
      await act('host', room, 'CLOSE').expect(403);
      // the new host cannot be sent away by nobody but themselves; they close the room
      await act('host2', room, 'CLOSE').expect(200);
      expect(await actions(room)).toEqual([
        'live.schedule',
        'live.open',
        'live.handover',
        'live.close',
      ]);
    });

    it('a report reaches the host and the team, and nobody learns who sent it (owner decision 8)', async () => {
      const a = await enter('a', room);
      const b = await enter('b', room);
      const report = (who: Who, person: string) =>
        post(who, `live/rooms/${room}/report`, { person, reason: 'HEALTH_ADVICE' });
      await report('a', a).expect(403);
      await report('a', 'nobody').expect(404);
      await report('a', b).expect(200);
      await report('a', b).expect(200); // the same again is one report
      const answers = [
        await state('host', room),
        await state('b', room),
        (await get('mod', 'admin/live/reports').expect(200)).body,
        await audit(room),
      ];
      const [seen] = answers as [{ host: { reports: { id: string }[] } }];
      expect(seen.host.reports).toEqual([
        {
          id: expect.any(String),
          reason: 'HEALTH_ADVICE',
          name: `ชื่อ ${id.b}`,
          at: expect.any(String),
        },
      ]);
      expect(JSON.stringify(answers[1])).not.toContain('HEALTH_ADVICE');
      expect(JSON.stringify(answers[2])).not.toContain(id.a);
      expect(JSON.stringify(answers[3])).not.toContain(id.a);
      const ack = `live/rooms/${room}/reports/${seen.host.reports[0]!.id}/ack`;
      await post('b', ack).expect(403);
      await post('host', ack).expect(200);
      expect((await state('host', room)).host.reports).toEqual([]);
      const row = (await get('mod', 'admin/live/reports')).body.items.find(
        (x: { room: { id: string } }) => x.room.id === room,
      );
      expect(row).toMatchObject({ name: `ชื่อ ${id.b}`, ackBy: `ชื่อ ${id.host}` });
      expect(await actions(room)).toContain('live.report_ack');
    });

    it('an ended room is over: no sound, no way in, only the count and the confirmations are kept (4)', async () => {
      await speaker('b', room);
      await enter('a', room);
      await act('host', room, 'CLOSE').expect(200);
      expect(await audio.openRooms()).not.toContain(room);
      expect(await state('a', room)).toMatchObject({
        status: 'ENDED',
        people: [],
        me: null,
        host: null,
      });
      for (const who of ['a', 'host'] as const) {
        await post(who, `live/rooms/${room}/join`).expect(409);
        await post(who, `live/rooms/${room}/open`).expect((r) =>
          expect(r.status).toBeGreaterThan(400),
        );
      }
      const kept = await t.prisma.livePerson.findMany({ where: { roomId: room } });
      expect(kept.map((p) => [p.userId, p.consentVersion])).toEqual([[id.b, LIVE_CONSENT_VERSION]]);
      expect((await get('mod', `admin/live/rooms/${room}`)).body).toMatchObject({
        status: 'ENDED',
        listeners: 2,
        endReason: 'HOST_CLOSED',
      });
      expect(JSON.stringify((await get(null, 'live/rooms')).body)).not.toContain(room);
      const again = await t
        .http()
        .patch(`/v1/admin/live/rooms/${room}`)
        .set(bearer(tok.mod))
        .send(form());
      expect(again.status).toBe(409);
    });
  });

  describe('a room closes by itself (criterion 5)', () => {
    it('after the grace without a host, not a moment earlier, and a host in time saves it', async () => {
      const room = await openRoom();
      await enter('a', room);
      const host = (await state('host', room)).me.id as string;
      audio.disconnect(room, host);
      await sync.sweep();
      later((GRACE - 1) * 1000);
      await sync.sweep();
      expect((await get(null, `live/rooms/${room}`)).body.status).toBe('LIVE');
      await enter('host', room);
      later(10 * 60_000);
      await sync.sweep();
      expect((await get(null, `live/rooms/${room}`)).body.status).toBe('LIVE');

      audio.disconnect(room, host);
      await sync.sweep();
      later(GRACE * 1000 + 1);
      await sync.sweep();
      expect((await get(null, `live/rooms/${room}`)).body.status).toBe('ENDED');
      expect(await audio.openRooms()).not.toContain(room);
      expect((await audit(room)).at(-1)).toMatchObject({
        action: 'live.host_gone',
        actorKind: 'SYSTEM',
        meta: { reason: 'HOST_ABSENT' },
      });
    });
    it('also when the role is taken back, and when the provider cannot be asked', async () => {
      const revoked = uid('revoked');
      await t.prisma.user.create({
        data: { id: revoked, displayName: revoked, lineUserId: `U${revoked}` },
      });
      const theirs = bearer(await t.login(revoked));
      await post('mod', 'admin/live/hosts', { userId: revoked }).expect(201);
      const room = await schedule({ hostIds: [revoked] });
      const me = (await t.http().post(`/v1/live/rooms/${room}/join`).set(theirs).expect(200)).body
        .me;
      await t.http().post(`/v1/live/rooms/${room}/open`).set(theirs).expect(200);
      await t
        .http()
        .post(`/v1/live/rooms/${room}/hand`)
        .set(theirs)
        .send({ up: false, confirm: CONFIRM })
        .expect(200);
      expect(audio.speak(room, me)).toBe(true);
      await t.http().delete(`/v1/admin/live/hosts/${revoked}`).set(bearer(tok.mod)).expect(200);
      expect(audio.speak(room, me)).toBe(false);
      await t
        .http()
        .post(`/v1/live/rooms/${room}/host`)
        .set(theirs)
        .send({ action: 'CLOSE' })
        .expect(403);
      later(GRACE * 1000 + 1);
      await sync.sweep();
      expect((await get(null, `live/rooms/${room}`)).body.status).toBe('ENDED');

      const cut = await openRoom();
      audio.down = true;
      await sync.sweep();
      later(GRACE * 1000 + 1);
      await sync.sweep();
      expect((await get(null, `live/rooms/${cut}`)).body.status).toBe('ENDED');
      audio.down = false;
      expect(await audio.openRooms()).toContain(cut); // could not be told
      await sync.sweep();
      expect(await audio.openRooms()).not.toContain(cut);
    });

    it('an api that starts again ends at once the sound its predecessor could not end', async () => {
      const room = await openRoom();
      audio.down = true;
      await act('host', room, 'CLOSE').expect(200);
      audio.down = false;
      expect(await audio.openRooms()).toContain(room);
      // a new process: nothing in mind, jobs on as in production
      const started = (jobs: boolean) => {
        const fresh = new LiveSyncService(
          t.prisma,
          t.app.get(ActorService),
          t.app.get(LiveLifecycleService),
          t.app.get(LiveNoticesService),
          audio,
          t.app.get(LIVE),
          { ...t.app.get<Env>(ENV), JOBS_ENABLED: jobs },
          clock,
        );
        const tidy = jest.spyOn(fresh, 'tidy');
        fresh.onApplicationBootstrap();
        return tidy;
      };
      // where the jobs are off (preview, tests), the start does nothing either
      expect(started(false)).not.toHaveBeenCalled();
      const tidy = started(true);
      expect(tidy).toHaveBeenCalledTimes(1);
      await tidy.mock.results[0]!.value;
      expect(await audio.openRooms()).not.toContain(room);
      // the app of this file still remembers the room: nothing is left for it to do
      await sync.sweep();
    });
  });

  // ---- จำนวนผู้เข้าห้องสูงสุด (PO 2026-12-25, MO-13-19) -------------------------------------------------------------

  describe('a room takes so many listeners and no more', () => {
    /** A member of their own, for when ก and ข are not enough people. */
    const someone = async (name: string) => {
      const u = uid(name);
      await t.prisma.user.create({ data: { id: u, displayName: `ชื่อ ${u}`, lineUserId: `U${u}` } });
      return { id: u, as: bearer(await t.login(u)) };
    };
    type Guest = Awaited<ReturnType<typeof someone>>;
    const join = (g: Guest, room: string) => t.http().post(`/v1/live/rooms/${room}/join`).set(g.as);
    const card = async (as: Record<string, string>, room: string) =>
      (await t.http().get(`/v1/live/rooms/${room}`).set(as).expect(200)).body;
    const shown = async (room: string) =>
      (await get('mod', `admin/live/rooms/${room}`).expect(200)).body;
    const patch = (room: string, over: object) =>
      t.http().patch(`/v1/admin/live/rooms/${room}`).set(bearer(tok.mod)).send(form(over));

    it('the team gives a room its number, never above the owner’s; a room given none follows the owner’s', async () => {
      const plain = await schedule();
      const sized = await schedule({ maxListeners: 2 });
      expect((await shown(plain)).maxListeners).toBe(MOST);
      expect((await shown(sized)).maxListeners).toBe(2);
      // what the form starts with, and the most it takes
      expect((await get('mod', 'admin/live/rooms').expect(200)).body.listenerLimit).toBe(MOST);
      const saved = async (room: string) =>
        (await t.prisma.liveRoom.findUniqueOrThrow({ where: { id: room } })).maxListeners;
      expect([await saved(plain), await saved(sized)]).toEqual([null, 2]);
      const [row] = await audit(sized);
      expect(row).toMatchObject({ action: 'live.schedule', after: { maxListeners: 2 } });

      const bad: [unknown, RegExp][] = [
        [MOST + 1, new RegExp(`ต้องไม่เกิน ${MOST} คน`)],
        [0, /อย่างน้อย 1 คน/],
        [-3, /อย่างน้อย 1 คน/],
        [1.5, /จำนวนเต็ม/],
        ['10', /เป็นตัวเลข/],
      ];
      for (const [maxListeners, message] of bad) {
        const r = await post('mod', 'admin/live/rooms', form({ maxListeners }));
        expect([r.status, r.body.message]).toEqual([400, expect.stringMatching(message)]);
        const e = await patch(sized, { maxListeners });
        expect([e.status, e.body.message]).toEqual([400, expect.stringMatching(message)]);
      }
      expect(await saved(sized)).toBe(2);

      // the same form changes it until the room opens, and the change is in the log
      await patch(sized, { maxListeners: MOST }).expect(200);
      expect((await shown(sized)).maxListeners).toBe(MOST);
      expect((await audit(sized)).at(-1)).toMatchObject({
        action: 'live.edit',
        meta: { maxListeners: MOST },
      });
      await patch(sized, {}).expect(200);
      expect(await saved(sized)).toBeNull();
      // a room with places says nothing about them to members
      for (const room of [plain, sized])
        expect(await card(bearer(tok.a), room)).toMatchObject({ full: null, shut: false });
    });

    it('a full room lets no more listeners in: the api refuses, and the card says so', async () => {
      const room = await openRoom({ maxListeners: 2 });
      const c = await someone('c');
      await enter('a', room);
      const b = await enter('b', room);
      const r = await join(c, room).expect(409);
      expect(r.body).toMatchObject({ code: 'ROOM_FULL', message: 'ห้องเต็ม · ลองใหม่ภายหลัง' });
      // no waiting list: nothing is kept about someone who was not let in, and the provider never heard of them
      expect(await t.prisma.livePerson.count({ where: { roomId: room, userId: c.id } })).toBe(0);
      expect(await audio.people(room)).toHaveLength(3);

      const full = { listening: 2, max: 2 };
      // shut for a visitor and for the one refused; those inside and the host may come back
      expect(await card({}, room)).toMatchObject({ listeners: 2, full, shut: true });
      expect(await card(c.as, room)).toMatchObject({ full, shut: true });
      expect(await card(bearer(tok.a), room)).toMatchObject({ full, shut: false });
      expect(await card(bearer(tok.host), room)).toMatchObject({ full, shut: false });
      const list = (await t.http().get('/v1/live/rooms').set(c.as).expect(200)).body;
      expect(list.live.find((x: { id: string }) => x.id === room)).toMatchObject({
        full,
        shut: true,
      });

      // a place is free the moment someone leaves it
      audio.disconnect(room, b);
      await sync.room(room);
      expect(await card(c.as, room)).toMatchObject({ listeners: 1, full: null, shut: false });
      await join(c, room).expect(200);
      await sync.room(room);
      expect(await card(bearer(tok.b), room)).toMatchObject({ full, shut: true });
      expect((await post('b', `live/rooms/${room}/join`).expect(409)).body.code).toBe('ROOM_FULL');

      await act('host', room, 'CLOSE').expect(200);
      expect(await card({}, room)).toMatchObject({ status: 'ENDED', full: null, shut: false });
    });

    it('its hosts and the speakers the team invited always come in, and take no listener’s place', async () => {
      const invited = await someone('invited');
      const second = await someone('second-host');
      await post('mod', 'admin/live/hosts', { userId: second.id }).expect(201);
      const room = await schedule({
        maxListeners: 1,
        hostIds: [id.host, second.id],
        speakerIds: [invited.id],
      });
      await post('host', `live/rooms/${room}/join`).expect(200);
      await post('host', `live/rooms/${room}/open`).expect(200);
      await enter('a', room);
      await post('b', `live/rooms/${room}/join`).expect(409);

      await join(second, room).expect(200);
      await join(invited, room).expect(200);
      await sync.room(room);
      expect((await state('a', room)).people).toHaveLength(4);
      // The invited speaker sits with the listeners until a host lets them speak, so they are among those listening;
      // the door counts ก alone.
      expect(await card({}, room)).toMatchObject({
        listeners: 2,
        full: { listening: 1, max: 1 },
        shut: true,
      });
      for (const g of [second, invited])
        expect(await card(g.as, room)).toMatchObject({ shut: false });
      await post('b', `live/rooms/${room}/join`).expect(409);

      // A host whose role is taken back sits down as a listener like any other: counted, and not sent out.
      await t.http().delete(`/v1/admin/live/hosts/${second.id}`).set(bearer(tok.mod)).expect(200);
      await sync.room(room);
      expect((await state('a', room)).people).toHaveLength(4);
      expect(await card(second.as, room)).toMatchObject({
        full: { listening: 2, max: 1 },
        shut: false,
      });
      await act('host', room, 'CLOSE').expect(200);
    });

    it('nobody inside is sent out because the room is full, and coming back is not coming in anew', async () => {
      const room = await openRoom({ maxListeners: 2 });
      const c = await someone('c');
      const a = await enter('a', room);
      await enter('b', room);
      // the page opened again: the same person, the same place
      await post('a', `live/rooms/${room}/join`).expect(200);
      await sync.room(room);
      await join(c, room).expect(409);

      // a listener a host lets speak keeps the place they came in on, so the stage does not make the room bigger
      await askToSpeak('a', room).expect(200);
      await act('host', room, 'ALLOW', a).expect(200);
      expect(await card(c.as, room)).toMatchObject({
        speakers: 1,
        listeners: 1,
        full: { listening: 2, max: 2 },
        shut: true,
      });
      await join(c, room).expect(409);

      // the owner lowers the number while the room is open: nobody leaves, and nobody new comes in
      const live = t.app.get<LiveConfig>(LIVE);
      const was = live.maxListeners;
      live.maxListeners = 1;
      try {
        await sync.room(room);
        expect((await state('b', room)).people).toHaveLength(3);
        expect(await card(bearer(tok.b), room)).toMatchObject({
          full: { listening: 2, max: 1 },
          shut: false,
        });
        await post('b', `live/rooms/${room}/join`).expect(200);
        await join(c, room).expect(409);
        // … and a room on the schedule takes the lower number too, whatever it was given
        expect((await shown(await schedule({ maxListeners: 1 }))).maxListeners).toBe(1);
        expect((await shown(room)).maxListeners).toBe(1);
      } finally {
        live.maxListeners = was;
      }
      expect((await shown(room)).maxListeners).toBe(2);
      await act('host', room, 'CLOSE').expect(200);
    });

    it('people who ask at the same moment are counted one after another, and a pass holds its place while it lasts', async () => {
      const room = await openRoom({ maxListeners: 1 });
      const [c, d, e] = [await someone('c'), await someone('d'), await someone('e')];
      const asked = await Promise.all([join(c, room), join(d, room)]);
      expect(asked.map((r) => r.status).sort()).toEqual([200, 409]);
      const won = asked.find((r) => r.status === 200)!;
      // The api has not heard from the sound provider yet that the first one is there, and still holds their place.
      await join(e, room).expect(409);
      expect(await card(e.as, room)).toMatchObject({
        listeners: 0,
        full: { listening: 1, max: 1 },
        shut: true,
      });
      // They never arrive. Once the pass has run out it is worth nothing, and the place is free again.
      audio.disconnect(room, won.body.me);
      later((PASS_SECONDS - 1) * 1000);
      await sync.room(room);
      await join(e, room).expect(409);
      later(2000);
      await join(e, room).expect(200);
      await act('host', room, 'CLOSE').expect(200);
    });

    it('the sound provider holds the same number, also after the team changed it', async () => {
      const room = await schedule({ maxListeners: 1 });
      const host = (await post('host', `live/rooms/${room}/join`).expect(200)).body.me as string;
      // every listener's place, and everyone the team named for the room
      expect(audio.capOf(room)).toBe(1 + 1);
      // a change that leaves the number alone leaves the host alone who waits inside
      await patch(room, { maxListeners: 1, title: '[หัวข้อห้อง] ๒' }).expect(200);
      expect((await audio.people(room)).map((p) => p.id)).toEqual([host]);
      // One that changes it takes the room away at the provider, which fixes the number when the room is made there:
      // the host comes in again, and the room is made anew with the number of the edit.
      await patch(room, { maxListeners: 2, speakerIds: [id.b] }).expect(200);
      expect(audio.capOf(room)).toBeUndefined();
      expect(await audio.people(room)).toEqual([]);
      await post('host', `live/rooms/${room}/open`).expect(409);
      await post('host', `live/rooms/${room}/join`).expect(200);
      expect(audio.capOf(room)).toBe(2 + 2);
      await post('host', `live/rooms/${room}/open`).expect(200);

      // The provider itself takes nobody beyond its number, whatever pass they hold; whoever is in comes in again.
      const c = await someone('c');
      const pass = (await post('a', `live/rooms/${room}/join`).expect(200)).body.token as string;
      await join(c, room).expect(200);
      await post('b', `live/rooms/${room}/join`).expect(200);
      await sync.room(room);
      expect(await audio.people(room)).toHaveLength(4);
      expect(audio.connect(`fake.${room}.a-pass-kept-from-earlier`)).toBe(false);
      expect(audio.connect(pass)).toBe(true);
      expect(await audio.people(room)).toHaveLength(4);
      await act('host', room, 'CLOSE').expect(200);
    });
  });

  it('a member takes their data along and leaves every room when they delete the account', async () => {
    const gone = uid('gone');
    await t.prisma.user.create({ data: { id: gone, displayName: gone, lineUserId: `U${gone}` } });
    const theirs = bearer(await t.login(gone));
    const next = await schedule({ speakerIds: [gone] });
    await t.http().post(`/v1/live/rooms/${next}/remind`).set(theirs).send({ on: true }).expect(200);
    const room = await openRoom();
    const me = (await t.http().post(`/v1/live/rooms/${room}/join`).set(theirs).expect(200)).body.me;
    await t
      .http()
      .post(`/v1/live/rooms/${room}/hand`)
      .set(theirs)
      .send({ up: true, confirm: CONFIRM })
      .expect(200);
    const data = (await t.http().get('/v1/me/data-export').set(theirs).expect(200)).body.live;
    expect(data).toMatchObject({
      invited: [{ seat: 'SPEAKER' }],
      rooms: [{ consentVersion: LIVE_CONSENT_VERSION }],
      reminders: [{ line: false }],
    });
    await t.http().post('/v1/me/delete').set(theirs).send({ confirm: DELETE_CONFIRM }).expect(200);
    await sync.sweep();
    expect((await audio.people(room)).some((p) => p.id === me)).toBe(false);
    expect(await t.prisma.liveInvite.count({ where: { userId: gone } })).toBe(0);
    expect(await t.prisma.liveReminder.count({ where: { userId: gone } })).toBe(0);
    await act('host', room, 'CLOSE').expect(200);
  });

  it('no answer counts, ranks or scores anyone (owner decision 11)', async () => {
    const room = await openRoom();
    await enter('a', room);
    const all = JSON.stringify([
      (await get('a', 'live/rooms')).body,
      await state('a', room),
      await state('host', room),
      (await get('mod', `admin/live/rooms/${room}`)).body,
    ]);
    expect(all).not.toMatch(/score|rank|streak|point|minutes|spokeFor|talk/i);
    await act('host', room, 'CLOSE').expect(200);
  });

  // Last: the clock runs past the life of every sign-in above.
  it('a room nobody opened leaves the schedule', async () => {
    const room = await schedule();
    await post('host', `live/rooms/${room}/join`).expect(200);
    later((UNOPENED_HOURS + 1) * HOUR - 1000);
    await sync.tidy();
    const now = () => t.prisma.liveRoom.findUniqueOrThrow({ where: { id: room } });
    expect((await now()).status).toBe('SCHEDULED');
    later(1000);
    await sync.tidy();
    expect(await now()).toMatchObject({ status: 'ENDED', endReason: 'NOT_OPENED', openedAt: null });
    expect(await audio.openRooms()).not.toContain(room);
  });
});

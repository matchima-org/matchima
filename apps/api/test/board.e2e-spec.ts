import { BOARD_REPORT_REASONS, type BoardMediaInput, type BoardTagInput } from '@matchima/shared';
import sharp from 'sharp';
import { FakeClock } from '../src/domain/clock';
import { shownInReader, type ReaderCandidate } from '../src/domain/board-state-machine';
import { FILES_PER_DAY } from '../src/modules/board/board-media.service';
import {
  BoardAdminController,
  BoardController,
  BoardMineController,
} from '../src/modules/board/board.controller';
import { NOTIFIER, type FakeNotifier } from '../src/modules/notifications/notifier';
import { OutboxService } from '../src/modules/notifications/outbox.service';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';
import { cleanAudio } from '../src/modules/documents/audio-clean';
import type { AudioType } from '../src/modules/documents/file-sniff';
import { mp4File, SOUND_TITLE, SOUND_WORDS, taggedSound, wavFile } from './sound-files';
import { bearer, routesOf, withEnv } from './switch';

/**
 * ลานสนทนา (owner 2026-12-24, docs/PRD.md §15). Numbers in the titles are the pass criteria of the work order.
 * Texts are placeholders on purpose: no doctrine is written in this repository.
 */
const BOARD_ENV = {
  BOARD_ENABLED: 'true',
  BOARD_IMAGE_MAX_COUNT: '2',
  BOARD_IMAGE_MAX_MB: '1',
  BOARD_AUDIO_MAX_MINUTES: '1',
  BOARD_AUDIO_MAX_MB: '1',
  BOARD_VIDEO_HOSTS: 'video.example.com',
  BOARD_READER_DELAY_HOURS: '48',
};
const HOUR = 3600_000;
const CONSENT = { ownMedia: true, noOthers: true, rules: true };

/** Every route of the three board controllers. */
const ROUTES = routesOf([BoardController, BoardMineController, BoardAdminController]);
const PUBLIC_READS = [
  '/v1/board/config',
  '/v1/board/threads',
  '/v1/board/threads/some-id',
  '/v1/board/reader',
  '/v1/board/media/some-id',
];

describe('ลานสนทนา, switch off (criterion 1)', () => {
  let t: TestApp;
  let member: string;
  let verifier: string;
  const w = { moderator: uid('mod') };
  beforeAll(async () => {
    t = await createTestApp();
    const world = await makeWorld(t.prisma);
    member = await t.login(world.donor);
    verifier = await t.adminLogin(world.verifierA);
    await t.prisma.user.create({
      data: {
        id: w.moderator,
        displayName: w.moderator,
        roles: { create: { role: 'BOARD_MODERATOR' } },
      },
    });
  });
  afterAll(() => t.app.close());

  it('knows all board routes', () => {
    expect(ROUTES).toHaveLength(25);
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
  it('a moderator without the Verifier role cannot even sign in', async () => {
    await expect(t.adminLogin(w.moderator)).rejects.toThrow(/401/);
  });
  it('admin/me does not mention the moderator role', async () => {
    const r = await t.http().get('/v1/admin/me').set(bearer(verifier)).expect(200);
    expect(r.body.roles).toEqual([{ role: 'VERIFIER' }]);
  });
  it('board files are not accepted by the general upload', async () => {
    for (const purpose of ['BOARD_IMAGE', 'BOARD_AUDIO'])
      await t
        .http()
        .post('/v1/documents')
        .set(bearer(member))
        .field('purpose', purpose)
        .attach('file', wavFile(1), 'a.wav')
        .expect(400);
  });
  it('stays off in preview even when BOARD_ENABLED=true', async () => {
    const p = await withEnv(
      { ...BOARD_ENV, SITE_MODE: 'preview', AUTH_PROVIDER: 'disabled', STORAGE_DRIVER: 'none' },
      () => createTestApp(),
    );
    for (const url of PUBLIC_READS) await p.http().get(url).expect(404);
    await p.http().post('/v1/board/threads').send({}).expect(403); // preview refuses every write first
    await p.app.close();
  });
});

describe('ลานสนทนา, switch on', () => {
  let t: TestApp;
  const clock = new FakeClock(new Date());
  const id = {
    author: uid('author'),
    other: uid('other'),
    third: uid('third'),
    monk: '',
    moderator: uid('mod'),
    moderator2: uid('mod2'),
    verifier: '',
  };
  const tok: Record<keyof typeof id, string> = {} as never;
  let png: Buffer;
  const signIn = async () => {
    for (const k of ['author', 'other', 'third', 'monk'] as const) tok[k] = await t.login(id[k]);
    for (const k of ['moderator', 'moderator2', 'verifier'] as const)
      tok[k] = await t.adminLogin(id[k]);
  };

  beforeAll(async () => {
    t = await withEnv(BOARD_ENV, () => createTestApp({ clock }));
    const world = await makeWorld(t.prisma);
    id.monk = world.monk;
    id.verifier = world.verifierA;
    await t.prisma.user.createMany({
      data: [id.author, id.other, id.third, id.moderator, id.moderator2].map((x) => ({
        id: x,
        displayName: `[ชื่อที่แสดง ${x}]`,
        lineUserId: `U${x}`,
      })),
    });
    await t.prisma.roleAssignment.createMany({
      data: [id.moderator, id.moderator2].map((userId) => ({
        userId,
        role: 'BOARD_MODERATOR' as const,
      })),
    });
    await signIn();
    png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#a33' } })
      .png()
      .toBuffer();
  });
  afterAll(() => t.app.close());

  /** Time passes; sessions end with it, so everyone signs in again. */
  const later = async (hours: number) => {
    clock.set(new Date(clock.now().getTime() + hours * HOUR));
    await signIn();
  };
  const newPath = () => `sutta/${uid('x')}`;
  const tag = (path: string, n = 1, title = '[ชื่อพระสูตร]'): BoardTagInput => ({
    label: `${title} ๙/${n}`,
    path,
    edition: 'main',
    n,
    title,
    ref: `๙/${n}`,
    pitaka: 'พระสุตตันตปิฎก',
    editionName: '[ฉบับ]',
  });
  const threadBody = (over: Record<string, unknown> = {}) => ({
    room: 'PRACTICE',
    title: '[หัวข้อกระทู้]',
    body: '[ข้อความ]',
    tags: [],
    media: [],
    submit: true,
    consent: CONSENT,
    ...over,
  });
  const post = async (over: Record<string, unknown> = {}, as: keyof typeof id = 'author') => {
    const r = await t.http().post('/v1/board/threads').set(bearer(tok[as])).send(threadBody(over));
    if (r.status !== 201) throw new Error(`thread: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body as { id: string; threadId: string; status: string };
  };
  const reply = async (
    threadId: string,
    over: Record<string, unknown> = {},
    as: keyof typeof id = 'other',
  ) => {
    const r = await t
      .http()
      .post(`/v1/board/threads/${threadId}/replies`)
      .set(bearer(tok[as]))
      .send({ body: '[ข้อความ]', consent: CONSENT, ...over });
    if (r.status !== 201) throw new Error(`reply: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body as { id: string; threadId: string; status: string };
  };
  const upload = (
    kind: 'IMAGE' | 'AUDIO',
    file: Buffer,
    name: string,
    as: keyof typeof id = 'author',
  ) =>
    t
      .http()
      .post('/v1/board/media')
      .set(bearer(tok[as]))
      .field('kind', kind)
      .attach('file', file, name);
  /** The file as it is kept, read back by the member who sent it. */
  const kept = async (mediaId: string): Promise<{ type: string; body: Buffer }> => {
    const r = await t
      .http()
      .get(`/v1/board/media/${mediaId}`)
      .set(bearer(tok.author))
      .buffer(true)
      .parse((res, cb) => {
        const parts: Buffer[] = [];
        res.on('data', (c: Buffer) => parts.push(c));
        res.on('end', () => cb(null, Buffer.concat(parts)));
      })
      .expect(200);
    return { type: String(r.headers['content-type']), body: r.body as Buffer };
  };
  const image = async (as: keyof typeof id = 'author'): Promise<BoardMediaInput> => {
    const r = await upload('IMAGE', png, 'a.png', as).expect(201);
    return { kind: 'IMAGE', id: r.body.id as string, caption: '[คำบรรยายรูป]' };
  };
  const video: BoardMediaInput = {
    kind: 'VIDEO_LINK',
    url: 'https://video.example.com/watch?v=1',
    caption: '[คำบรรยายวิดีโอ]',
  };
  const thread = (threadId: string, as?: keyof typeof id) =>
    t
      .http()
      .get(`/v1/board/threads/${threadId}`)
      .set(as ? bearer(tok[as]) : {});
  const list = async (path: string, as?: keyof typeof id) => {
    const r = await t
      .http()
      .get('/v1/board/threads')
      .query({ sutta: path })
      .set(as ? bearer(tok[as]) : {})
      .expect(200);
    return (r.body.items as { id: string }[]).map((x) => x.id);
  };
  const version = async (postId: string) =>
    (await t.prisma.boardPost.findUniqueOrThrow({ where: { id: postId } })).version;
  const decide = async (
    postId: string,
    decision: 'APPROVE' | 'REQUEST_CHANGES' | 'HIDE',
    note?: string,
    as: keyof typeof id = 'moderator',
  ) =>
    t
      .http()
      .post(`/v1/admin/board/posts/${postId}/decision`)
      .set(bearer(tok[as]))
      .send({ decision, note, version: await version(postId) });
  const report = (postId: string, as: keyof typeof id, reason = 'OTHER') =>
    t
      .http()
      .post(`/v1/board/posts/${postId}/report`)
      .set(bearer(tok[as]))
      .send({ reason, detail: '[รายละเอียด]' });
  const mine = async (as: keyof typeof id, tab = 'notices') =>
    (await t.http().get('/v1/me/board').query({ tab }).set(bearer(tok[as])).expect(200)).body;
  const audit = (postId: string) =>
    t.prisma.auditLog.findMany({
      where: { entityType: 'BoardPost', entityId: postId },
      orderBy: { createdAt: 'asc' },
    });
  const inQueue = async (postId: string, tab: string) => {
    // the test database keeps earlier runs: walk every page
    for (let page = 1; page < 200; page++) {
      const r = await t
        .http()
        .get('/v1/admin/board/queue')
        .query({ tab, page })
        .set(bearer(tok.moderator))
        .expect(200);
      const row = (r.body.items as { id: string }[]).find((x) => x.id === postId);
      if (row) return row as Record<string, unknown>;
      if (page * r.body.pageSize >= r.body.total) return null;
    }
    return null;
  };

  describe('criterion 2: what shows when', () => {
    it('counts per room what the same person sees in the list: their own waiting thread, nobody else’s', async () => {
      const rooms = async (as?: keyof typeof id) => {
        const get = (room?: string) =>
          t
            .http()
            .get('/v1/board/threads')
            .query(room ? { room } : {})
            .set(as ? bearer(tok[as]) : {})
            .expect(200);
        const { body } = await get('MEDIA');
        const all = await get();
        const counts = body.rooms as Record<string, number>;
        expect(body.total).toBe(counts.MEDIA);
        expect(all.body.total).toBe(Object.values(counts).reduce((a, n) => a + n, 0));
        return counts.MEDIA!;
      };
      const [own, others, guests] = [await rooms('author'), await rooms('other'), await rooms()];
      expect((await post({ room: 'MEDIA', media: [video] })).status).toBe('PENDING_REVIEW');
      expect(await rooms('author')).toBe(own + 1);
      expect(await rooms('other')).toBe(others);
      expect(await rooms()).toBe(guests);
    });

    it('a text thread and a text reply show at once, to everyone', async () => {
      const path = newPath();
      const x = await post({ body: `[ข้อความ] @${tag(path).label} [ข้อความ]`, tags: [tag(path)] });
      expect(x.status).toBe('PUBLISHED');
      const r = await reply(x.id);
      expect(r.status).toBe('PUBLISHED');
      const seen = await thread(x.id).expect(200);
      expect(seen.body).toMatchObject({
        title: '[หัวข้อกระทู้]',
        room: 'PRACTICE',
        author: `[ชื่อที่แสดง ${id.author}]`,
        mine: false,
        replies: { total: 1, items: [{ id: r.id, hidden: false, body: '[ข้อความ]' }] },
      });
      expect(await list(path)).toEqual([x.id]);
      expect(await inQueue(x.id, 'review')).toBeNull();
    });

    it.each([
      ['a picture', () => image()],
      [
        'a sound',
        async (): Promise<BoardMediaInput> => {
          const r = await upload('AUDIO', wavFile(3), '[ชื่อไฟล์เสียง].wav').expect(201);
          expect(r.body).toMatchObject({ durationSec: 3, name: '[ชื่อไฟล์เสียง]' });
          return {
            kind: 'AUDIO',
            id: r.body.id as string,
            name: '',
            transcript: '[ข้อความถอดเสียง]',
          };
        },
      ],
      ['a video link', () => Promise.resolve(video)],
    ])('a thread with %s waits for a moderator, then shows', async (_, make) => {
      const path = newPath();
      const media = [await make()];
      const x = await post({ body: `@${tag(path).label}`, tags: [tag(path)], media });
      expect(x.status).toBe('PENDING_REVIEW');
      await thread(x.id).expect(404);
      await thread(x.id, 'other').expect(404);
      expect(await list(path)).toEqual([]);
      expect(await list(path, 'other')).toEqual([]);
      // its author sees it, marked as waiting
      expect((await thread(x.id, 'author').expect(200)).body).toMatchObject({
        status: 'PENDING_REVIEW',
        mine: true,
      });
      expect(await list(path, 'author')).toEqual([x.id]);
      expect(await inQueue(x.id, 'review')).toMatchObject({ cause: 'MEDIA', state: 'WAITING' });

      await decide(x.id, 'APPROVE').then((r) => expect(r.status).toBe(200));
      const seen = await thread(x.id).expect(200);
      expect(seen.body.media).toHaveLength(1);
      expect(await list(path)).toEqual([x.id]);
      expect(await inQueue(x.id, 'review')).toBeNull();
      expect(await inQueue(x.id, 'approved')).toMatchObject({ state: 'APPROVED' });
      const n = (await mine('author')).notices.items[0];
      expect(n).toMatchObject({ kind: 'APPROVED', threadId: x.id, read: false });
      expect((await audit(x.id)).map((a) => [a.action, a.actorRole, a.actorId])).toEqual([
        ['board.submit', 'DONOR', id.author],
        ['board.approve', 'BOARD_MODERATOR', id.moderator],
      ]);
    });

    it('files stay closed until approval and again after hiding; the author and moderators see them', async () => {
      const img = await image();
      const url = `/v1/board/media/${(img as { id: string }).id}`;
      const status = async (as?: keyof typeof id) =>
        (
          await t
            .http()
            .get(url)
            .set(as ? bearer(tok[as]) : {})
        ).status;
      const adminStatus = async (as: keyof typeof id) =>
        (await t.http().get(url.replace('/v1/board', '/v1/admin/board')).set(bearer(tok[as])))
          .status;
      expect([await status(), await status('author'), await status('other')]).toEqual([
        404, 200, 404,
      ]);
      expect(await adminStatus('moderator')).toBe(404); // not sent yet: nobody's business
      const x = await post({ media: [img] });
      expect([await status(), await status('author'), await status('other')]).toEqual([
        404, 200, 404,
      ]);
      expect(await adminStatus('moderator')).toBe(200);
      await decide(x.id, 'APPROVE');
      const open = await t.http().get(url).expect(200);
      expect(open.headers).toMatchObject({
        'content-type': 'image/png',
        'cache-control': 'private, max-age=60',
        'x-content-type-options': 'nosniff',
      });
      expect((await sharp(open.body as Buffer).metadata()).width).toBe(40);
      await decide(x.id, 'HIDE', '[เหตุผล]');
      expect([await status(), await status('author'), await adminStatus('moderator')]).toEqual([
        404, 200, 200,
      ]);
    });

    it('asks for changes: the thread leaves the site, comes back through the queue, then shows', async () => {
      const x = await post({ media: [video] });
      const r = await decide(x.id, 'REQUEST_CHANGES', '[เหตุผลและสิ่งที่ต้องแก้]');
      expect(r.body).toEqual({ id: x.id, status: 'CHANGES_REQUESTED' });
      const items = (await mine('author', 'threads')).items.items as Record<string, unknown>[];
      expect(items.find((i) => i.id === x.id)).toMatchObject({
        status: 'CHANGES_REQUESTED',
        reviewNote: '[เหตุผลและสิ่งที่ต้องแก้]',
      });
      expect((await mine('author')).notices.items[0]).toMatchObject({
        kind: 'CHANGES_REQUESTED',
        detail: '[เหตุผลและสิ่งที่ต้องแก้]',
      });
      const form = await t
        .http()
        .get(`/v1/board/posts/${x.id}/edit`)
        .set(bearer(tok.author))
        .expect(200);
      expect(form.body).toMatchObject({ reviewNote: '[เหตุผลและสิ่งที่ต้องแก้]', room: 'PRACTICE' });
      // even with the media gone it is looked at again
      const again = await t
        .http()
        .patch(`/v1/board/threads/${x.id}`)
        .set(bearer(tok.author))
        .send(threadBody({ title: '[หัวข้อกระทู้ แก้แล้ว]' }))
        .expect(200);
      expect(again.body.status).toBe('PENDING_REVIEW');
      expect(await inQueue(x.id, 'review')).toMatchObject({ cause: 'RESENT' });
      await decide(x.id, 'APPROVE');
      expect((await thread(x.id).expect(200)).body.title).toBe('[หัวข้อกระทู้ แก้แล้ว]');
    });

    it('hides a reported reply for now, then for good; every step is told and logged', async () => {
      const x = await post();
      const r = await reply(x.id);
      await report(r.id, 'third', 'ATTAINMENT_CLAIM').then((q) => expect(q.status).toBe(200));
      expect(await inQueue(r.id, 'reported')).toMatchObject({
        cause: 'REPORTED',
        reasons: ['ATTAINMENT_CLAIM'],
        state: 'WAITING',
        title: '[หัวข้อกระทู้]',
      });
      await decide(r.id, 'HIDE', '[เหตุผล]');
      expect(await inQueue(r.id, 'reported')).toMatchObject({ state: 'TEMP_HIDDEN' });
      const during = (await thread(x.id).expect(200)).body.replies;
      expect(during.items).toEqual([
        { id: r.id, author: `[ชื่อที่แสดง ${id.other}]`, at: expect.any(String), hidden: true },
      ]);
      expect((await mine('other')).notices.items[0]).toMatchObject({
        kind: 'HIDDEN',
        temporary: true,
        detail: '[เหตุผล]',
      });
      await decide(r.id, 'HIDE', '[เหตุผล]');
      expect(await inQueue(r.id, 'reported')).toBeNull();
      expect(await inQueue(r.id, 'hidden')).toMatchObject({ state: 'HIDDEN' });
      expect((await thread(x.id).expect(200)).body.replies.items).toEqual([]);
      expect((await mine('other')).notices.items[0]).toMatchObject({
        kind: 'HIDDEN',
        temporary: false,
      });
      expect((await audit(r.id)).map((a) => a.action)).toEqual([
        'board.submit',
        'board.report',
        'board.hide',
        'board.hide',
      ]);
      // and back again
      await decide(r.id, 'APPROVE');
      expect((await thread(x.id).expect(200)).body.replies.items).toHaveLength(1);
    });

    it('no word of a member or a moderator is copied into the audit log', async () => {
      const rows = await t.prisma.auditLog.findMany({
        where: {
          entityType: 'BoardPost',
          createdAt: { gte: new Date(clock.now().getTime() - HOUR) },
        },
      });
      expect(rows.length).toBeGreaterThan(10);
      expect(JSON.stringify(rows)).not.toMatch(/\[(ข้อความ|หัวข้อกระทู้|เหตุผล|รายละเอียด|ชื่อที่แสดง)/);
    });

    it('a decision needs a reason unless it approves, the version that was read, and another person', async () => {
      const x = await post({ media: [video] }, 'other');
      expect((await decide(x.id, 'HIDE')).status).toBe(400);
      expect((await decide(x.id, 'REQUEST_CHANGES')).status).toBe(400);
      const stale = await t
        .http()
        .post(`/v1/admin/board/posts/${x.id}/decision`)
        .set(bearer(tok.moderator))
        .send({ decision: 'APPROVE', version: (await version(x.id)) + 1 });
      expect(stale.status).toBe(409);
      expect(await t.prisma.boardDecision.count({ where: { postId: x.id } })).toBe(0);
      expect((await decide(x.id, 'APPROVE')).status).toBe(200);
      expect((await decide(x.id, 'APPROVE', undefined, 'moderator2')).status).toBe(409);

      const own = await t.login(id.moderator);
      const y = await t
        .http()
        .post('/v1/board/threads')
        .set(bearer(own))
        .send(threadBody({ media: [video] }))
        .expect(201);
      const detail = await t
        .http()
        .get(`/v1/admin/board/posts/${y.body.id}`)
        .set(bearer(tok.moderator))
        .expect(200);
      expect(detail.body.canDecide).toBe(false);
      expect((await decide(y.body.id, 'APPROVE')).status).toBe(403);
      expect((await decide(y.body.id, 'APPROVE', undefined, 'moderator2')).status).toBe(200);
    });

    it('a decision on a page that is no longer true is refused: a colleague decided, or a report came in', async () => {
      type Seen = { version: number; seen: string; state: string };
      const open = async (postId: string, as: keyof typeof id = 'moderator') =>
        (await t.http().get(`/v1/admin/board/posts/${postId}`).set(bearer(tok[as])).expect(200))
          .body as Seen;
      /** Decides the way the page of /admin does: with what that page showed. */
      const press = (
        postId: string,
        as: keyof typeof id,
        page: Seen,
        decision: string,
        note?: string,
      ) =>
        t
          .http()
          .post(`/v1/admin/board/posts/${postId}/decision`)
          .set(bearer(tok[as]))
          .send({ decision, note, version: page.version, seen: page.seen });
      const openReports = (postId: string) =>
        t.prisma.boardReport.count({ where: { postId, closedAt: null } });

      // two moderators look at the same reported thread; the first hides it for now
      const x = await post({}, 'other');
      expect((await report(x.id, 'third')).status).toBe(200);
      const [first, second] = [await open(x.id), await open(x.id, 'moderator2')];
      expect(second.seen).toBe(first.seen);
      expect((await press(x.id, 'moderator', first, 'HIDE', '[เหตุผล]')).status).toBe(200);
      // the second still sees "shown, reported": their ซ่อน would now hide it for good and answer the report
      const late = await press(x.id, 'moderator2', second, 'HIDE', '[เหตุผล]');
      expect(late.status).toBe(409);
      expect(late.body.code).toBe('CONFLICT');
      expect(await t.prisma.boardDecision.count({ where: { postId: x.id } })).toBe(1);
      expect(await openReports(x.id)).toBe(1);
      // on the page as it is now, the same press is theirs to make
      const now = await open(x.id, 'moderator2');
      expect(now.state).toBe('TEMP_HIDDEN');
      expect(now.seen).not.toBe(second.seen);
      expect((await press(x.id, 'moderator2', now, 'HIDE', '[เหตุผล]')).status).toBe(200);
      expect(await openReports(x.id)).toBe(0);

      // a report that came in after the page was drawn is not answered unseen
      const y = await post({}, 'other');
      const before = await open(y.id);
      expect((await report(y.id, 'third')).status).toBe(200);
      expect((await press(y.id, 'moderator', before, 'APPROVE')).status).toBe(409);
      expect(await openReports(y.id)).toBe(1);
      expect((await press(y.id, 'moderator', await open(y.id), 'APPROVE')).status).toBe(200);
      expect(await openReports(y.id)).toBe(0);

      // and an approval a colleague gave in between is not undone by an older page
      const z = await post({ media: [video] }, 'other');
      const [mine1, mine2] = [await open(z.id), await open(z.id, 'moderator2')];
      expect((await press(z.id, 'moderator', mine1, 'APPROVE')).status).toBe(200);
      expect((await press(z.id, 'moderator2', mine2, 'REQUEST_CHANGES', '[เหตุผล]')).status).toBe(
        409,
      );
      expect((await thread(z.id).expect(200)).body.id).toBe(z.id);
    });

    it('a draft opens for its author and for nobody else, not even the moderators', async () => {
      const x = await post({ submit: false, room: null, title: '', consent: undefined });
      expect(x.status).toBe('DRAFT');
      for (const as of [undefined, 'other'] as const) await thread(x.id, as).expect(404);
      const own = await thread(x.id, 'author').expect(200);
      expect(own.body).toMatchObject({
        status: 'DRAFT',
        mine: true,
        room: null,
        title: '',
        sameRoom: [],
      });
      const mine = await t.http().get('/v1/me/board').set(bearer(tok.author)).expect(200);
      expect(mine.body.items.items.find((i: { id: string }) => i.id === x.id)).toMatchObject({
        status: 'DRAFT',
        open: true,
      });
      await t.http().get(`/v1/admin/board/posts/${x.id}`).set(bearer(tok.moderator)).expect(404);
      await t.http().get(`/v1/board/posts/${x.id}/edit`).set(bearer(tok.other)).expect(404);
      const sent = await t
        .http()
        .patch(`/v1/board/threads/${x.id}`)
        .set(bearer(tok.author))
        .send(threadBody())
        .expect(200);
      expect(sent.body.status).toBe('PUBLISHED');
      // once public it is no longer a form
      await t
        .http()
        .patch(`/v1/board/threads/${x.id}`)
        .set(bearer(tok.author))
        .send(threadBody())
        .expect(409);
    });

    it('sending needs the room, a title, a text and the consent boxes', async () => {
      for (const over of [
        { room: null },
        { title: ' ' },
        { body: '' },
        { consent: undefined },
        { consent: { ...CONSENT, rules: false } },
        { media: [video], consent: { ...CONSENT, ownMedia: false } },
      ])
        await t
          .http()
          .post('/v1/board/threads')
          .set(bearer(tok.author))
          .send(threadBody(over))
          .expect(400);
      const x = await post({ media: [video] });
      const row = await t.prisma.boardPost.findUniqueOrThrow({ where: { id: x.id } });
      expect(row).toMatchObject({
        consentVersion: 'v0-draft-2026-12',
        rulesAcceptedAt: expect.any(Date),
        mediaConsentAt: expect.any(Date),
      });
    });
  });

  describe('criterion 3: guests read, members write', () => {
    it.each(
      ROUTES.filter((r) => !PUBLIC_READS.includes(r.url)).map((r) => [r.method, r.url] as const),
    )('a guest gets 401 from %s %s', async (method, url) => {
      await t.http()[method](url).expect(401);
      // a session of the other kind does not help either
      const wrong = url.startsWith('/v1/admin') ? tok.author : tok.moderator;
      await t.http()[method](url).set(bearer(wrong)).expect(401);
    });
    it('the public reads work without a session', async () => {
      const x = await post();
      await t.http().get('/v1/board/config').expect(200);
      await t.http().get('/v1/board/threads').expect(200);
      await thread(x.id).expect(200);
      await t.http().get('/v1/board/reader').query({ path: newPath() }).expect(200);
    });
    it("the moderator role and the Verifier role do not open each other's doors", async () => {
      await t.http().get('/v1/admin/board/queue').set(bearer(tok.verifier)).expect(403);
      await t.http().get('/v1/admin/queues').set(bearer(tok.moderator)).expect(403);
      await t.http().get('/v1/admin/audit').set(bearer(tok.moderator)).expect(403);
      const me = await t.http().get('/v1/admin/me').set(bearer(tok.moderator)).expect(200);
      expect(me.body.roles).toEqual([{ role: 'BOARD_MODERATOR' }]);
      const login = await t.prisma.auditLog.findFirst({
        where: { action: 'admin.login', actorId: id.moderator },
      });
      expect(login?.actorKind).toBe('MODERATOR');
      // a fresh token: a revoked role closes the queue at once
      const gone = uid('gone');
      await t.prisma.user.create({
        data: { id: gone, displayName: gone, roles: { create: { role: 'BOARD_MODERATOR' } } },
      });
      const g = await t.adminLogin(gone);
      await t.http().get('/v1/admin/board/queue').set(bearer(g)).expect(200);
      await t.prisma.roleAssignment.updateMany({
        where: { userId: gone },
        data: { revokedAt: new Date() },
      });
      await t.http().get('/v1/admin/board/queue').set(bearer(g)).expect(403);
      await t.http().get('/v1/admin/me').set(bearer(g)).expect(403);
    });
    it('a monk writes like any member and carries no badge (owner decision 7)', async () => {
      const x = await post({}, 'monk');
      const { body } = await thread(x.id).expect(200);
      expect(body.author).toBe(id.monk);
      expect(JSON.stringify({ ...body, author: '' })).not.toMatch(
        /monk|position|role|badge|temple/i,
      );
    });
  });

  describe('criterion 4: tags and the reading room', () => {
    it('keeps a tag only while its label stands in the text, and filters the list by text', async () => {
      const a = newPath();
      const b = newPath();
      const x = await post({
        body: `[ข้อความ] @${tag(a, 1).label} [ข้อความ] @${tag(a, 2).label}`,
        tags: [tag(a, 2), tag(a, 1), tag(b, 3, '[ชื่อพระสูตรอื่น]')],
      });
      const seen = await thread(x.id).expect(200);
      expect((seen.body.tags as BoardTagInput[]).map((q) => [q.path, q.n, q.edition])).toEqual([
        [a, 1, 'main'],
        [a, 2, 'main'],
      ]);
      expect(await list(a)).toEqual([x.id]);
      expect(await list(b)).toEqual([]);
      const y = await post({ body: '[ข้อความ]' });
      await reply(y.id, { body: `@${tag(a, 1).label}`, tags: [tag(a, 1)] });
      // a reply's tag belongs to the reply: it brings the thread into neither list nor panel
      expect(await list(a)).toEqual([x.id]);
    });

    it('a label that only begins like another one does not count as standing in the text', async () => {
      const path = newPath();
      const x = await post({
        body: `[ข้อความ] @${tag(path, 12).label} [ข้อความ]`, // …๙/12 holds "…๙/1"
        tags: [tag(path, 1), tag(path, 12)],
      });
      const seen = await thread(x.id).expect(200);
      expect((seen.body.tags as BoardTagInput[]).map((q) => q.n)).toEqual([12]);
    });

    it('the panel follows decision 10 exactly as the domain rule says', async () => {
      const path = newPath();
      const now = clock.now().getTime();
      const at = (h: number | null) => (h === null ? null : new Date(now - h * HOUR));
      const cases: (ReaderCandidate & { publishedAt: Date })[] = [];
      for (const status of ['PUBLISHED', 'HIDDEN', 'PENDING_REVIEW', 'CHANGES_REQUESTED'] as const)
        for (const published of [47.9, 48, 100])
          for (const approved of [null, 1])
            for (const reported of [null, 5])
              cases.push({
                status,
                publishedAt: at(published)!,
                approvedAt: at(approved),
                reportedAt: at(reported),
              });
      const ids: string[] = [];
      for (const [i, c] of cases.entries()) {
        const p = await t.prisma.boardPost.create({
          data: {
            ...c,
            kind: 'THREAD',
            authorId: id.author,
            room: 'TEXT',
            title: `[หัวข้อกระทู้ ${i}]`,
            body: '[ข้อความ]',
            lastActivityAt: c.publishedAt,
            tags: { create: { ...tag(path), position: 0 } },
          },
        });
        ids.push(p.id);
      }
      const expected = ids.filter((_, i) => shownInReader(cases[i]!, clock.now(), 48));
      const r = await t.http().get('/v1/board/reader').query({ path }).expect(200);
      expect(r.body.total).toBe(expected.length);
      expect(expected.length).toBe(8);
      expect(r.body.readerDelayHours).toBe(48);
      const got = (r.body.items as { id: string }[]).map((x) => x.id);
      expect(got.sort()).toEqual([...expected].sort());
      // the queue tab "รอขึ้นห้องอ่าน" is the rest of the public ones
      for (const [i, c] of cases.entries()) {
        const row = c.status === 'PUBLISHED' && (await inQueue(ids[i]!, 'reader'));
        expect(!!row).toBe(c.status === 'PUBLISHED' && !expected.includes(ids[i]!));
      }
    });

    it('with no delay set, only an approved thread enters the panel', async () => {
      const path = newPath();
      const old = await t.prisma.boardPost.create({
        data: {
          kind: 'THREAD',
          status: 'PUBLISHED',
          authorId: id.author,
          room: 'TEXT',
          title: '[หัวข้อกระทู้]',
          body: '[ข้อความ]',
          publishedAt: new Date(0),
          lastActivityAt: new Date(0),
          tags: { create: tag(path) },
        },
      });
      const { BOARD_READER_DELAY_HOURS: _, ...noDelay } = BOARD_ENV;
      const s = await withEnv({ ...noDelay, BOARD_READER_DELAY_HOURS: '' }, () => createTestApp());
      const total = async () =>
        (await s.http().get('/v1/board/reader').query({ path }).expect(200)).body.total;
      expect(await total()).toBe(0);
      await decide(old.id, 'APPROVE');
      expect(await total()).toBe(1);
      await s.app.close();
    });

    it('a report takes a waiting thread off the clock until a moderator approves it', async () => {
      const path = newPath();
      const x = await post({ body: `@${tag(path).label}`, tags: [tag(path)] });
      const total = async () =>
        (await t.http().get('/v1/board/reader').query({ path }).expect(200)).body.total;
      expect(await total()).toBe(0);
      await later(49);
      expect(await total()).toBe(1);
      await report(x.id, 'other');
      expect(await total()).toBe(0);
      await thread(x.id).expect(200); // still public: a report hides nothing by itself
      await decide(x.id, 'APPROVE');
      expect(await total()).toBe(1);
    });
  });

  describe('criterion 5: no numbers of anumodana, no rank, no score', () => {
    it('the button is remembered for the member alone; nothing public changes with it', async () => {
      const path = newPath();
      const x = await post({ body: `@${tag(path).label}`, tags: [tag(path)] });
      const r = await reply(x.id);
      const snapshot = async () =>
        JSON.stringify([
          (await thread(x.id).expect(200)).body,
          (await t.http().get('/v1/board/threads').query({ sutta: path }).expect(200)).body,
          (await t.http().get('/v1/board/reader').query({ path }).expect(200)).body,
          (await mine('author', 'threads')).items.items.find((i: { id: string }) => i.id === x.id),
        ]);
      const before = await snapshot();
      const press = (postId: string, as: keyof typeof id, on = true) => {
        const url = `/v1/board/posts/${postId}/anumodana`;
        return (on ? t.http().post(url) : t.http().delete(url)).set(bearer(tok[as]));
      };
      for (const as of ['other', 'third', 'monk'] as const)
        expect((await press(x.id, as).expect(200)).body).toEqual({ on: true });
      await press(x.id, 'other').expect(200); // twice is once
      await press(r.id, 'third').expect(200);
      expect(await snapshot()).toBe(before);

      const own = (await thread(x.id, 'other').expect(200)).body;
      expect(own.anumodana).toBe(true);
      expect((await thread(x.id, 'author').expect(200)).body.anumodana).toBe(false);
      await press(x.id, 'author').expect(403); // not on one's own words
      await press(x.id, 'other', false).expect(200);
      expect((await thread(x.id, 'other').expect(200)).body.anumodana).toBe(false);

      // one notice however many pressed, without number or name
      const told = ((await mine('author')).notices.items as Record<string, unknown>[]).filter(
        (n) => n.kind === 'ANUMODANA' && n.threadId === x.id,
      );
      expect(told).toHaveLength(1);
      expect(told[0]).toMatchObject({ detail: null, title: '[หัวข้อกระทู้]' });
    });

    it('members who press at the same moment are all remembered, and the author is still told once', async () => {
      const x = await post();
      const url = `/v1/board/posts/${x.id}/anumodana`;
      const all = await Promise.all(
        (['other', 'third', 'monk'] as const).map((as) => t.http().post(url).set(bearer(tok[as]))),
      );
      expect(all.map((r) => r.status)).toEqual([200, 200, 200]);
      expect(await t.prisma.boardAnumodana.count({ where: { postId: x.id } })).toBe(3);
      expect(await t.prisma.boardNotice.count({ where: { postId: x.id, kind: 'ANUMODANA' } })).toBe(
        1,
      );
    });

    it("no answer has a key that counts or ranks people's approval", async () => {
      const x = await post();
      await reply(x.id);
      const answers = [
        await thread(x.id),
        await thread(x.id, 'other'),
        await t.http().get('/v1/board/threads'),
        await t.http().get('/v1/board/config'),
        await t.http().get('/v1/me/board').set(bearer(tok.author)),
        await t.http().get('/v1/me/board').query({ tab: 'notices' }).set(bearer(tok.author)),
        await t.http().get('/v1/admin/board/queue').set(bearer(tok.moderator)),
        await t.http().get(`/v1/admin/board/posts/${x.id}`).set(bearer(tok.moderator)),
      ];
      const walk = (v: unknown, key = ''): void => {
        if (Array.isArray(v)) return v.forEach((i) => walk(i, key));
        if (v && typeof v === 'object')
          return Object.entries(v).forEach(([k, i]) => {
            expect(k).not.toMatch(/like|vote|score|rank|streak|point|popular|view(s|ed)|reporter/i);
            if (/anumodana/i.test(k)) expect(typeof i).toBe('boolean');
            walk(i, k);
          });
        // no member id leaves the api either
        if (typeof v === 'string') expect([id.author, id.other]).not.toContain(v);
      };
      for (const a of answers) {
        expect(a.status).toBe(200);
        walk(a.body);
      }
    });

    it('lists are ordered by time only', async () => {
      const path = newPath();
      const make = async (n: number) => {
        await later(1);
        return (await post({ body: `@${tag(path, n).label}`, tags: [tag(path, n)] })).id;
      };
      const [a, b, c] = [await make(1), await make(2), await make(3)];
      expect(await list(path)).toEqual([c, b, a]);
      for (const as of ['other', 'third'] as const)
        await t.http().post(`/v1/board/posts/${a}/anumodana`).set(bearer(tok[as])).expect(200);
      expect(await list(path)).toEqual([c, b, a]);
      await later(1);
      const r = await reply(a);
      expect(await list(path)).toEqual([a, c, b]);
      const newest = await t
        .http()
        .get('/v1/board/threads')
        .query({ sutta: path, sort: 'new' })
        .expect(200);
      expect((newest.body.items as { id: string }[]).map((i) => i.id)).toEqual([c, b, a]);
      // the reply is gone: the thread goes back to its own place
      await t.http().delete(`/v1/board/posts/${r.id}`).set(bearer(tok.other)).expect(204);
      expect(await list(path)).toEqual([c, b, a]);
    });
  });

  describe('reports (owner decision 13)', () => {
    it('never hide by number, never name the reporter, and one member counts once', async () => {
      const x = await post();
      for (const [i, as] of (['other', 'third', 'monk', 'other'] as const).entries())
        await report(x.id, as, BOARD_REPORT_REASONS[i % 3]).then((r) => expect(r.status).toBe(200));
      expect(await t.prisma.boardReport.count({ where: { postId: x.id } })).toBe(3);
      await thread(x.id).expect(200);
      expect((await thread(x.id, 'other').expect(200)).body.reported).toBe(true);
      expect((await thread(x.id, 'author').expect(200)).body.reported).toBe(false);
      const notices = (await mine('author')).notices.items as { threadId: string }[];
      const detail = await t
        .http()
        .get(`/v1/admin/board/posts/${x.id}`)
        .set(bearer(tok.moderator))
        .expect(200);
      expect(detail.body.details).toHaveLength(3);
      const seen = [
        (await thread(x.id, 'author').expect(200)).body,
        notices.filter((n) => n.threadId === x.id),
        detail.body,
      ];
      const rows = (await audit(x.id)).filter((a) => a.action === 'board.report');
      expect(rows.map((a) => [a.actorKind, a.actorId])).toEqual(rows.map(() => ['SYSTEM', null]));
      for (const who of [id.other, id.third, id.monk])
        expect(JSON.stringify([seen, rows])).not.toContain(who);
      expect((await report(x.id, 'author')).status).toBe(403);
      expect((await report(x.id, 'other', 'BORING')).status).toBe(400);
      // answered: the queue is empty and the thread stays
      await decide(x.id, 'APPROVE');
      expect(await inQueue(x.id, 'reported')).toBeNull();
      await thread(x.id).expect(200);
    });
  });

  describe('own things (owner decisions 6, 11, 12)', () => {
    it('a member deletes own threads, replies and files; nobody else can', async () => {
      const x = await post({ media: [await image(), video] });
      const r = await reply(x.id).catch(() => null);
      expect(r).toBeNull(); // no replies while it waits
      await decide(x.id, 'APPROVE');
      const y = await reply(x.id);
      const [img] = (await thread(x.id).expect(200)).body.media as { id: string }[];
      for (const url of [`/v1/board/posts/${x.id}`, `/v1/board/media/${img!.id}`])
        await t.http().delete(url).set(bearer(tok.other)).expect(404);
      await t.http().delete(`/v1/board/media/${img!.id}`).set(bearer(tok.author)).expect(204);
      await t.http().get(`/v1/board/media/${img!.id}`).set(bearer(tok.author)).expect(404);
      expect((await thread(x.id).expect(200)).body.media).toHaveLength(1);
      await t.http().delete(`/v1/board/posts/${y.id}`).set(bearer(tok.other)).expect(204);
      expect((await thread(x.id).expect(200)).body.replies.items).toEqual([]);
      await t.http().delete(`/v1/board/posts/${x.id}`).set(bearer(tok.author)).expect(204);
      await thread(x.id).expect(404);
      await thread(x.id, 'author').expect(404);
      await t.http().delete(`/v1/board/posts/${x.id}`).set(bearer(tok.author)).expect(409);
      expect((await audit(x.id)).map((a) => a.action)).toEqual([
        'board.submit',
        'board.approve',
        'board.media.delete',
        'board.delete',
      ]);
    });

    it('taking the last file out of a waiting thread makes it a text thread: it shows', async () => {
      const x = await post({ media: [await image()] });
      const m = await t.prisma.boardMedia.findFirstOrThrow({ where: { postId: x.id } });
      await t.http().delete(`/v1/board/media/${m.id}`).set(bearer(tok.author)).expect(204);
      expect((await thread(x.id).expect(200)).body.status).toBe('PUBLISHED');
    });

    it('a thread that is off the site keeps its title from those who answered in it', async () => {
      const title = '[หัวข้อกระทู้ ที่ถูกซ่อน]';
      const x = await post({ title });
      const r = await reply(x.id);
      await t.http().post(`/v1/board/posts/${r.id}/anumodana`).set(bearer(tok.third)).expect(200);
      const answer = async () =>
        ((await mine('other', 'replies')).items.items as { id: string }[]).find(
          (i) => i.id === r.id,
        );
      const told = async () =>
        ((await mine('other')).notices.items as { kind: string; postKind: string }[]).find(
          (n) => n.kind === 'ANUMODANA' && n.postKind === 'REPLY',
        );
      expect(await answer()).toMatchObject({ title, open: true });
      expect(await told()).toMatchObject({ title, threadId: x.id });

      expect((await decide(x.id, 'HIDE', '[เหตุผล]')).status).toBe(200);
      expect(await answer()).toMatchObject({ title: '', open: false, excerpt: '[ข้อความ]' });
      expect(await told()).toMatchObject({ title: '', threadId: null });
      expect(JSON.stringify(await mine('other', 'replies'))).not.toContain(title);
      expect(JSON.stringify(await mine('other'))).not.toContain(title);
      // its author reads their own title, and it comes back with the thread
      const own = ((await mine('author', 'threads')).items.items as { id: string }[]).find(
        (i) => i.id === x.id,
      );
      expect(own).toMatchObject({ title, status: 'HIDDEN' });
      expect((await decide(x.id, 'APPROVE')).status).toBe(200);
      expect(await answer()).toMatchObject({ title, open: true });
    });

    it('saves are private and follow the thread', async () => {
      const x = await post();
      await t.http().post(`/v1/board/posts/${x.id}/save`).set(bearer(tok.other)).expect(200);
      const saved = async () =>
        (await mine('other', 'saved')).items.items.map((i: { id: string }) => i.id) as string[];
      expect(await saved()).toContain(x.id);
      expect((await thread(x.id, 'other').expect(200)).body.saved).toBe(true);
      await decide(x.id, 'HIDE', '[เหตุผล]');
      expect(await saved()).not.toContain(x.id);
      await decide(x.id, 'APPROVE');
      await t.http().delete(`/v1/board/posts/${x.id}/save`).set(bearer(tok.other)).expect(200);
      expect(await saved()).not.toContain(x.id);
    });

    it('LINE stays silent until the member turns it on, and then says no title, reason or name', async () => {
      const queued = () =>
        t.prisma.notificationOutbox.findMany({
          where: { userId: id.author, template: 'board.notice' },
          orderBy: { createdAt: 'asc' },
        });
      const x = await post({ media: [video] });
      await decide(x.id, 'REQUEST_CHANGES', '[เหตุผล]');
      expect(await queued()).toEqual([]);
      expect((await mine('author')).line).toEqual({ on: false, linked: true });
      await t
        .http()
        .patch('/v1/me/board/settings')
        .set(bearer(tok.author))
        .send({ line: true })
        .expect(200);
      expect((await mine('author')).line.on).toBe(true);
      await t
        .http()
        .patch(`/v1/board/threads/${x.id}`)
        .set(bearer(tok.author))
        .send(threadBody())
        .expect(200);
      await decide(x.id, 'APPROVE');
      await reply(x.id);
      await t.http().post(`/v1/board/posts/${x.id}/anumodana`).set(bearer(tok.other)).expect(200);
      const rows = await queued();
      expect(rows.map((r) => (r.payload as { kind: string }).kind)).toEqual(['APPROVED', 'REPLY']);
      expect(JSON.stringify(rows)).not.toMatch(/หัวข้อ|เหตุผล|ชื่อที่แสดง/);
      const notifier = t.app.get<FakeNotifier>(NOTIFIER);
      await t.app.get(OutboxService).deliver(500);
      const texts = notifier.sent.flatMap((m) =>
        m.kind === 'push' && m.to === `U${id.author}` ? [m.text] : [],
      );
      expect(texts).toEqual([
        expect.stringContaining('กระทู้ของคุณผ่านการตรวจและเผยแพร่แล้ว'),
        expect.stringContaining('มีคำตอบใหม่ในกระทู้ของคุณ'),
      ]);
      await t
        .http()
        .patch('/v1/me/board/settings')
        .set(bearer(tok.author))
        .send({ line: false })
        .expect(200);
      const log = await t.prisma.auditLog.findMany({
        where: { action: 'board.line', entityId: id.author },
        orderBy: { createdAt: 'asc' },
      });
      expect(log.map((l) => l.meta)).toEqual([
        { on: true, consentVersion: 'v0-draft-2026-12' },
        { on: false, consentVersion: 'v0-draft-2026-12' },
      ]);
    });

    it('notices: unread number, mark all as read, gone with a deleted thread', async () => {
      const x = await post();
      const r = await reply(x.id);
      const unread = async () => (await mine('author')).counts.notices as number;
      const n = await unread();
      expect(n).toBeGreaterThan(0);
      expect((await mine('author')).notices.items[0]).toMatchObject({
        kind: 'REPLY',
        threadId: x.id,
        detail: `[ชื่อที่แสดง ${id.other}]`,
      });
      await t.http().delete(`/v1/board/posts/${r.id}`).set(bearer(tok.other)).expect(204);
      expect(await unread()).toBe(n - 1);
      await reply(x.id, {}, 'author'); // one's own reply is no news
      expect(await unread()).toBe(n - 1);
      await t.http().post('/v1/me/board/notices/read').set(bearer(tok.author)).expect(200);
      expect(await unread()).toBe(0);
      expect((await mine('author')).notices.total).toBeGreaterThan(0);
    });
  });

  describe('files and links', () => {
    it('the form knows the limits the owner set', async () => {
      const r = await t.http().get('/v1/board/config').expect(200);
      expect(r.body).toEqual({
        image: { maxCount: 2, maxMb: 1 },
        audio: { maxMinutes: 1, maxMb: 1 },
        videoHosts: ['video.example.com'],
        readerDelayHours: 48,
      });
    });
    it('refuses what is over a limit or not what it says it is', async () => {
      const big = Buffer.concat([png, Buffer.alloc(1024 * 1024)]);
      expect((await upload('IMAGE', big, 'a.png')).body.message).toBe('ไฟล์ใหญ่เกิน 1 MB');
      expect((await upload('AUDIO', wavFile(61), 'a.wav')).body.message).toBe('เสียงยาวเกิน 1 นาที');
      expect((await upload('AUDIO', wavFile(60), 'a.wav')).status).toBe(201);
      expect((await upload('IMAGE', wavFile(1), 'a.png')).status).toBe(400);
      expect((await upload('AUDIO', png, 'a.mp3')).status).toBe(400);
      expect((await upload('AUDIO', mp4File(['soun', 'vide'], 1, 1), 'a.m4a')).status).toBe(400);
      expect((await upload('VIDEO' as never, png, 'a.mp4')).status).toBe(400);
      const three = [await image(), await image(), await image()];
      const r = await t
        .http()
        .post('/v1/board/threads')
        .set(bearer(tok.author))
        .send(threadBody({ media: three }));
      expect([r.status, r.body.message]).toEqual([400, 'แนบรูปได้ไม่เกิน 2 รูป']);
    });
    it('one member cannot fill the bucket: files have a number in any 24 hours', async () => {
      const flood = uid('flood');
      await t.prisma.user.create({
        data: { id: flood, displayName: '[ชื่อที่แสดง]', lineUserId: `U${flood}` },
      });
      const token = await t.login(flood);
      const send = () =>
        t
          .http()
          .post('/v1/board/media')
          .set(bearer(token))
          .field('kind', 'IMAGE')
          .attach('file', png, 'a.png');
      // attached, taken out again or never used: all were sent
      const files = Array.from({ length: FILES_PER_DAY - 1 }, (_, i) => `${flood}-${i}`);
      await t.prisma.document.createMany({
        data: files.map((file) => ({
          id: file,
          bucket: 'PRIVATE' as const,
          key: `test/${file}`,
          purpose: 'BOARD_IMAGE' as const,
          sensitivity: 'NORMAL' as const,
          mimeType: 'image/png',
          sizeBytes: 1,
          sha256: 'x',
          ownerId: flood,
        })),
      });
      await t.prisma.boardMedia.createMany({
        data: files.map((documentId, i) => ({
          kind: 'IMAGE' as const,
          documentId,
          ownerId: flood,
          createdAt: clock.now(),
          deletedAt: i % 2 ? clock.now() : null,
        })),
      });
      // links to a video are no files
      await t.prisma.boardMedia.createMany({
        data: Array.from({ length: 5 }, () => ({
          kind: 'VIDEO_LINK' as const,
          ownerId: flood,
          url: video.url,
          host: 'video.example.com',
          createdAt: clock.now(),
        })),
      });
      await send().expect(201);
      const r = await send().expect(400);
      expect(r.body.message).toMatch(/24 ชั่วโมง/);
      // the one that was let in was kept, the refused one was not
      expect(await t.prisma.document.count({ where: { ownerId: flood } })).toBe(FILES_PER_DAY);
      // nobody else is held back by it
      await upload('IMAGE', png, 'a.png', 'other').expect(201);
      // and a day later the member sends again
      await t.prisma.boardMedia.updateMany({
        where: { ownerId: flood },
        data: { createdAt: new Date(clock.now().getTime() - 25 * HOUR) },
      });
      await send().expect(201);
    });

    it('a member attaches own files only', async () => {
      const theirs = await image('other');
      await t
        .http()
        .post('/v1/board/threads')
        .set(bearer(tok.author))
        .send(threadBody({ media: [theirs] }))
        .expect(400);
      // and a file in one post cannot be moved into another
      const mineImg = await image();
      await post({ media: [mineImg] });
      await t
        .http()
        .post('/v1/board/threads')
        .set(bearer(tok.author))
        .send(threadBody({ media: [mineImg] }))
        .expect(400);
    });
    it('a video is an https link to a site on the list', async () => {
      for (const url of ['http://video.example.com/1', 'https://elsewhere.test/1', 'javascript:x'])
        await t
          .http()
          .post('/v1/board/threads')
          .set(bearer(tok.author))
          .send(threadBody({ media: [{ ...video, url }] }))
          .expect(400);
    });
    it('sound answers range requests (Safari needs them)', async () => {
      const r = await upload('AUDIO', wavFile(2), 'a.wav').expect(201);
      const url = `/v1/board/media/${r.body.id}`;
      const get = (range?: string) =>
        t
          .http()
          .get(url)
          .set({ ...bearer(tok.author), ...(range && { range }) })
          .buffer(true)
          .parse((res, cb) => {
            const parts: Buffer[] = [];
            res.on('data', (c: Buffer) => parts.push(c));
            res.on('end', () => cb(null, Buffer.concat(parts)));
          });
      const whole = await get().expect(200);
      expect(whole.headers).toMatchObject({
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
      });
      expect((whole.body as Buffer).equals(wavFile(2))).toBe(true);
      const part = await get('bytes=0-1').expect(206);
      expect(part.headers['content-range']).toBe(`bytes 0-1/${wavFile(2).length}`);
      expect((part.body as Buffer).toString()).toBe('RI');
      expect((await get('bytes=-4').expect(206)).body).toHaveLength(4);
      await get('bytes=99999999-').expect(416);
    });

    // MO-11-26 (PO 2026-12-25). The cleaner itself is tested format by format in audio-clean.spec.ts; here: every kind
    // of file the board takes goes through it on its way into the bucket.
    it.each<[string, AudioType, number | null]>([
      ['tagged.wav', 'audio/wav', 1],
      ['tagged.mp3', 'audio/mpeg', 1],
      ['tagged-opus.ogg', 'audio/ogg', 1],
      ['tagged-vorbis.ogg', 'audio/ogg', 1],
      ['tagged-opus.webm', 'audio/webm', 1],
      ['tagged-vorbis.webm', 'audio/webm', 1],
      ['tagged-live.webm', 'audio/webm', 1],
      ['tagged.m4a', 'audio/mp4', 1],
      ['tagged-faststart.m4a', 'audio/mp4', 1],
      // a recording in pieces does not say how long it is
      ['tagged-frag.m4a', 'audio/mp4', null],
      ['tagged-keys.m4a', 'audio/mp4', 1],
      ['tagged-qt.m4a', 'audio/mp4', 1],
    ])('%s is kept without what the file says about itself', async (name, type, seconds) => {
      const raw = taggedSound(name);
      expect(raw.includes(SOUND_TITLE)).toBe(true);
      const r = await upload('AUDIO', raw, name).expect(201);
      // under a second of sound, shown as 1
      expect(r.body.durationSec).toBe(seconds);
      const file = await kept(r.body.id as string);
      expect(file.type).toBe(type);
      expect(SOUND_WORDS.filter((w) => file.body.includes(w))).toEqual([]);
      expect(file.body.equals(cleanAudio(raw, type))).toBe(true);
    });
    it('a sound file that cannot be cleaned is refused with the reason, and nothing of it is kept', async () => {
      const raw = taggedSound('tagged-opus.ogg');
      const count = () =>
        Promise.all([
          t.prisma.document.count({ where: { ownerId: id.author } }),
          t.prisma.boardMedia.count({ where: { ownerId: id.author } }),
        ]);
      const before = await count();
      // two recordings in one file; a file that stops in the middle of a page
      for (const broken of [Buffer.concat([raw, raw]), raw.subarray(0, raw.length - 3)]) {
        const r = await upload('AUDIO', broken, 'a.ogg').expect(400);
        expect(r.body.message).toBe(
          'รับไฟล์เสียงนี้ไม่ได้ เพราะลบข้อมูลกำกับในไฟล์ (เช่น ชื่อเรื่อง สถานที่ อุปกรณ์) ไม่สำเร็จ กรุณาอัดใหม่หรือใช้ไฟล์อื่น',
        );
      }
      expect(await count()).toEqual(before);
    });
  });

  describe('account (MO-2-1)', () => {
    it("the data export has the member's own words; deleting the account takes them off the site", async () => {
      const gone = uid('leaver');
      await t.prisma.user.create({
        data: { id: gone, displayName: '[ชื่อที่แสดง]', lineUserId: `U${gone}` },
      });
      const g = await t.login(gone);
      const none = await t.http().get('/v1/me/data-export').set(bearer(g)).expect(200);
      expect(none.body).not.toHaveProperty('board');
      const x = await t
        .http()
        .post('/v1/board/threads')
        .set(bearer(g))
        .send(threadBody())
        .expect(201);
      const other = await post();
      await t
        .http()
        .post(`/v1/board/threads/${other.id}/replies`)
        .set(bearer(g))
        .send({ body: '[ข้อความ]' })
        .expect(201);
      await t.http().post(`/v1/board/posts/${other.id}/save`).set(bearer(g)).expect(200);
      const data = await t.http().get('/v1/me/data-export').set(bearer(g)).expect(200);
      expect(data.body.board.posts).toHaveLength(2);
      expect(data.body.board.saved).toHaveLength(1);
      await t.http().post('/v1/me/delete').set(bearer(g)).send({ confirm: 'ลบบัญชี' }).expect(200);
      await thread(x.body.id).expect(404);
      expect((await thread(other.id).expect(200)).body.replies.items).toEqual([]);
      expect(await t.prisma.boardSave.count({ where: { userId: gone } })).toBe(0);
    });
  });
});

import { CONSENT_KINDS, CONSENT_VERSION } from '@matchima/shared';
import { FakeNotifier, NOTIFIER } from '../src/modules/notifications/notifier';
import { OutboxService } from '../src/modules/notifications/outbox.service';
import { createTestApp, type TestApp } from './app';
import { makeWorld } from './factory';

/** Work order step 8: member rich menu is linked at sign-up; sangha members keep the sangha menu. Fake LINE only. */
let t: TestApp;
let outbox: OutboxService;
let fake: FakeNotifier;
beforeAll(async () => {
  t = await createTestApp();
  outbox = t.app.get(OutboxService);
  fake = t.app.get(NOTIFIER);
});
afterAll(() => t.app.close());
const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });
const consent = (tok: string) =>
  t
    .http()
    .post('/v1/me/consents')
    .set(bearer(tok))
    .send({ version: CONSENT_VERSION, accepted: [...CONSENT_KINDS] })
    .expect(200);
const lineId = async (userId: string) =>
  (await t.prisma.user.findUniqueOrThrow({ where: { id: userId } })).lineUserId!;

describe('member rich menu (work order step 8)', () => {
  it('finishing sign-up links the member menu once', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    const before = fake.sent.length;
    await consent(tok);
    await consent(tok); // same version again: nothing new
    await outbox.deliver();
    const to = await lineId(w.donor);
    const mine = fake.sent.slice(before).filter((s) => s.to === to);
    expect(mine).toEqual([{ kind: 'richmenu', to, richMenuId: 'fake-member-menu' }]);
  });

  it('a monk or temple member keeps the sangha menu', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.monk);
    const before = fake.sent.length;
    await consent(tok);
    await outbox.deliver();
    const to = await lineId(w.monk);
    expect(fake.sent.slice(before).filter((s) => s.to === to && s.kind === 'richmenu')).toEqual([]);
  });
});

import { DEFAULT_POLICY } from '@matchima/shared';
import { FakeNotifier, LineNotifier, PermanentNotifyError, retryUuid } from './notifier';
import { backoffMs, MAX_ATTEMPTS } from './outbox.service';
import { render, SANGHA_TEMPLATES, type NotificationPayload } from './templates';

const links = { web: 'https://example.test', liff: 'https://liff.example.test' };
const base = { needId: 'n1', title: 'ค่าไฟฟ้าเดือนพฤศจิกายน' };
const ALL: NotificationPayload[] = [
  { template: 'need.approved', ...base },
  { template: 'need.changes_requested', ...base, note: 'แนบใบแจ้งหนี้' },
  { template: 'need.rejected', ...base, note: null },
  { template: 'need.endorse_request', ...base },
  { template: 'donation.confirmed', ...base, amountSatang: 30_050, receiverName: 'วัดป่าสันติธรรม' },
  { template: 'slip.rejected', ...base },
  { template: 'need.funded.sangha', ...base, proofDays: 30, material: true },
  { template: 'need.funded.donor', ...base, proofDays: 30 },
  {
    template: 'need.expired.sangha',
    ...base,
    raisedSatang: 100_000,
    targetSatang: 320_000,
    proofDays: 30,
  },
  {
    template: 'need.expired.sangha',
    ...base,
    raisedSatang: 0,
    targetSatang: 320_000,
    proofDays: 30,
  },
  { template: 'proof.due', ...base, daysLeft: 7 },
  { template: 'proof.overdue', ...base },
  { template: 'proof.changes_requested', ...base, note: 'ใบเสร็จไม่ชัด' },
  { template: 'need.closed.donor', ...base },
  { template: 'need.closed.sangha', ...base },
  { template: 'identity.approved', templeName: 'วัดป่าสันติธรรม' },
  { template: 'board.notice', kind: 'APPROVED', post: 'THREAD', temporary: false },
  { template: 'board.notice', kind: 'CHANGES_REQUESTED', post: 'REPLY', temporary: false },
  { template: 'board.notice', kind: 'HIDDEN', post: 'THREAD', temporary: true },
  { template: 'board.notice', kind: 'REPLY', post: 'THREAD', temporary: false },
  { template: 'live.opened', roomId: 'room-1', title: '[หัวข้อห้อง]' },
  {
    template: 'live.cancelled',
    roomId: 'room-1',
    title: '[หัวข้อห้อง]',
    startsAt: '2026-12-26T12:30:00.000Z',
  },
];

describe('LINE templates (Thai, wording rules)', () => {
  it.each(ALL.map((p) => [p.template, p] as const))(
    '%s renders plain Thai text with a link where useful',
    (_, p) => {
      const text = render(p, links)!;
      expect(text.length).toBeGreaterThan(10);
      expect(text.length).toBeLessThan(5000); // LINE text limit
      expect(text).not.toMatch(/undefined|null|NaN|\[object/);
      expect(text).toMatch(/[ก-๙]/);
    },
  );

  it('messages to monks/abbots/stewards never ask for money (Vinaya)', () => {
    for (const p of ALL.filter((x) => SANGHA_TEMPLATES.includes(x.template))) {
      const text = render(p, links)!;
      expect(text).not.toMatch(/ขอเงิน|ขอบริจาค|โอนเงินให้พระ|รับเงิน/);
    }
  });

  it('no message claims tax deduction (C7 is shown only on the Need page)', () => {
    for (const p of ALL) expect(render(p, links)!).not.toMatch(/ลดหย่อน|e-Donation/);
  });

  it('donor confirmation thanks with อนุโมทนาบุญ and says money went to the receiver, not the platform (C5)', () => {
    const t = render(ALL[4]!, links)!;
    expect(t).toContain('อนุโมทนาบุญ');
    expect(t).toContain('300.50 บาท');
    expect(t).toContain('เข้าบัญชี วัดป่าสันติธรรม โดยตรง');
  });

  it('funded message to the temple asks for the delivery photo only for MATERIAL', () => {
    expect(
      render({ template: 'need.funded.sangha', ...base, proofDays: 30, material: true }, links),
    ).toContain('รูปการส่งมอบ');
    expect(
      render({ template: 'need.funded.sangha', ...base, proofDays: 30, material: false }, links),
    ).not.toContain('รูปการส่งมอบ');
  });

  it('board messages are a fixed sentence and a link to /me/board: no title, reason or name', () => {
    expect(
      render({ template: 'board.notice', kind: 'HIDDEN', post: 'REPLY', temporary: true }, links),
    ).toBe(
      'ลานสนทนา: คำตอบของคุณถูกซ่อนระหว่างตรวจสอบ\nเปิดดู: https://example.test/me/board?tab=notices',
    );
  });

  it('a live room message names the room and links to it, nothing else', () => {
    expect(render({ template: 'live.opened', roomId: 'room-1', title: '[หัวข้อห้อง]' }, links)).toBe(
      'ห้องสนทนาสดที่คุณขอให้เตือนเปิดแล้ว “[หัวข้อห้อง]”\nเข้าฟัง: https://example.test/pativedha/live/room-1',
    );
  });

  // PO 2026-12-25 (MO-13-7): the sentence is theirs, word for word; the time is that of Thailand
  it('a cancelled room is told in the one sentence the PO set, with no link', () => {
    const text = render(
      {
        template: 'live.cancelled',
        roomId: 'room-1',
        title: '[หัวข้อห้อง]',
        startsAt: '2026-12-26T12:30:00.000Z',
      },
      links,
    );
    expect(text).toBe('ห้อง [หัวข้อห้อง] ที่กำหนดไว้ ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. ถูกยกเลิก');
    expect(text).not.toMatch(/https?:|room-1/);
  });

  it('rich menu link is not a text message', () => {
    expect(render({ template: 'richmenu.sangha' }, links)).toBeNull();
  });

  it('reminder days default to 23/27/30 → 7 days left, 3 days left, overdue', () => {
    expect(DEFAULT_POLICY.proofReminderDays.map((d) => DEFAULT_POLICY.proofDueDays - d)).toEqual([
      7, 3, 0,
    ]);
  });
});

describe('outbox delivery helpers', () => {
  it('backoff doubles from 1 minute and is capped at 6 hours', () => {
    expect(backoffMs(1)).toBe(60_000);
    expect(backoffMs(2)).toBe(120_000);
    expect(backoffMs(4)).toBe(480_000);
    expect(backoffMs(MAX_ATTEMPTS + 20)).toBe(6 * 3600_000);
  });

  it('LINE retry key is a stable UUID per outbox row', () => {
    expect(retryUuid('row-1')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(retryUuid('row-1')).toBe(retryUuid('row-1'));
    expect(retryUuid('row-1')).not.toBe(retryUuid('row-2'));
  });

  it('fake notifier delivers a retry key once', async () => {
    const f = new FakeNotifier();
    await f.push('U1', 'a', 'k');
    await f.push('U1', 'a', 'k');
    expect(f.messagesTo('U1')).toEqual(['a']);
  });

  it('LINE notifier: retry key header; 409 = already delivered; 5xx/429 retry; other 4xx permanent', async () => {
    const calls: RequestInit[] = [];
    const reply = (status: number) => async (_: unknown, init?: RequestInit) => {
      calls.push(init!);
      return new Response(null, { status });
    };
    await new LineNotifier('tok', reply(200) as typeof fetch).push('U1', 'hi', 'key-1');
    expect((calls[0]!.headers as Record<string, string>)['x-line-retry-key']).toBe('key-1');
    expect((calls[0]!.headers as Record<string, string>).authorization).toBe('Bearer tok');
    await expect(
      new LineNotifier('tok', reply(409) as typeof fetch).push('U1', 'hi', 'k'),
    ).resolves.toBeUndefined();
    await expect(
      new LineNotifier('tok', reply(500) as typeof fetch).push('U1', 'hi', 'k'),
    ).rejects.not.toBeInstanceOf(PermanentNotifyError);
    await expect(
      new LineNotifier('tok', reply(429) as typeof fetch).push('U1', 'hi', 'k'),
    ).rejects.not.toBeInstanceOf(PermanentNotifyError);
    await expect(
      new LineNotifier('tok', reply(400) as typeof fetch).push('U1', 'hi', 'k'),
    ).rejects.toBeInstanceOf(PermanentNotifyError);
  });
});

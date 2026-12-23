import type { SanghaTempleProfile } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, LiffFrame, Notice } from '@/components/liff/frame';
import { EndorseForm } from '@/components/liff/endorse-form';
import { LiffLogin } from '@/components/liff/liff-login';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht, thaiDate } from '@/lib/format';
import { activeMembership, liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.endorse.title };
export const dynamic = 'force-dynamic';

type QueueItem = {
  id: string;
  title: string;
  reason: string;
  type: string;
  targetSatang: number;
  deadline: string;
  createdBy: { displayName: string };
};

/** UI-T3-Endorse: the abbot's queue, then one Need at a time. */
export default async function EndorsePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const t = th.liff.endorse;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title={t.title}>
        <LiffLogin />
      </LiffFrame>
    );
  const m = me.memberships.find((x) => x.active && x.position === 'ABBOT') ?? null;
  if (!m) redirect(activeMembership(me) ? '/liff/temple' : '/liff/verify');
  const [queue, profile] = await Promise.all([
    api<QueueItem[]>(`/sangha/temples/${m.templeId}/endorsements`, { auth: true }),
    api<SanghaTempleProfile>(`/temples/${m.templeId}/profile`, { auth: true }),
  ]);
  const id = (await searchParams).id;
  const n = id ? queue.find((q) => q.id === id) : queue.length === 1 ? queue[0] : undefined;

  if (!n)
    return (
      <LiffFrame title={t.queue} back="/liff/temple">
        {queue.length === 0 && <Notice>{t.empty}</Notice>}
        {queue.map((q) => (
          <Link
            key={q.id}
            href={`/liff/temple/endorse?id=${q.id}`}
            className="text-ink no-underline hover:text-ink"
          >
            <Card>
              <b>{q.title}</b>
              <span className="text-[14px] text-ink-muted">
                {q.createdBy.displayName} ·{' '}
                {q.type === 'SERVICE' ? 'บริการ' : `${baht(q.targetSatang)} บาท`}
              </span>
            </Card>
          </Link>
        ))}
      </LiffFrame>
    );

  return (
    <LiffFrame
      title={t.title}
      back="/liff/temple/endorse"
      className="gap-[18px] px-[18px] pt-6 text-[18px]"
    >
      <span className="text-[15px] text-ink-muted">{t.asks(n.createdBy.displayName)}</span>
      <h2 className="text-[28px] font-semibold leading-[1.4]">{n.title}</h2>
      <div className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-[18px] text-[18px]">
        <div className="flex justify-between gap-3">
          <span className="text-ink-muted">{t.amount}</span>
          <b>{n.type === 'SERVICE' ? 'บริการ (ไม่รับปัจจัย)' : `${baht(n.targetSatang)} บาท`}</b>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-ink-muted">{t.deadline}</span>
          <b>{thaiDate(n.deadline)}</b>
        </div>
        {profile.receiver && n.type !== 'SERVICE' && (
          <div className="flex justify-between gap-3">
            <span className="shrink-0 text-ink-muted">{t.account[0]}</span>
            <b className="text-right">{t.account[1](profile.receiver.accountName)}</b>
          </div>
        )}
        <p className="m-0 whitespace-pre-line border-t border-line pt-3 leading-[1.75]">
          {n.reason}
        </p>
      </div>
      <EndorseForm needId={n.id} />
    </LiffFrame>
  );
}

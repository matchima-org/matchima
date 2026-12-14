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
    <LiffFrame title={t.title} back="/liff/temple/endorse">
      <span className="text-[14px] text-ink-muted">{t.asks(n.createdBy.displayName)}</span>
      <h2 className="text-[24px]">{n.title}</h2>
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-[14px]">
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[13px] text-ink-muted">{t.amount}</dt>
            <dd className="font-semibold">
              {n.type === 'SERVICE' ? 'บริการ (ไม่รับปัจจัย)' : `${baht(n.targetSatang)} บาท`}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-muted">{t.deadline}</dt>
            <dd className="font-semibold">{thaiDate(n.deadline)}</dd>
          </div>
          {profile.receiver && n.type !== 'SERVICE' && (
            <div className="col-span-2">
              <dt className="text-[13px] text-ink-muted">{th.liff.newNeed.account}</dt>
              <dd className="text-[14px]">{t.account(profile.receiver.accountName)}</dd>
            </div>
          )}
        </dl>
        <p className="whitespace-pre-line border-t border-line pt-3 text-[15px]">{n.reason}</p>
      </div>
      <EndorseForm needId={n.id} />
    </LiffFrame>
  );
}

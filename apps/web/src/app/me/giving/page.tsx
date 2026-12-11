import {
  DEFAULT_POLICY,
  SLIP_STATUS_LABEL,
  needStatusBadge,
  type BadgeTone,
  type MyGivingItem,
  type MyGivingView,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shell } from '@/components/site/shell';
import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { th } from '@/i18n/th';
import { api, ApiError } from '@/lib/api';
import { baht, thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.mine.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

type Tab = 'all' | 'waiting' | 'closed';

/** What the donor sees: slip state until confirmed, then the Need's state (proof!). */
function badgeFor(i: MyGivingItem): { label: string; tone: BadgeTone } {
  if (i.slipStatus !== 'CONFIRMED')
    return {
      label: SLIP_STATUS_LABEL[i.slipStatus],
      tone: i.slipStatus === 'REJECTED' ? 'overdue' : 'neutral',
    };
  const b = needStatusBadge(i.needStatus, { proofOverdue: i.proofOverdue });
  return i.needStatus === 'FUNDED' && !i.proofOverdue ? { ...b, tone: 'open' } : b;
}

/** UI-M-MyGiving (centred, max 720px on wide screens). */
export default async function MyGiving({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: raw } = await searchParams;
  const tab: Tab = raw === 'waiting' || raw === 'closed' ? raw : 'all';
  let data: MyGivingView;
  try {
    data = await api<MyGivingView>('/me/giving', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      redirect(`/login?next=${encodeURIComponent('/me/giving')}`);
    throw e;
  }
  const items = data.items.filter((i) =>
    tab === 'closed'
      ? i.needStatus === 'CLOSED'
      : tab === 'waiting'
        ? i.slipStatus === 'CONFIRMED' && ['FUNDED', 'FULFILLED', 'EXPIRED'].includes(i.needStatus)
        : true,
  );

  return (
    <Shell narrow="tablet" next="/me/giving">
      <div className="flex flex-col gap-[14px] p-4 lg:py-8">
        <h1 className="text-[24px] lg:text-[32px]">{th.mine.title}</h1>
        <div className="grid grid-cols-2 gap-3 rounded-[18px] bg-brand-maroon p-[18px] text-brand-cream">
          <div>
            <span className="text-[13px]">{th.mine.year}</span>
            <div className="text-[24px] font-semibold text-ground">
              {baht(data.yearTotalSatang)} บาท
            </div>
          </div>
          <div>
            <span className="text-[13px]">{th.mine.delivered}</span>
            <div className="text-[24px] font-semibold text-ground">
              {data.delivered}/{data.total}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(th.mine.tabs) as Tab[]).map((k) => (
            <Chip
              key={k}
              href={k === 'all' ? '/me/giving' : `/me/giving?tab=${k}`}
              active={tab === k}
            >
              {th.mine.tabs[k]}
            </Chip>
          ))}
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface p-6 text-center">
            <span className="text-ink-muted">{th.mine.empty}</span>
            <Link href="/giving/needs" className="font-semibold">
              {th.mine.browse}
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-[14px]">
            {items.map((i) => {
              const b = badgeFor(i);
              return (
                <li
                  key={i.slipId}
                  className="flex flex-col gap-[6px] rounded-lg border border-line bg-surface p-[14px]"
                >
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-ink-muted">{thaiDate(i.at)}</span>
                    <Badge tone={b.tone}>{b.label}</Badge>
                  </div>
                  <b className="text-[16px]">
                    <Link
                      href={`/giving/needs/${i.needId}`}
                      className="text-ink no-underline hover:underline"
                    >
                      {i.needTitle}
                    </Link>{' '}
                    · {i.templeName}
                  </b>
                  <span className="text-[14px] text-ink-muted">
                    {baht(i.amountSatang)} บาท
                    {i.needStatus === 'FUNDED' && i.slipStatus === 'CONFIRMED' && !i.proofOverdue
                      ? ` · ${th.mine.waitingNote(DEFAULT_POLICY.proofDueDays)}`
                      : ''}
                  </span>
                  {i.needStatus === 'CLOSED' && (
                    <Link href={`/giving/needs/${i.needId}`} className="text-[14px] font-semibold">
                      {th.mine.report}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <span className="text-center text-[13px] text-ink-muted">{th.mine.footnote}</span>
      </div>
    </Shell>
  );
}

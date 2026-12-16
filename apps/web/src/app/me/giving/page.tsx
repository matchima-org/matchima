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
import { MeTabs } from '@/components/account/me-tabs';
import { ProofThumbs } from '@/components/need/proof-thumbs';
import { Shell } from '@/components/site/shell';
import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { th } from '@/i18n/th';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { baht, thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.mine.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

type Tab = 'all' | 'checking' | 'waiting' | 'closed';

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

/** MC-MyGiving (desktop: stat cards + table) · UI-M-MyGiving (mobile: cards). Under the ของฉัน tabs. */
export default async function MyGiving({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: raw } = await searchParams;
  const tab: Tab = raw === 'checking' || raw === 'waiting' || raw === 'closed' ? raw : 'all';
  let data: MyGivingView;
  try {
    data = await api<MyGivingView>('/me/giving', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      redirect(`/login?next=${encodeURIComponent('/me/giving')}`);
    throw e;
  }
  const waiting = (i: MyGivingItem) =>
    i.slipStatus === 'CONFIRMED' && ['FUNDED', 'FULFILLED', 'EXPIRED'].includes(i.needStatus);
  const items = data.items.filter((i) =>
    tab === 'closed'
      ? i.needStatus === 'CLOSED'
      : tab === 'waiting'
        ? waiting(i)
        : tab === 'checking'
          ? i.slipStatus !== 'CONFIRMED' && i.slipStatus !== 'REJECTED'
          : true,
  );
  const note = (i: MyGivingItem) =>
    i.needStatus === 'CLOSED' ? (
      <Link href={`/giving/needs/${i.needId}`} className="text-[14px] font-semibold">
        {th.mine.report}
      </Link>
    ) : i.needStatus === 'FUNDED' && i.slipStatus === 'CONFIRMED' && !i.proofOverdue ? (
      <span className="text-[14px] text-ink-muted">
        {th.mine.waitingNote(DEFAULT_POLICY.proofDueDays)}
      </span>
    ) : null;
  const stats: [string, string][] = [
    [th.mine.year, `${baht(data.yearTotalSatang)} บาท`],
    [th.mine.delivered, `${data.delivered}/${data.total} รายการ`],
    [th.mine.waitingProof, `${data.items.filter(waiting).length} รายการ`],
  ];

  return (
    <Shell next="/me/giving">
      <div className="wrap max-md:px-4 flex flex-col gap-5 py-6 lg:py-10">
        <h1 className="text-[26px] leading-[1.35] lg:text-[32px]">{th.mine.me}</h1>
        <MeTabs />
        <div className="grid grid-cols-2 gap-3 max-md:rounded-lg max-md:bg-maroon-deep max-md:p-4 max-md:text-brand-cream md:grid-cols-3 md:gap-4">
          {stats.map(([label, value], n) => (
            <div
              key={label}
              className={cn(
                'flex flex-col gap-1 md:rounded-lg md:border md:border-line md:bg-surface md:p-5',
                n === 2 &&
                  'col-span-2 max-md:border-t max-md:border-brand-cream/20 max-md:pt-3 md:col-span-1',
              )}
            >
              <span className="text-[13px] text-brand-cream/80 md:text-ink-muted">{label}</span>
              <span className="text-[20px] font-semibold md:text-[28px]">{value}</span>
            </div>
          ))}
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
          <>
            <div className="hidden overflow-x-auto rounded-lg border border-line bg-surface md:block">
              <table className="w-full border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-[14px]">
                    {th.mine.cols.map((c) => (
                      <th key={c} scope="col" className="px-4 py-3 font-semibold">
                        {c}
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-3">
                      <span className="sr-only">{th.mine.more}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const b = badgeFor(i);
                    return (
                      <tr key={i.slipId} className="border-b border-line last:border-0">
                        <td className="whitespace-nowrap px-4 py-3">{thaiDate(i.at)}</td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/giving/needs/${i.needId}`}
                            className="text-ink no-underline hover:underline"
                          >
                            {i.needTitle}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{i.templeName}</td>
                        <td className="whitespace-nowrap px-4 py-3">{baht(i.amountSatang)} บาท</td>
                        <td className="px-4 py-3">
                          <Badge tone={b.tone}>{b.label}</Badge>
                        </td>
                        <td className="px-4 py-3">{note(i)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="flex flex-col gap-[14px] md:hidden">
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
                    <ProofThumbs thumbs={i.thumbs} />
                    {i.needStatus === 'CLOSED' && (
                      <Link
                        href={`/giving/needs/${i.needId}`}
                        className="text-[14px] font-semibold"
                      >
                        {th.mine.report}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <span className="text-[13px] text-ink-muted">{th.mine.footnote}</span>
      </div>
    </Shell>
  );
}

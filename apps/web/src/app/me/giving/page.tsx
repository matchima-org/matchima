import {
  boardEnabled,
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
import { th } from '@/i18n/th';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { baht, thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.mine.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

type Tab = 'all' | 'checking' | 'waiting' | 'closed';

/** Desktop status pill (MC-MyGiving): tinted fill, never colour alone (the word carries the meaning). */
const tint: Record<BadgeTone, string> = {
  neutral: 'bg-sand text-kasaya-deep',
  open: 'bg-sand text-kasaya-deep',
  verified: 'bg-bodhi/10 text-bodhi',
  overdue: 'bg-alert/10 text-alert',
};

/** Filter pill (MC-MyGiving): maroon when selected, 40px high with a 44px hit area. */
function FilterChip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cn(
        "relative inline-flex min-h-[40px] flex-none items-center whitespace-nowrap rounded-full px-4 text-[14px] font-semibold no-underline after:absolute after:inset-x-0 after:-inset-y-[2px] after:content-['']",
        active
          ? 'bg-kasaya-deep text-surface hover:text-surface md:bg-brand-maroon md:text-ground md:hover:text-ground'
          : 'bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--line)] hover:text-ink max-md:shadow-[inset_0_0_0_1px_var(--border)]',
      )}
    >
      {children}
    </Link>
  );
}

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
    <Shell next="/me/giving" back={{ href: '/me', title: th.tabs.mine }} tabs="giving">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 md:px-6 lg:py-10">
        <h1 className="text-[26px] font-semibold leading-[1.35] lg:text-[30px]">{th.mine.me}</h1>
        <MeTabs board={boardEnabled()} />
        <div className="grid grid-cols-2 gap-3 max-md:rounded-lg max-md:bg-maroon-deep max-md:p-4 max-md:text-brand-cream md:grid-cols-3 md:gap-4">
          {stats.map(([label, value], n) => (
            <div
              key={label}
              className={cn(
                'flex flex-col gap-1 md:rounded-[18px] md:border md:border-line md:bg-surface md:p-5',
                n === 2 &&
                  'col-span-2 max-md:border-t max-md:border-brand-cream/20 max-md:pt-3 md:col-span-1',
              )}
            >
              <span className="text-[13px] text-brand-cream/80 md:text-[14px] md:text-ink-muted">
                {label}
              </span>
              <span className="text-[20px] font-semibold md:text-[26px] md:font-bold">{value}</span>
            </div>
          ))}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {(Object.keys(th.mine.tabs) as Tab[]).map((k) => (
            <FilterChip
              key={k}
              href={k === 'all' ? '/me/giving' : `/me/giving?tab=${k}`}
              active={tab === k}
            >
              {th.mine.tabs[k]}
            </FilterChip>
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
            <div className="hidden overflow-x-auto rounded-[16px] border border-line bg-surface md:block">
              <table className="w-full border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-[13px] text-ink-muted">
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
                      <tr key={i.slipId} className="border-b border-line align-top last:border-0">
                        <td className="whitespace-nowrap px-4 py-[14px]">{thaiDate(i.at)}</td>
                        <td className="px-4 py-[14px]">
                          <Link
                            href={`/giving/needs/${i.needId}`}
                            className="text-ink no-underline hover:underline"
                          >
                            {i.needTitle}
                          </Link>
                        </td>
                        <td className="px-4 py-[14px]">{i.templeName}</td>
                        <td className="whitespace-nowrap px-4 py-[14px]">
                          {baht(i.amountSatang)} บาท
                        </td>
                        <td className="px-4 py-[14px]">
                          <span
                            className={cn(
                              'inline-flex items-center whitespace-nowrap rounded-full px-[10px] py-[2px] text-[13px] font-semibold',
                              tint[b.tone],
                            )}
                          >
                            {b.label}
                          </span>
                        </td>
                        <td className="px-4 py-[14px]">{note(i)}</td>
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
        <span className="text-[14px] text-ink-muted">{th.mine.footnote}</span>
      </div>
    </Shell>
  );
}

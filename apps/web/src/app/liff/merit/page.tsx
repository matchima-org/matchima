import { NEED_CATEGORIES, type NeedCardView, type NeedCategory, type Page } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LiffFrame } from '@/components/liff/frame';
import { LiffNav } from '@/components/liff/liff-nav';
import {
  IconBoltBoard,
  IconBoxBoard,
  IconCapsule,
  IconTempleColumns,
} from '@/components/liff/icons';
import { LiffNeedCard } from '@/components/liff/merit-need-card';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: th.liff.merit.title };
export const dynamic = 'force-dynamic';

const CAT_ICON: Record<NeedCategory, React.ReactNode> = {
  MEDICAL: <IconCapsule />,
  UTILITIES: <IconBoltBoard />,
  SUPPLIES: <IconBoxBoard />,
  OTHER: <IconTempleColumns />,
};

/** UI-L1-Merit: pick a category → open Needs by urgency. The old disabled future-feature tiles are removed (work order §3: hide). */
export default async function MeritPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const raw = (await searchParams).category;
  const cat: NeedCategory = NEED_CATEGORIES.includes(raw as NeedCategory)
    ? (raw as NeedCategory)
    : 'MEDICAL';
  const [counts, list] = await Promise.all([
    api<Partial<Record<NeedCategory, number>>>('/stats/categories', { revalidate: 60 }),
    api<Page<NeedCardView>>(`/needs?category=${cat}&sort=deadline&pageSize=10`, { revalidate: 30 }),
  ]);
  const t = th.liff.merit;
  return (
    <LiffFrame nav={<LiffNav />} className="gap-[18px] py-5">
      <h1 className="text-[24px] font-semibold">{t.title}</h1>
      <div className="grid grid-cols-2 gap-3">
        {NEED_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/liff/merit?category=${c}`}
            aria-current={c === cat ? 'true' : undefined}
            className={cn(
              'flex min-h-[120px] flex-col gap-[6px] rounded-[16px] border bg-surface p-4 text-ink no-underline hover:text-ink',
              c === cat ? 'border-2 border-kasaya-deep' : 'border-line',
            )}
          >
            <span aria-hidden="true" className="text-kasaya-deep">
              {CAT_ICON[c]}
            </span>
            <b className="text-[16px]">{t.cats[c][0]}</b>
            <span className="text-[13px] text-ink-muted">{t.cats[c][1]}</span>
            <span className="mt-auto text-[13px] font-semibold text-kasaya-deep">
              {t.count(counts[c] ?? 0)}
            </span>
          </Link>
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[19px] font-semibold">{t.cats[cat][0]}</h2>
          <span className="text-[13px] text-ink-muted">{t.byUrgency}</span>
        </div>
        {list.items.length ? (
          list.items.map((n) => <LiffNeedCard key={n.id} need={n} />)
        ) : (
          <p className="rounded-lg border border-line bg-surface p-5 text-center text-ink-muted">
            {t.none}
          </p>
        )}
      </section>
    </LiffFrame>
  );
}

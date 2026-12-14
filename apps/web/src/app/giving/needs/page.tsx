import { NEED_CATEGORY_SHORT, type NeedCardView, type Page } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AutoForm } from '@/components/needs/auto-form';
import { FilterFields } from '@/components/needs/filter-form';
import { FilterSheet } from '@/components/needs/filter-sheet';
import { SortSelect } from '@/components/needs/sort-select';
import { NeedCard } from '@/components/need/need-card';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Chip } from '@/components/ui/chip';
import { IconSearch } from '@/components/ui/icons';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { filtersToApi, filtersToSearch, parseFilters, type NeedFilters } from '@/lib/needs-query';

export const metadata: Metadata = {
  title: th.needs.title,
  description: 'รายการความต้องการของวัดที่ผ่านการรับรองจากเจ้าอาวาสและทีมตรวจสอบ',
};
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;

/** UI-Web-Needs / UI-M-Needs (filters in a bottom sheet on mobile). */
export default async function NeedsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const f = parseFilters(await searchParams);
  const [list, provinces] = await Promise.all([
    api<Page<NeedCardView>>(`/needs?${filtersToApi(f, PAGE_SIZE)}`),
    api<string[]>('/meta/provinces', { revalidate: 600 }),
  ]);
  const pages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));
  const active =
    (f.category.length ? 1 : 0) +
    (f.province ? 1 : 0) +
    (f.taxDeductible ? 1 : 0) +
    (f.closingSoon ? 1 : 0);
  const withPage = (page: number) => `/needs${filtersToSearch({ ...f, page })}`;

  return (
    <Shell sub={<GivingNav />} next={`/giving/needs${filtersToSearch(f)}`}>
      <div className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-col gap-[14px] pb-[72px] pt-4 lg:gap-6 lg:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-[2px] lg:gap-[6px]">
            <h1 className="text-[24px] lg:text-[36px]">{th.needs.title}</h1>
            <span className="text-[14px] text-ink-muted lg:text-[16px]">
              {th.needs.count(list.total)}
            </span>
          </div>
          <label
            htmlFor="sort-desktop"
            className="hidden items-center gap-[10px] text-[15px] lg:flex"
          >
            {th.needs.sortLabel}
            <Suspense>
              <SortSelect id="sort-desktop" value={f.sort} />
            </Suspense>
          </label>
        </div>

        <form
          action="/giving/needs"
          role="search"
          className="flex min-h-[50px] items-center gap-[10px] rounded-[12px] border border-border bg-surface px-[14px] lg:min-h-[52px] lg:px-4"
        >
          <IconSearch className="text-ink-muted" />
          {f.category.length > 0 && (
            <input type="hidden" name="category" value={f.category.join(',')} />
          )}
          <input
            type="search"
            name="q"
            defaultValue={f.q}
            aria-label="ค้นหา"
            placeholder={th.needs.search}
            className="min-h-touch flex-grow bg-transparent text-[16px] outline-none"
          />
        </form>

        {/* Mobile: filter sheet + sort, category chips */}
        <div className="flex gap-2 lg:hidden">
          <FilterSheet activeCount={active}>
            <FilterFields f={f} provinces={provinces} idPrefix="m" />
          </FilterSheet>
          <label htmlFor="sort-mobile" className="flex flex-1">
            <span className="sr-only">{th.needs.sortLabel}</span>
            <Suspense>
              <SortSelect id="sort-mobile" value={f.sort} className="flex-1" />
            </Suspense>
          </label>
        </div>
        <div className="flex flex-wrap gap-2 lg:hidden">
          <Chip
            href={`/giving/needs${filtersToSearch({ ...f, category: [], page: 1 })}`}
            active={!f.category.length}
          >
            {th.needs.all}
          </Chip>
          {(['MEDICAL', 'UTILITIES', 'SUPPLIES'] as const).map((c) => (
            <Chip
              key={c}
              href={`/giving/needs${filtersToSearch({ ...f, category: [c], page: 1 })}`}
              active={f.category.length === 1 && f.category[0] === c}
            >
              {NEED_CATEGORY_SHORT[c]}
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-start gap-8">
          <aside className="hidden max-w-[280px] flex-[1_1_240px] lg:block">
            <AutoForm
              action="/giving/needs"
              className="flex flex-col gap-4"
              button={
                <button className="min-h-control rounded-md bg-kasaya-deep font-semibold text-surface">
                  {th.needs.apply}
                </button>
              }
            >
              <FilterFields f={f} provinces={provinces} idPrefix="d" cards />
            </AutoForm>
          </aside>
          <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-6">
            {list.items.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2 lg:gap-5">
                {list.items.map((n) => (
                  <NeedCard key={n.id} need={n} />
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-line bg-surface p-6 text-center text-ink-muted">
                {f.q || f.category.length || f.province || f.taxDeductible || f.closingSoon
                  ? th.needs.empty
                  : th.needs.none}
              </p>
            )}
            {pages > 1 && <Pager f={f} pages={pages} withPage={withPage} />}
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Pager({
  f,
  pages,
  withPage,
}: {
  f: NeedFilters;
  pages: number;
  withPage: (p: number) => string;
}) {
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (p) => Math.abs(p - f.page) <= 2 || p === 1 || p === pages,
  );
  const cell =
    'flex min-h-touch min-w-touch items-center justify-center rounded-[10px] px-3 no-underline';
  return (
    <>
      <nav aria-label={th.needs.pages} className="hidden justify-center gap-2 lg:flex">
        {f.page > 1 && (
          <Link href={withPage(f.page - 1)} className={cn(cell, 'border border-border text-ink')}>
            {th.needs.prev}
          </Link>
        )}
        {nums.map((p) => (
          <Link
            key={p}
            href={withPage(p)}
            aria-current={p === f.page ? 'page' : undefined}
            className={cn(
              cell,
              p === f.page
                ? 'bg-kasaya-deep text-surface hover:text-surface'
                : 'border border-border text-ink hover:text-ink',
            )}
          >
            {p}
          </Link>
        ))}
        {f.page < pages && (
          <Link
            href={withPage(f.page + 1)}
            className={cn(cell, 'border border-border text-ink hover:text-ink')}
          >
            {th.needs.next}
          </Link>
        )}
      </nav>
      {f.page < pages && (
        <Link
          href={withPage(f.page + 1)}
          className="flex min-h-control w-full items-center justify-center rounded-md border border-border bg-surface text-[15px] font-semibold text-ink no-underline lg:hidden"
        >
          {th.needs.more}
        </Link>
      )}
    </>
  );
}

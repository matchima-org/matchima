import {
  NEED_CATEGORY_LABEL,
  NEED_CATEGORY_SHORT,
  type NeedCardView,
  type Page,
  type TransparencyStats,
} from '@matchima/shared';
import Link from 'next/link';
import { NeedCard } from '@/components/need/need-card';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Step } from '@/components/site/step';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconSearch } from '@/components/ui/icons';
import { HeroMark } from '@/components/giving/hero-mark';
import { Mark } from '@/components/ui/logo';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht, daysLeft } from '@/lib/format';
import { LINE_OA_URL } from '@/lib/env';
import { filtersToSearch, parseFilters } from '@/lib/needs-query';

export const dynamic = 'force-dynamic';

const HOME_CATS = ['MEDICAL', 'UTILITIES', 'SUPPLIES'] as const;

/** UI-Web-Home (≥1024) / UI-M-Home (<1024). */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  // Nearest deadlines first; one row of three (boards). Not limited to 7 days so the row is never near-empty.
  const qs = new URLSearchParams({ pageSize: '3', sort: 'deadline' });
  if (f.category.length) qs.set('category', f.category.join(','));
  if (f.taxDeductible) qs.set('taxDeductible', 'true');
  const [list, stats] = await Promise.all([
    api<Page<NeedCardView>>(`/needs?${qs}`),
    api<TransparencyStats>('/stats/transparency', { revalidate: 300 }),
  ]);
  const chipHref = (c?: (typeof HOME_CATS)[number], tax?: boolean) =>
    `/giving${filtersToSearch({ category: c ? [c] : [], taxDeductible: !!tax })}`;
  const noFilter = !f.category.length && !f.taxDeductible;

  return (
    <Shell sub={<GivingNav />} tabs="giving">
      {/* Hero — desktop */}
      <section className="hidden bg-brand-maroon text-brand-cream lg:block">
        <div className="wrap max-md:px-4 flex flex-wrap items-center gap-12 pb-24 pt-[88px]">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
            <span className="text-[14px] tracking-[0.08em] opacity-85">{th.home.eyebrow}</span>
            <p
              aria-hidden="true"
              className="font-serif text-[52px] font-semibold leading-[1.25] text-ground"
            >
              {th.home.title[0]}
              <br />
              {th.home.title[1]}
            </p>
            <p className="max-w-[560px] text-[19px] leading-[1.7]">{th.home.lead}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="cream" size="lg">
                <Link href="/giving/needs">{th.home.ctaNeeds}</Link>
              </Button>
              <Button asChild variant="creamOutline" size="lg">
                <a href={LINE_OA_URL}>{th.home.ctaRegister}</a>
              </Button>
            </div>
          </div>
          <div className="flex flex-[1_1_320px] justify-center">
            <HeroMark size={300} />
          </div>
        </div>
      </section>

      {/* One h1 at every width (board wording, UI-Web-Home); the two hero blocks below draw it large or small */}
      <h1 className="sr-only">{th.home.title.join('')}</h1>
      {/* Hero + search — mobile */}
      <div className="flex flex-col gap-4 p-4 sm:mx-auto sm:max-w-tablet lg:hidden">
        <div className="flex items-center gap-3 rounded-[20px] bg-brand-maroon px-5 py-[22px] text-brand-cream">
          <div className="flex min-w-0 flex-grow flex-col gap-2">
            <p
              aria-hidden="true"
              className="font-serif text-[22px] font-semibold leading-snug text-ground"
            >
              {th.home.title[0]}
              <br />
              {th.home.title[1]}
            </p>
            <span className="text-[13px]">{th.home.leadMobile}</span>
          </div>
          <Mark size={88} className="shrink-0" />
        </div>
        <form
          action="/giving/needs"
          role="search"
          className="flex min-h-[50px] items-center gap-[10px] rounded-[12px] border border-border bg-surface px-[14px]"
        >
          <IconSearch className="text-ink-muted" />
          <input
            type="search"
            name="q"
            aria-label="ค้นหา"
            placeholder={th.needs.searchShort}
            className="min-h-touch flex-grow bg-transparent text-[16px] outline-none"
          />
        </form>
      </div>

      {/* Platform numbers: hidden until a temple is verified, so the page never shows zeros as results */}
      {stats.verifiedTemples > 0 && (
        <section
          aria-label="ตัวเลขของแพลตฟอร์ม"
          className="hidden border-b border-line bg-surface lg:block"
        >
          <div className="wrap max-md:px-4 grid grid-cols-4 gap-6 py-7">
            <Stat value={`${stats.verifiedTemples} วัด`} label={th.home.stats.temples} />
            <Stat value={`${stats.closedWithProof} รายการ`} label={th.home.stats.closed} />
            <Stat
              value={stats.onTimeProofPercent === null ? '–' : `${stats.onTimeProofPercent}%`}
              label={th.home.stats.onTime}
            />
            <Stat value={`${baht(stats.platformHeldSatang)} บาท`} label={th.home.stats.held} />
          </div>
        </section>
      )}

      {/* Closing soon */}
      <section className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-col gap-4 pb-6 lg:gap-7 lg:pt-[72px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-[6px]">
            <h2 className="text-[20px] font-semibold lg:text-[32px]">{th.home.closingTitle}</h2>
            {/* The "this week" line is only true when every card shown closes within 7 days */}
            {list.items.length > 0 && list.items.every((n) => daysLeft(n.deadline) <= 7) && (
              <span className="hidden text-ink-muted lg:inline">{th.home.closingSub}</span>
            )}
          </div>
          <Link
            href="/giving/needs"
            className="inline-flex min-h-touch items-center text-[14px] font-semibold underline lg:hidden"
          >
            {th.home.seeAllShort}
          </Link>
          <div className="order-first flex w-full flex-wrap gap-2 lg:order-none lg:w-auto">
            <Chip href={chipHref()} active={noFilter}>
              {th.needs.all}
            </Chip>
            {HOME_CATS.map((c) => (
              <Chip
                key={c}
                href={chipHref(c)}
                active={f.category.length === 1 && f.category[0] === c}
              >
                <span className="lg:hidden">{NEED_CATEGORY_SHORT[c]}</span>
                <span className="hidden lg:inline">{NEED_CATEGORY_LABEL[c]}</span>
              </Chip>
            ))}
            <span className="hidden lg:contents">
              <Chip href={chipHref(undefined, true)} active={f.taxDeductible}>
                ลดหย่อนภาษีได้
              </Chip>
            </span>
          </div>
        </div>
        {list.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] lg:gap-6 max-lg:[&>*:nth-child(n+3)]:hidden">
            {list.items.map((n) => (
              <NeedCard key={n.id} need={n} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-line bg-surface p-6 text-center text-ink-muted">
            {th.home.empty}
          </p>
        )}
        <Button
          asChild
          variant="secondary"
          className="hidden self-center bg-transparent lg:inline-flex"
        >
          <Link href="/giving/needs">{th.home.seeAll}</Link>
        </Button>
      </section>

      {/* Desktop-only explainer sections (UI-Web-Home) */}
      <section className="wrap max-md:px-4 hidden flex-col gap-8 py-[72px] lg:flex">
        <div className="flex max-w-[640px] flex-col gap-[6px]">
          <h2 className="text-[32px] font-semibold">{th.home.stepsTitle}</h2>
          <span className="text-ink-muted">{th.home.stepsSub}</span>
        </div>
        <div className="grid grid-cols-4 gap-5">
          {th.home.steps.map(([t, d], i) => (
            <Step key={t} n={i + 1} title={t} body={d} last={i === 3} />
          ))}
        </div>
      </section>
      <section className="hidden border-y border-line bg-surface-subtle lg:block">
        <div className="wrap max-md:px-4 flex flex-wrap items-center gap-12 py-[72px]">
          <div className="flex flex-[1_1_420px] flex-col gap-4">
            <h2 className="text-[32px] font-semibold">{th.home.moneyTitle}</h2>
            <p className="text-[17px]">{th.home.moneyBody}</p>
            <Link href="/giving/transparency" className="font-semibold">
              {th.home.moneyLink}
            </Link>
          </div>
          <div className="flex flex-[1_1_420px] flex-wrap items-center gap-3 text-[15px]">
            {th.home.flow.map(([t, d], i) => (
              <span key={t} className="contents">
                {i > 0 && (
                  <span aria-hidden="true" className="text-[22px] text-kasaya-deep">
                    →
                  </span>
                )}
                <span
                  className={`rounded-[12px] bg-surface px-[18px] py-4 ${i === 1 ? 'border-2 border-kasaya-deep' : 'border border-line'}`}
                >
                  <b>{t}</b>
                  <br />
                  <span className="text-ink-muted">{d}</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap max-md:px-4 hidden py-[72px] lg:block">
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-[20px] bg-brand-maroon p-12 text-brand-cream">
          <div className="flex max-w-[620px] flex-col gap-[10px]">
            <h2 className="text-[30px] font-semibold text-ground">{th.home.templeTitle}</h2>
            <span className="text-[17px]">{th.home.templeBody}</span>
          </div>
          <Button asChild variant="cream" size="lg">
            <a href={LINE_OA_URL}>{th.home.templeCta}</a>
          </Button>
        </div>
      </section>
    </Shell>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-[28px] font-semibold">{value}</div>
      <div className="text-[14px] text-ink-muted">{label}</div>
    </div>
  );
}

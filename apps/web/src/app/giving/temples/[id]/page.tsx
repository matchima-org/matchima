import { type TemplePublicView } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NeedCard } from '@/components/need/need-card';
import { ProofThumbs } from '@/components/need/proof-thumbs';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { FollowButton } from '@/components/temple/follow-button';
import { Badge } from '@/components/ui/badge';
import { Photo } from '@/components/ui/photo';
import { th } from '@/i18n/th';
import { api, apiOrNull } from '@/lib/api';
import { cn } from '@/lib/cn';
import { baht, thaiDate, yearsSince } from '@/lib/format';
import { currentUser } from '@/lib/me';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };
export const dynamic = 'force-dynamic';
const load = (id: string) =>
  apiOrNull<TemplePublicView>(`/temples/${encodeURIComponent(id)}`, { revalidate: 30 });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await load((await params).id);
  return t
    ? {
        title: t.name,
        description: `${t.name} · ${t.district} ${t.province} · วัดผ่านการตรวจสอบ ปิดรายการพร้อมหลักฐานแล้ว ${t.stats.closedCount} รายการ`,
      }
    : { title: th.errors.notFound };
}

/** UI-Web-Temple / UI-M-Temple. */
export default async function TemplePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tab } = await searchParams;
  const [t, me] = await Promise.all([load(id), currentUser()]);
  if (!t) notFound();
  const follows = me ? await api<string[]>('/me/follows', { auth: true }).catch(() => []) : [];
  const showDelivered = tab === 'delivered';
  const place = `${t.district} ${t.province}`;

  return (
    <Shell
      sub={<GivingNav />}
      back={{ href: '/giving/needs', title: t.name }}
      next={`/giving/temples/${t.id}`}
    >
      <section className="bg-brand-maroon text-brand-cream">
        <div className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-wrap items-center gap-4 py-6 lg:gap-8 lg:py-10">
          <Photo
            src={t.photoUrl}
            alt={t.name}
            label={th.temple.photo}
            className="h-[88px] w-[88px] flex-none rounded-lg border-none bg-brand-maroon text-brand-cream outline outline-1 outline-brand-cream/40 lg:h-[184px] lg:w-[244px]"
            sizes="(min-width: 1024px) 244px, 88px"
          />
          <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-[10px] lg:flex-[1_1_420px]">
            {t.verifiedAt && (
              <span>
                <Badge tone="verified">{th.temple.verified(thaiDate(t.verifiedAt))}</Badge>
              </span>
            )}
            <h1 className="text-[28px] text-ground lg:text-[40px]">{t.name}</h1>
            <span className="text-[15px] lg:text-[16px]">
              {th.temple.meta(place, t.abbotName, t.monkCount)}
            </span>
          </div>
          <FollowButton templeId={t.id} signedIn={!!me} following={follows.includes(t.id)} />
        </div>
      </section>
      <div className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-col gap-7 pb-[72px] pt-6 lg:pt-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <Stat v={String(t.stats.closedCount)} k={th.temple.stats.closed} />
          <Stat
            v={t.stats.onTimeProofPercent === null ? '–' : `${t.stats.onTimeProofPercent}%`}
            k={th.temple.stats.onTime}
          />
          <Stat v={`${baht(t.stats.totalRaisedSatang)} บาท`} k={th.temple.stats.total} />
          <Stat v={th.temple.years(yearsSince(t.stats.memberSince))} k={th.temple.stats.years} />
        </div>
        <div role="tablist" className="flex gap-2 border-b border-line">
          <Tab href={`/giving/temples/${t.id}`} active={!showDelivered}>
            {th.temple.openTab(t.open.length)}
          </Tab>
          <Tab href={`/giving/temples/${t.id}?tab=delivered`} active={showDelivered}>
            {th.temple.deliveredTab(t.delivered.length)}
          </Tab>
        </div>
        {!showDelivered &&
          (t.open.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] lg:gap-5">
              {t.open.map((n) => (
                <NeedCard key={n.id} need={n} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface p-6 text-center text-ink-muted">
              {t.verifiedAt ? th.temple.noOpen : th.temple.suspended}
            </p>
          ))}
        <section className="flex flex-col gap-1">
          <h2 className="text-[22px] lg:text-[26px]">{th.temple.recent}</h2>
          {(showDelivered ? t.delivered : t.delivered.slice(0, 3)).map((d) => (
            <Link
              key={d.id}
              href={`/giving/needs/${d.id}`}
              className="flex flex-wrap items-center gap-4 border-b border-line py-4 text-ink no-underline hover:text-ink"
            >
              <ProofThumbs thumbs={d.thumbs} />
              <div className="flex min-w-[200px] flex-grow flex-col">
                <b>{d.title}</b>
                <span className="text-[14px] text-ink-muted">
                  {th.temple.deliveredMeta(thaiDate(d.closedAt), d.donorCount, d.proofDays)}
                </span>
              </div>
              <Badge tone="verified">{th.temple.closedBadge}</Badge>
            </Link>
          ))}
        </section>
        <Link href={`/giving/report?target=TEMPLE&id=${t.id}`} className="self-start text-[14px]">
          {th.need.report}
        </Link>
      </div>
    </Shell>
  );
}

function Stat({ v, k }: { v: string; k: string }) {
  return (
    <div className="flex flex-col gap-[2px] rounded-lg border border-line bg-surface p-4 lg:p-5">
      <span className="text-[22px] font-semibold lg:text-[28px]">{v}</span>
      <span className="text-[14px] text-ink-muted">{k}</span>
    </div>
  );
}

function Tab({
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
      role="tab"
      aria-selected={active}
      scroll={false}
      className={cn(
        'inline-flex min-h-control items-center px-[18px] no-underline',
        active
          ? 'border-b-[3px] border-kasaya-deep font-semibold text-ink'
          : 'text-ink-muted hover:text-ink',
      )}
    >
      {children}
    </Link>
  );
}

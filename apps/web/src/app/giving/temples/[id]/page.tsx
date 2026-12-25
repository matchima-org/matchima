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
import { api, apiByIdOrNull } from '@/lib/api';
import { cn } from '@/lib/cn';
import { baht, thaiDate, yearsSince } from '@/lib/format';
import { currentUser } from '@/lib/me';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };
export const dynamic = 'force-dynamic';
const load = (id: string) =>
  apiByIdOrNull<TemplePublicView>(`/temples/${encodeURIComponent(id)}`, { revalidate: 30 });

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
      sub={<GivingNav hideOnMobile />}
      back={{ href: '/giving/needs', title: th.temple.pageTitle }}
      next={`/giving/temples/${t.id}`}
    >
      <section className="bg-brand-maroon text-brand-cream">
        <div className="flex flex-col pb-5 lg:wrap lg:max-w-page lg:flex-row lg:flex-wrap lg:items-center lg:gap-8 lg:py-10">
          <Photo
            src={t.photoUrl}
            alt={t.name}
            label={th.temple.photo}
            className="h-[180px] w-full flex-none rounded-none bg-maroon-photo p-3 text-brand-cream sm:mx-auto sm:max-w-tablet lg:h-[184px] lg:w-[244px] lg:rounded-lg"
            sizes="(min-width: 1024px) 244px, 100vw"
          />
          <div className="flex min-w-0 flex-col gap-2 px-4 pt-4 sm:mx-auto sm:w-full sm:max-w-tablet lg:m-0 lg:max-w-none lg:flex-[1_1_420px] lg:gap-[10px] lg:p-0">
            {t.verifiedAt && (
              <span>
                <Badge tone="verified">{th.temple.verified(thaiDate(t.verifiedAt))}</Badge>
              </span>
            )}
            <h1 className="text-[26px] font-semibold text-ground lg:text-[40px]">{t.name}</h1>
            <span className="text-[14px] lg:text-[16px]">
              {th.temple.meta(place, t.abbotName, t.monkCount)}
            </span>
            <div className="mt-[6px] lg:hidden">
              <FollowButton
                templeId={t.id}
                signedIn={!!me}
                following={follows.includes(t.id)}
                className="min-h-[48px] w-full justify-center text-[15px]"
              />
            </div>
          </div>
          <div className="hidden lg:block">
            <FollowButton templeId={t.id} signedIn={!!me} following={follows.includes(t.id)} />
          </div>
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
        <div role="tablist" className="flex border-b border-line lg:gap-2">
          <Tab href={`/giving/temples/${t.id}`} active={!showDelivered}>
            {th.temple.openTab(t.open.length)}
          </Tab>
          <Tab href={`/giving/temples/${t.id}?tab=delivered`} active={showDelivered}>
            <span className="lg:hidden">{th.temple.deliveredTabShort}</span>
            <span className="hidden lg:inline">{th.temple.deliveredTab(t.delivered.length)}</span>
          </Tab>
        </div>
        {!showDelivered &&
          (t.open.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] lg:gap-5">
              {t.open.map((n) => (
                <NeedCard key={n.id} need={n} compact />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface p-6 text-center text-ink-muted">
              {t.verifiedAt ? th.temple.noOpen : th.temple.suspended}
            </p>
          ))}
        <section className="flex flex-col gap-1">
          <h2 className="mb-1 text-[19px] font-semibold lg:text-[26px]">{th.temple.recent}</h2>
          {(showDelivered ? t.delivered : t.delivered.slice(0, 3)).map((d) => (
            <Link
              key={d.id}
              href={`/giving/needs/${d.id}`}
              className="flex items-center gap-3 border-b border-line py-3 text-ink no-underline hover:text-ink lg:gap-4 lg:py-4"
            >
              <ProofThumbs thumbs={d.thumbs} temple />
              <div className="flex min-w-0 flex-grow flex-col gap-[2px]">
                <b className="text-[15px] lg:text-[16px]">{d.title}</b>
                <span className="text-[13px] text-ink-muted lg:text-[14px]">
                  <span className="lg:hidden">
                    {th.temple.deliveredMetaShort(thaiDate(d.closedAt), d.proofDays)}
                  </span>
                  <span className="hidden lg:inline">
                    {th.temple.deliveredMeta(thaiDate(d.closedAt), d.donorCount, d.proofDays)}
                  </span>
                </span>
                <span className="lg:hidden">
                  <Badge tone="solidVerified">{th.temple.closedBadgeShort}</Badge>
                </span>
              </div>
              <Badge tone="verified" className="hidden lg:inline-flex">
                {th.temple.closedBadge}
              </Badge>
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
    <div className="flex flex-col rounded-[14px] border border-line bg-surface p-3 lg:rounded-lg lg:p-5">
      <span className="text-[20px] font-semibold lg:text-[28px]">{v}</span>
      <span className="text-[12px] text-ink-muted lg:text-[14px]">{k}</span>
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
        'inline-flex min-h-control flex-1 items-center justify-center px-[18px] no-underline lg:flex-none lg:justify-start',
        active
          ? 'border-b-[3px] border-kasaya-deep font-semibold text-ink'
          : 'text-ink-muted hover:text-ink',
      )}
    >
      {children}
    </Link>
  );
}

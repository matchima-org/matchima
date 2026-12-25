import {
  DEFAULT_POLICY,
  NEED_CATEGORY_LABEL,
  POSITION_LABEL,
  TAX_BADGE,
  TAX_BADGE_LONG,
  needStatusBadge,
  remainingSatang,
  type NeedDetailView,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AmountPicker } from '@/components/need/amount-picker';
import { ShareButtons } from '@/components/need/share-buttons';
import { Timeline } from '@/components/need/timeline';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Badge } from '@/components/ui/badge';
import { Photo } from '@/components/ui/photo';
import { ProgressBar } from '@/components/ui/progress';
import { th } from '@/i18n/th';
import { apiByIdOrNull } from '@/lib/api';
import { SITE_URL } from '@/lib/env';
import { baht, daysLeft, thaiDate } from '@/lib/format';

type Props = { params: Promise<{ id: string }> };
export const dynamic = 'force-dynamic';

const load = (id: string) =>
  apiByIdOrNull<NeedDetailView>(`/needs/${encodeURIComponent(id)}`, { revalidate: 15 });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = await load((await params).id);
  if (!n) return { title: th.errors.notFound };
  const description = `${n.templeName} · ${n.province} · ขาดอีก ${baht(remainingSatang(n.raisedSatang, n.targetSatang))} บาท · ผ่านการรับรองจากเจ้าอาวาสและทีมตรวจสอบ`;
  return {
    title: n.title,
    description,
    alternates: { canonical: `/giving/needs/${n.id}` },
    openGraph: { title: n.title, description, type: 'article', url: `/giving/needs/${n.id}` },
  };
}

/** UI-Web-Need (≥1024: give box in a sticky sidebar) / UI-M-Need (<1024: give button fixed at the bottom). */
export default async function NeedPage({ params }: Props) {
  const { id } = await params;
  const n = await load(id);
  if (!n) notFound();
  const remaining = remainingSatang(n.raisedSatang, n.targetSatang);
  const open = n.status === 'OPEN' && !n.paused && n.type !== 'SERVICE';
  const badge = needStatusBadge(n.status, { proofOverdue: n.proofOverdue });
  const toFoundation = n.receiver.type === 'FOUNDATION';
  const creator = `${n.creator.position ? POSITION_LABEL[n.creator.position] + ' ' : ''}${n.creator.displayName}`;
  const url = `${SITE_URL}/giving/needs/${n.id}`;
  const d = daysLeft(n.deadline);

  const badges = (
    <div className="flex flex-wrap gap-[6px] lg:gap-2">
      <Badge tone={badge.tone}>{badge.label}</Badge>
      {n.receiver.taxDeductible && (
        <Badge tone="info">
          <span className="lg:hidden">{TAX_BADGE}</span>
          <span className="hidden lg:inline">{TAX_BADGE_LONG}</span>
        </Badge>
      )}
      {n.status === 'OPEN' && <Badge>{th.card.daysLeft(d)}</Badge>}
    </div>
  );

  const amounts = (big: boolean) => (
    <>
      <div className={big ? 'flex flex-col gap-[2px]' : 'flex items-baseline justify-between'}>
        {big && <span className="text-[14px] text-ink-muted">{th.need.raised}</span>}
        <span className={big ? 'text-[32px] font-semibold' : 'text-[26px] font-semibold'}>
          {baht(n.raisedSatang)} บาท
        </span>
        <span className="text-[14px] text-ink-muted">
          {big ? th.need.ofTarget(baht(n.targetSatang)) : th.need.ofShort(baht(n.targetSatang))}
        </span>
      </div>
      <ProgressBar raised={n.raisedSatang} target={n.targetSatang} size="lg" />
      <div className="flex justify-between text-[14px]">
        <span>{th.need.donors(n.donorCount)}</span>
        <b>{th.card.remaining(baht(remaining))}</b>
      </div>
    </>
  );

  const verify = (
    <section className="flex flex-col gap-[10px] rounded-lg border border-line bg-surface p-4 lg:gap-4 lg:p-6">
      <h2 className="font-sans text-[16px] font-bold lg:font-serif lg:text-[22px] lg:font-semibold">
        {th.need.verify}
      </h2>
      <dl className="grid grid-cols-2 gap-[10px] text-[14px] lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] lg:gap-4 lg:text-[15px]">
        <Fact k={th.need.creator} v={creator} />
        <Fact
          k={th.need.endorsedBy}
          v={n.endorsedBy ? `เจ้าอาวาส ${n.endorsedBy.displayName}` : '–'}
        />
        <Fact
          k={th.need.verifiedBy}
          v={
            <>
              {th.need.team}
              {n.verifiedAt && (
                <span className="hidden lg:inline"> · {thaiDate(n.verifiedAt)}</span>
              )}
            </>
          }
        />
        <Fact
          k={th.need.receiver}
          v={
            <>
              <span className="lg:hidden">
                {toFoundation ? th.need.receiverFoundationShort : th.need.receiverTempleShort}
              </span>
              <span className="hidden lg:inline">
                {toFoundation
                  ? th.need.receiverFoundation(n.receiver.accountName)
                  : th.need.receiverTemple(n.receiver.accountName)}
              </span>
            </>
          }
        />
      </dl>
      <p className="hidden border-t border-line pt-[14px] text-[14px] text-ink-muted lg:block">
        {toFoundation ? th.need.directFoundation : th.need.direct}
      </p>
    </section>
  );

  return (
    <Shell
      sub={<GivingNav hideOnMobile />}
      back={{ href: '/giving/needs', title: th.need.detail }}
      next={`/giving/needs/${n.id}`}
    >
      {/* Mobile hero photo */}
      <Photo
        src={n.photos[0] ?? null}
        alt={n.title}
        label={`${th.card.photo}${n.photos.length > 1 ? ` · 1/${n.photos.length}` : ''}`}
        className="h-[244px] lg:hidden"
        sizes="100vw"
      />
      <div className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-col gap-5 pb-6 pt-[18px] lg:pb-[72px] lg:pt-7">
        <nav aria-label="breadcrumb" className="hidden text-[14px] text-ink-muted lg:block">
          <Link href="/giving" className="text-ink-muted">
            หน้าแรก
          </Link>{' '}
          /{' '}
          <Link href={`/giving/needs?category=${n.category}`} className="text-ink-muted">
            {NEED_CATEGORY_LABEL[n.category]}
          </Link>{' '}
          / <span aria-current="page">{n.title}</span>
        </nav>
        <div className="flex flex-wrap items-start gap-10">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4 lg:gap-7">
            <div className="flex flex-col gap-3">
              {badges}
              <h1 className="text-[24px] font-semibold leading-snug lg:text-[38px] lg:leading-[1.35]">
                {n.title}
              </h1>
            </div>
            {/* Desktop gallery */}
            <div className="hidden grid-cols-[2fr_1fr] gap-3 lg:grid">
              <Photo
                src={n.photos[0] ?? null}
                alt={n.title}
                label={th.card.photo}
                className="h-[360px] rounded-lg p-4"
                sizes="760px"
              />
              <div className="grid gap-3">
                <Photo
                  src={n.photos[1] ?? null}
                  alt=""
                  label={th.card.photo}
                  className="rounded-lg"
                  sizes="380px"
                />
                <Photo
                  src={n.photos[2] ?? null}
                  alt=""
                  label={th.card.photo}
                  className="rounded-lg"
                  sizes="380px"
                />
              </div>
            </div>
            {/* Mobile amounts */}
            <div className="flex flex-col gap-[10px] rounded-lg border border-line bg-surface p-4 lg:hidden">
              {amounts(false)}
            </div>
            <div className="hidden lg:block">
              <Why reason={n.reason} />
            </div>
            {verify}
            <div className="lg:hidden">
              <Why reason={n.reason} />
            </div>
            {n.evidence.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-[14px]">
                {n.evidence.map((e, i) => (
                  <li key={e.url}>
                    <a
                      href={e.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-touch items-center rounded-md border border-line bg-surface px-3"
                    >
                      {e.label} {n.evidence.length > 1 ? i + 1 : ''}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {n.type === 'SERVICE' && (
              <p className="rounded-md border border-line bg-surface p-3 text-[14px]">
                {th.need.service}
              </p>
            )}
            <section className="flex flex-col gap-2 lg:gap-[14px]">
              <h2 className="text-[18px] font-semibold lg:text-[22px]">{th.need.progress}</h2>
              <Timeline need={n} proofDays={DEFAULT_POLICY.proofDueDays} />
            </section>
            {n.proofs.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="text-[18px] font-semibold lg:text-[22px]">{th.need.proofs}</h2>
                <div className="flex flex-wrap gap-2">
                  {n.proofs.map((p, i) =>
                    p.url ? (
                      <a key={i} href={p.url} target="_blank" rel="noopener noreferrer">
                        <Photo
                          src={p.url}
                          alt={p.kind === 'RECEIPT' ? 'ใบเสร็จ' : 'รูปส่งมอบ'}
                          label=""
                          className="h-20 w-20 rounded-md"
                          sizes="80px"
                        />
                      </a>
                    ) : (
                      p.text && (
                        <p
                          key={i}
                          className="w-full rounded-md border border-line bg-surface p-3 text-[15px]"
                        >
                          {p.text}
                        </p>
                      )
                    ),
                  )}
                </div>
              </section>
            )}
            <Link
              href={`/giving/temples/${n.templeId}`}
              className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5 text-ink no-underline hover:text-ink"
            >
              <div className="h-16 w-16 shrink-0 rounded-[12px] bg-sand-deep" aria-hidden="true" />
              <div className="flex flex-grow flex-col">
                <b className="text-[17px]">{n.templeName}</b>
                <span className="text-[14px] text-ink-muted">
                  {th.need.templeMeta(
                    `${n.district} ${n.province}`,
                    n.templeStats.closedCount,
                    n.templeStats.onTimeProofPercent,
                  )}
                </span>
              </div>
              <span className="hidden font-semibold text-kasaya-deep sm:inline">
                {th.need.templeLink}
              </span>
            </Link>
            <Link href={`/giving/report?target=NEED&id=${n.id}`} className="self-start text-[14px]">
              {th.need.report}
            </Link>
          </div>

          {/* Desktop give box */}
          <aside className="sticky top-6 hidden min-w-[300px] max-w-[420px] flex-[1_1_340px] lg:block">
            <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
              {amounts(true)}
              {open ? (
                <AmountPicker
                  needId={n.id}
                  remaining={remaining}
                  submitLabel={th.need.give}
                  hint={toFoundation ? th.need.nextStepFoundation : th.need.nextStep}
                />
              ) : (
                <p className="rounded-md bg-ground p-3 text-center text-[15px]">
                  {n.paused ? th.need.paused : th.need.closedNote}
                </p>
              )}
              <ShareButtons url={url} title={n.title} />
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile bottom CTA */}
      <div className="sticky bottom-[69px] z-10 border-t border-line bg-surface px-4 pb-5 pt-3 md:bottom-0 lg:hidden">
        <div className="mx-auto flex max-w-tablet gap-[10px]">
          <ShareButtons url={url} title={n.title} compact />
          {open ? (
            <Link
              href={`/giving/needs/${n.id}/give`}
              className="flex min-h-[52px] flex-grow items-center justify-center rounded-md bg-kasaya-deep text-[16px] font-semibold text-surface no-underline hover:text-surface"
            >
              {th.need.give}
            </Link>
          ) : (
            <span className="flex min-h-[52px] flex-grow items-center justify-center rounded-md border border-line bg-ground text-[15px] font-semibold text-ink">
              {n.paused ? th.need.paused : th.need.closedNote}
            </span>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Fact({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-ink-muted lg:text-[13px]">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}

function Why({ reason }: { reason: string }) {
  return (
    <section className="flex flex-col gap-[6px] lg:gap-[10px]">
      <h2 className="text-[18px] font-semibold lg:text-[24px]">{th.need.why}</h2>
      <p className="whitespace-pre-line text-[15px] lg:text-[17px]">{reason}</p>
    </section>
  );
}

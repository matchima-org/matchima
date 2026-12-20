import type { SanghaNeedRow } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, LiffFrame, secondaryCls } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { StageBadge } from '@/components/liff/stage-badge';
import { StageTimeline } from '@/components/liff/stage-timeline';
import { ProgressBar } from '@/components/ui/progress';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { baht, thaiDate } from '@/lib/format';
import { activeMembership, liffUser } from '@/lib/liff';
import { changeNote, stage } from '@/lib/liff-needs';

export const metadata: Metadata = { title: th.liff.requests.title };
export const dynamic = 'force-dynamic';

type Tab = 'all' | 'review' | 'open' | 'closed';

/** UI-M2-MyRequests: what I asked for and where it is. */
export default async function MyRequests({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const t = th.liff.requests;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title={t.title}>
        <LiffLogin />
      </LiffFrame>
    );
  const m = activeMembership(me);
  if (!m) redirect('/liff/verify');
  const raw = (await searchParams).tab;
  const tab: Tab = raw === 'review' || raw === 'open' || raw === 'closed' ? raw : 'all';
  const rows = (
    await api<SanghaNeedRow[]>(`/sangha/temples/${m.templeId}/needs`, { auth: true })
  ).filter((n) => n.createdById === me.id);
  const list = rows.filter((n) => {
    const s = stage(n);
    return (
      tab === 'all' ||
      (tab === 'review'
        ? ['endorse', 'review', 'changes', 'draft'].includes(s)
        : tab === 'open'
          ? s === 'open'
          : ['closed', 'proof', 'rejected'].includes(s))
    );
  });
  return (
    <LiffFrame title={t.title} back="/liff" className="gap-[14px] text-[17px]">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(t.tabs) as Tab[]).map((k) => (
          <Link
            key={k}
            href={k === 'all' ? '/liff/requests' : `/liff/requests?tab=${k}`}
            scroll={false}
            aria-current={tab === k ? 'true' : undefined}
            className={cn(
              'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[20px] border px-[14px] text-[14px] no-underline',
              tab === k
                ? 'border-kasaya-deep bg-kasaya-deep text-surface hover:text-surface'
                : 'border-border bg-surface text-ink hover:text-ink',
            )}
          >
            {t.tabs[k]}
          </Link>
        ))}
      </div>
      {list.length === 0 && (
        <p className="rounded-lg border border-line bg-surface p-5 text-center text-ink-muted">
          {t.empty}
        </p>
      )}
      {list.map((n) => {
        const s = stage(n);
        const note = changeNote(n);
        return (
          <Card key={n.id} className="gap-2 rounded-[16px] p-4">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="text-ink-muted">{thaiDate(n.createdAt)}</span>
              <StageBadge stage={s} />
            </div>
            <b className="text-[17px]">{n.title}</b>
            {(s === 'endorse' || s === 'review') && <StageTimeline n={n} />}
            {s === 'changes' && (
              <>
                {note && (
                  <p className="rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] leading-[1.6]">
                    &ldquo;{note}&rdquo;
                  </p>
                )}
                <Link href={`/liff/request?edit=${n.id}`} className={secondaryCls}>
                  {t.edit}
                </Link>
              </>
            )}
            {s === 'draft' && (
              <Link href={`/liff/request?edit=${n.id}`} className={secondaryCls}>
                {t.submitDraft}
              </Link>
            )}
            {(s === 'open' || s === 'proof' || s === 'closed') && n.type !== 'SERVICE' && (
              <>
                <ProgressBar raised={n.raisedSatang} target={n.targetSatang} />
                <span className="text-[14px] text-ink-muted">
                  {baht(n.raisedSatang)} / {baht(n.targetSatang)} บาท · {t.toTemple}
                </span>
              </>
            )}
          </Card>
        );
      })}
      {/* The board has no bottom bar (the rich menu opens this); a plain link at the end keeps the way in when the page is opened outside the LINE menu. */}
      <Link href="/liff/request" className={secondaryCls}>
        {t.new}
      </Link>
    </LiffFrame>
  );
}

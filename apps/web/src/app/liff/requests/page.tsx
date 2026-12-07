import type { SanghaNeedRow } from '@sahadhammika/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, LiffFrame, primaryCls } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { StageTimeline } from '@/components/liff/stage-timeline';
import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht, thaiDate } from '@/lib/format';
import { activeMembership, liffUser } from '@/lib/liff';
import { changeNote, STAGE_LABEL, STAGE_TONE, stage } from '@/lib/liff-needs';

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
    <LiffFrame
      title={t.title}
      back="/liff"
      footer={
        <Link href="/liff/request" className={primaryCls}>
          {t.new}
        </Link>
      }
    >
      <div className="flex flex-wrap gap-2">
        {(Object.keys(t.tabs) as Tab[]).map((k) => (
          <Chip
            key={k}
            href={k === 'all' ? '/liff/requests' : `/liff/requests?tab=${k}`}
            active={tab === k}
          >
            {t.tabs[k]}
          </Chip>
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
          <Card key={n.id}>
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="text-ink-muted">{thaiDate(n.createdAt)}</span>
              <Badge tone={STAGE_TONE[s]}>{STAGE_LABEL[s]}</Badge>
            </div>
            <b className="text-[16px]">{n.title}</b>
            {(s === 'endorse' || s === 'review') && <StageTimeline n={n} />}
            {s === 'changes' && (
              <>
                {note && (
                  <p className="rounded-md bg-ground p-3 text-[14px]">&ldquo;{note}&rdquo;</p>
                )}
                <Link href={`/liff/request?edit=${n.id}`} className="font-semibold">
                  {t.edit}
                </Link>
              </>
            )}
            {s === 'draft' && (
              <Link href={`/liff/request?edit=${n.id}`} className="font-semibold">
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
    </LiffFrame>
  );
}

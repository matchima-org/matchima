import {
  NEED_CATEGORY_SHORT,
  type SanghaNeedRow,
  type SanghaTempleProfile,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, LiffFrame, Notice, primaryCls } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { IconPlusLine } from '@/components/liff/icons';
import { StageBadge } from '@/components/liff/stage-badge';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht } from '@/lib/format';
import { activeMembership, liffUser } from '@/lib/liff';
import { cn } from '@/lib/cn';
import { changeNote, stage } from '@/lib/liff-needs';

export const metadata: Metadata = { title: 'งานของวัด' };
export const dynamic = 'force-dynamic';

type Tab = 'all' | 'endorse' | 'open' | 'proof';

/** UI-T1-Home: steward / abbot temple home. */
export default async function TempleHome({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; temple?: string }>;
}) {
  const t = th.liff.temple;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title="งานของวัด">
        <LiffLogin />
      </LiffFrame>
    );
  const sp = await searchParams;
  const m = activeMembership(me, sp.temple);
  if (!m) redirect('/liff/verify');
  const tab: Tab = sp.tab === 'endorse' || sp.tab === 'open' || sp.tab === 'proof' ? sp.tab : 'all';
  const [profile, rows, { blocked }] = await Promise.all([
    api<SanghaTempleProfile>(`/temples/${m.templeId}/profile`, { auth: true }),
    api<SanghaNeedRow[]>(`/sangha/temples/${m.templeId}/needs`, { auth: true }),
    api<{ blocked: boolean }>(`/sangha/temples/${m.templeId}/blocked`, { auth: true }),
  ]);
  const isAbbot = m.position === 'ABBOT';
  const isSteward = m.position === 'STEWARD';
  const todo = rows.filter((n) => stage(n) === 'proof');
  const endorseCount = rows.filter((n) => stage(n) === 'endorse').length;
  const list = rows.filter((n) => tab === 'all' || stage(n) === tab);
  const positions = th.liff.verify.positions;

  return (
    <LiffFrame className="gap-0 p-0">
      <div className="flex items-center gap-3 bg-brand-maroon px-4 py-5 text-brand-cream">
        <span
          aria-hidden="true"
          className="h-[52px] w-[52px] flex-none rounded-full bg-maroon-card"
        />
        <div className="flex min-w-0 flex-col">
          <h1 className="font-sans text-[18px] font-bold leading-[1.6] text-ground">
            {profile.name}
          </h1>
          <span className="text-[13px]">
            {t.roleLine(positions[m.position])}
            <Badge
              tone="verified"
              className={cn(profile.status !== 'VERIFIED' && 'border-border bg-surface text-ink')}
            >
              {profile.status === 'VERIFIED' ? t.templeVerified : t.templePending}
            </Badge>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-[14px] p-4">
        {blocked && <Notice tone="alert">{t.blocked}</Notice>}
        {isSteward && todo.length > 0 && (
          <div className="flex flex-col gap-2 rounded-[16px] border-2 border-alert bg-surface p-4">
            <b className="text-[16px] text-alert">{t.todo(todo.length)}</b>
            {todo.map((n) => (
              <span key={n.id} className="text-[14px]">
                {t.todoLine(n.title, n.daysLeft)}
              </span>
            ))}
            <Link
              href={`/liff/temple/proof/${todo[0]!.id}`}
              className={cn(primaryCls, 'min-h-[48px] text-[15px]')}
            >
              {t.proofNow}
            </Link>
          </div>
        )}
        {isAbbot && endorseCount > 0 && (
          <Link href="/liff/temple/endorse" className={primaryCls}>
            {t.endorseQueue(endorseCount)}
          </Link>
        )}
        {!isAbbot && !blocked && profile.status === 'VERIFIED' && (
          <Link href="/liff/temple/new" className={cn(primaryCls, 'gap-2')}>
            <IconPlusLine size={20} />
            {t.newNeed}
          </Link>
        )}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(t.tabs) as Tab[]).map((k) => (
            <Link
              key={k}
              href={k === 'all' ? '/liff/temple' : `/liff/temple?tab=${k}`}
              scroll={false}
              aria-current={tab === k ? 'true' : undefined}
              className={cn(
                'inline-flex min-h-[38px] items-center whitespace-nowrap rounded-[19px] border px-[14px] text-[14px] no-underline',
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
            <Card key={n.id} className="gap-[6px] rounded-[16px]">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="text-ink-muted">{NEED_CATEGORY_SHORT[n.category]}</span>
                <StageBadge stage={s} />
              </div>
              <b className="text-[16px]">{n.title}</b>
              {s === 'endorse' && (
                <span className="text-[13px] text-ink-muted">
                  {t.waitingAbbot(n.createdByName)}
                </span>
              )}
              {note && <span className="text-[13px] text-ink-muted">{note}</span>}
              {n.type !== 'SERVICE' && ['open', 'proof', 'closed'].includes(s) && (
                <>
                  <ProgressBar raised={n.raisedSatang} target={n.targetSatang} />
                  <span className="text-[13px] text-ink-muted">
                    {baht(n.raisedSatang)} / {baht(n.targetSatang)} บาท · {t.checkedFromSlips}
                  </span>
                </>
              )}
              {s === 'proof' && isSteward && (
                <Link href={`/liff/temple/proof/${n.id}`} className="font-semibold">
                  {t.proofNow}
                </Link>
              )}
              {s === 'endorse' && isAbbot && (
                <Link href={`/liff/temple/endorse?id=${n.id}`} className="font-semibold">
                  {th.liff.endorse.endorse}
                </Link>
              )}
            </Card>
          );
        })}
        <Link href="/liff/temple/members" className="self-start text-[14px] font-semibold">
          {t.members}
        </Link>
      </div>
    </LiffFrame>
  );
}

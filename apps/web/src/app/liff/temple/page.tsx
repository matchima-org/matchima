import {
  NEED_CATEGORY_LABEL,
  type SanghaNeedRow,
  type SanghaTempleProfile,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, LiffFrame, Notice, primaryCls } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht } from '@/lib/format';
import { activeMembership, liffUser } from '@/lib/liff';
import { changeNote, STAGE_LABEL, STAGE_TONE, stage } from '@/lib/liff-needs';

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
    <LiffFrame>
      <div className="-mx-4 -mt-4 flex items-center gap-3 bg-maroon-deep px-4 py-5 text-brand-cream">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-brand-cream text-[20px] font-bold text-maroon-raised"
        >
          {profile.name.replace(/^(วัด|สำนักสงฆ์|ที่พักสงฆ์)/, '').charAt(0) || profile.name.charAt(0)}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[22px] text-brand-cream">{profile.name}</h1>
          <span className="text-[14px] text-brand-cream/85">
            {t.roleLine(positions[m.position], profile.status === 'VERIFIED')}
          </span>
        </div>
      </div>
      {blocked && <Notice tone="alert">{t.blocked}</Notice>}
      {isSteward && todo.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border-2 border-alert bg-surface p-[14px]">
          <b className="text-alert">{t.todo(todo.length)}</b>
          {todo.map((n) => (
            <span key={n.id} className="text-[14px]">
              {t.todoLine(n.title, n.daysLeft)}
            </span>
          ))}
          <Link href={`/liff/temple/proof/${todo[0]!.id}`} className={primaryCls}>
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
        <Link href="/liff/temple/new" className={primaryCls}>
          + {t.newNeed}
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(t.tabs) as Tab[]).map((k) => (
          <Chip
            key={k}
            href={k === 'all' ? '/liff/temple' : `/liff/temple?tab=${k}`}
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
              <span className="text-ink-muted">{NEED_CATEGORY_LABEL[n.category]}</span>
              <Badge tone={STAGE_TONE[s]}>{STAGE_LABEL[s]}</Badge>
            </div>
            <b className="text-[16px]">{n.title}</b>
            {s === 'endorse' && (
              <span className="text-[14px] text-ink-muted">{t.waitingAbbot(n.createdByName)}</span>
            )}
            {note && <span className="text-[14px] text-ink-muted">{note}</span>}
            {n.type !== 'SERVICE' && ['open', 'proof', 'closed'].includes(s) && (
              <>
                <ProgressBar raised={n.raisedSatang} target={n.targetSatang} />
                <span className="text-[14px] text-ink-muted">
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
    </LiffFrame>
  );
}

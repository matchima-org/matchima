import type { SanghaTempleProfile } from '@sahadhammika/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LiffFrame, Notice } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { NeedForm } from '@/components/liff/need-form';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { activeMembership, liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.newNeed.title };
export const dynamic = 'force-dynamic';

/** UI-T2-NewNeed. */
export default async function NewNeedPage() {
  const t = th.liff.newNeed;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title={t.title}>
        <LiffLogin />
      </LiffFrame>
    );
  const m = activeMembership(me);
  if (!m) redirect('/liff/verify');
  const [p, { blocked }] = await Promise.all([
    api<SanghaTempleProfile>(`/temples/${m.templeId}/profile`, { auth: true }),
    api<{ blocked: boolean }>(`/sangha/temples/${m.templeId}/blocked`, { auth: true }),
  ]);
  const r = p.receiver;
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return (
    <LiffFrame title={t.title} back="/liff/temple">
      {m.position === 'ABBOT' ? (
        <Notice>เจ้าอาวาสรับรองรายการที่พระลูกวัดหรือไวยาวัจกรแจ้ง จึงไม่แจ้งรายการเอง</Notice>
      ) : blocked ? (
        <Notice tone="alert">{th.liff.temple.blocked}</Notice>
      ) : (
        <NeedForm
          templeId={m.templeId}
          minDeadline={tomorrow}
          account={
            r ? (
              <>
                <div>
                  {r.accountName} · {r.bankName} ···{r.accountNumberLast4}
                </div>
                <div className="text-ink-muted">
                  {t.accountFrom(th.liff.members.eDonation(r.eDonationEnrolled, r.foundationName))}
                </div>
              </>
            ) : (
              <div className="text-alert">ยังไม่มีบัญชีรับเงินที่ตรวจแล้ว</div>
            )
          }
        />
      )}
    </LiffFrame>
  );
}

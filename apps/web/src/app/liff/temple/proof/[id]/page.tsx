import type { SanghaNeedRow } from '@sahadhammika/shared';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { LiffFrame, Notice } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { ProofForm } from '@/components/liff/proof-form';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht } from '@/lib/format';
import { liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: 'แนบหลักฐาน' };
export const dynamic = 'force-dynamic';

/** UI-T4-Proof (stewards only; the api enforces it too). */
export default async function ProofPage({ params }: { params: Promise<{ id: string }> }) {
  const t = th.liff.proof;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title="แนบหลักฐาน">
        <LiffLogin />
      </LiffFrame>
    );
  const m = me.memberships.find((x) => x.active && x.position === 'STEWARD');
  if (!m) redirect('/liff/temple');
  const { id } = await params;
  const n = (
    await api<SanghaNeedRow[]>(`/sangha/temples/${m.templeId}/needs`, { auth: true })
  ).find((r) => r.id === id);
  if (!n) notFound();
  return (
    <LiffFrame title={t.title(n.title)} back="/liff/temple">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="text-[18px] font-semibold">{baht(n.raisedSatang)}</div>
          <div className="text-[12px] text-ink-muted">{t.received}</div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="text-[18px] font-semibold">{n.donorCount}</div>
          <div className="text-[12px] text-ink-muted">{t.donors}</div>
        </div>
        <div
          className={`rounded-lg border bg-surface p-3 ${n.proofOverdue ? 'border-alert text-alert' : 'border-line'}`}
        >
          <div className="text-[18px] font-semibold">{n.daysLeft ?? '–'}</div>
          <div className="text-[12px]">{t.due(n.daysLeft)}</div>
        </div>
      </div>
      {['FUNDED', 'EXPIRED', 'FULFILLED'].includes(n.status) ? (
        <ProofForm needId={n.id} material={n.type === 'MATERIAL'} raisedSatang={n.raisedSatang} />
      ) : (
        <Notice>รายการนี้ยังไม่ต้องส่งหลักฐาน</Notice>
      )}
    </LiffFrame>
  );
}

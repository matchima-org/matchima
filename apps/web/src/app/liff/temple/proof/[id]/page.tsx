import type { SanghaNeedRow } from '@matchima/shared';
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
  const due = t.due(n.daysLeft);
  return (
    <LiffFrame title={t.title(n.title)} back="/liff/temple" className="gap-[18px] pt-5">
      <div className="grid grid-cols-3 gap-2 rounded-[18px] bg-brand-maroon p-[18px] text-center text-brand-cream">
        <div>
          <div className="text-[20px] font-semibold text-ground">{baht(n.raisedSatang)}</div>
          <span className="text-[12px]">{t.received}</span>
        </div>
        <div>
          <div className="text-[20px] font-semibold text-ground">{n.donorCount}</div>
          <span className="text-[12px]">{t.donors}</span>
        </div>
        <div>
          <div className="text-[20px] font-semibold text-ground">{due[0]}</div>
          <span
            className={n.proofOverdue ? 'text-[12px] font-bold text-alert-on-dark' : 'text-[12px]'}
          >
            {due[1]}
          </span>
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

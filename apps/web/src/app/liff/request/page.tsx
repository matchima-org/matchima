import type { SanghaNeedRow } from '@matchima/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LiffFrame, Notice } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { RequestForm } from '@/components/liff/request-form';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { activeMembership, liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.request.title };
export const dynamic = 'force-dynamic';

/** UI-Mobile-MonkRequest (new, or edit after "ขอข้อมูลเพิ่ม"). */
export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const t = th.liff.request;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title={t.title}>
        <LiffLogin />
      </LiffFrame>
    );
  const m = activeMembership(me);
  if (!m) redirect('/liff/verify');
  const editId = (await searchParams).edit;
  const [{ blocked }, rows] = await Promise.all([
    api<{ blocked: boolean }>(`/sangha/temples/${m.templeId}/blocked`, { auth: true }),
    editId
      ? api<SanghaNeedRow[]>(`/sangha/temples/${m.templeId}/needs`, { auth: true })
      : Promise.resolve([]),
  ]);
  const edit = rows.find((r) => r.id === editId && r.createdById === me.id) ?? null;
  return (
    <LiffFrame title={t.title} back="/liff/requests" className="pt-5">
      {blocked && !edit ? (
        <Notice tone="alert">{t.blocked}</Notice>
      ) : (
        <RequestForm templeId={m.templeId} edit={edit} />
      )}
    </LiffFrame>
  );
}

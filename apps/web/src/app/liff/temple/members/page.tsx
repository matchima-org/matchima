import type { SanghaTempleProfile, TempleMemberRow } from '@matchima/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LiffFrame } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { InvitePanel, PendingPanel } from '@/components/liff/members-panel';
import { Badge } from '@/components/ui/badge';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.members.title };
export const dynamic = 'force-dynamic';

/** UI-T5-Temple: temple facts, receiving account (read-only: changes need 2 Verifiers), members, invite code. */
export default async function MembersPage() {
  const t = th.liff.members;
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame title={t.title}>
        <LiffLogin />
      </LiffFrame>
    );
  const m = me.memberships.find(
    (x) => x.active && (x.position === 'ABBOT' || x.position === 'STEWARD'),
  );
  if (!m) redirect('/liff');
  const [p, members] = await Promise.all([
    api<SanghaTempleProfile>(`/temples/${m.templeId}/profile`, { auth: true }),
    api<TempleMemberRow[]>(`/temples/${m.templeId}/members`, { auth: true }),
  ]);
  const pos = th.liff.verify.positions;
  const r = p.receiver;
  return (
    <LiffFrame title={t.title} back="/liff/temple" className="gap-4">
      <div className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-surface p-[18px]">
        <div className="flex items-center justify-between gap-2">
          <b className="text-[18px]">{p.name}</b>
          {p.status === 'VERIFIED' && <Badge tone="verified">ผ่านการตรวจ</Badge>}
        </div>
        <span className="text-ink-muted">
          {p.district} {p.province} · {th.liff.register.kinds[p.kind]}
        </span>
        {r && (
          <>
            <span>
              {t.account}: {r.accountName} · {r.bankName} ···{r.accountNumberLast4}
            </span>
            <span>e-Donation: {t.eDonation(r.eDonationEnrolled, r.foundationName)}</span>
          </>
        )}
        <span className="text-[13px] text-ink-muted">{t.twoPerson}</span>
      </div>
      <PendingPanel
        templeId={p.id}
        pending={members.filter((x) => x.status === 'PENDING')}
        isAbbot={m.position === 'ABBOT'}
      />
      <section className="flex flex-col">
        <h2 className="mb-1 font-sans text-[16px] font-bold">{t.members}</h2>
        <ul className="flex flex-col">
          {members
            .filter((x) => x.status === 'APPROVED')
            .map((x) => (
              <li
                key={x.id}
                className="flex items-center justify-between gap-3 border-b border-line py-3"
              >
                <span className="flex min-w-0 items-center gap-[10px]">
                  <span aria-hidden="true" className="h-9 w-9 flex-none rounded-full bg-line" />
                  <span className="truncate">{x.displayName}</span>
                </span>
                <span className="flex-none text-[14px] text-ink-muted">
                  {pos[x.position]}
                  {x.identityStatus && x.identityStatus !== 'APPROVED'
                    ? ` · ${t.identityPending}`
                    : ''}
                </span>
              </li>
            ))}
        </ul>
      </section>
      {m.position === 'ABBOT' && <InvitePanel templeId={p.id} templeName={p.name} />}
    </LiffFrame>
  );
}

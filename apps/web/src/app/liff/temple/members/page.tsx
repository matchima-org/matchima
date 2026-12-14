import type { SanghaTempleProfile, TempleMemberRow } from '@matchima/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LiffFrame } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { MembersPanel } from '@/components/liff/members-panel';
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
    <LiffFrame title={t.title} back="/liff/temple">
      <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-[14px]">
        <div className="flex items-center gap-2">
          <b className="text-[18px]">{p.name}</b>
          {p.status === 'VERIFIED' && <Badge tone="verified">ผ่านการตรวจ</Badge>}
        </div>
        <span className="text-[14px] text-ink-muted">
          {p.district} {p.province} · {th.liff.register.kinds[p.kind]}
        </span>
        {r && (
          <span className="text-[14px]">
            {t.account}: {r.accountName} · {r.bankName} ···{r.accountNumberLast4} · e-Donation:{' '}
            {t.eDonation(r.eDonationEnrolled, r.foundationName)}
          </span>
        )}
        <span className="text-[13px] text-ink-muted">{t.twoPerson}</span>
      </div>
      <MembersPanel
        templeId={p.id}
        templeName={p.name}
        pending={members.filter((x) => x.status === 'PENDING')}
        isAbbot={m.position === 'ABBOT'}
      />
      <section className="flex flex-col gap-2">
        <h2 className="text-[18px]">{t.members}</h2>
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {members
            .filter((x) => x.status === 'APPROVED')
            .map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-[14px] py-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-sand font-bold text-kasaya-deep"
                >
                  {x.displayName.charAt(0)}
                </span>
                <b className="min-w-0 flex-1 truncate">{x.displayName}</b>
                <span className="text-[14px] text-ink-muted">
                  {pos[x.position]}
                  {x.identityStatus && x.identityStatus !== 'APPROVED'
                    ? ` · ${t.identityPending}`
                    : ''}
                </span>
              </li>
            ))}
        </ul>
      </section>
    </LiffFrame>
  );
}

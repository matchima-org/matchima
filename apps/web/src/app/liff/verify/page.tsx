import type { Metadata } from 'next';
import Link from 'next/link';
import { LiffFrame, Notice, secondaryCls } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { VerifyForm } from '@/components/liff/verify-form';
import { th } from '@/i18n/th';
import { activeMembership, liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.verify.title };
export const dynamic = 'force-dynamic';

type Pos = 'MONK' | 'ABBOT' | 'NOVICE' | 'STEWARD';

/** UI-M0-Verify. */
export default async function VerifyPage() {
  const me = await liffUser();
  const t = th.liff.verify;
  if (!me)
    return (
      <LiffFrame title={t.title} back="/liff/role">
        <LiffLogin />
      </LiffFrame>
    );
  const active = activeMembership(me);
  const pending = me.memberships.find(
    (m) => m.status === 'PENDING' || (m.status === 'APPROVED' && !m.active),
  );
  return (
    <LiffFrame title={t.title} back="/liff/role" className="gap-[18px] pt-5">
      {active ? (
        <>
          <Notice tone="ok">
            {t.active} · {active.templeName} · {t.positions[active.position]}
          </Notice>
          <Link href="/liff" className={secondaryCls}>
            {th.liff.nav.home}
          </Link>
        </>
      ) : (
        <>
          {pending && (
            <Notice>
              {t.status}: {pending.templeName} · {t.pending}
            </Notice>
          )}
          <VerifyForm
            pending={
              pending
                ? {
                    templeId: pending.templeId,
                    templeName: pending.templeName,
                    position: pending.position as Pos,
                  }
                : null
            }
          />
        </>
      )}
    </LiffFrame>
  );
}

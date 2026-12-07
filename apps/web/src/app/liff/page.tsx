import { redirect } from 'next/navigation';
import { LiffFrame } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { Lockup } from '@/components/ui/logo';
import { activeMembership, liffUser } from '@/lib/liff';

export const dynamic = 'force-dynamic';

/** LIFF entry: sign in, then route by the user's L0 choice and verified sangha membership. */
export default async function LiffHome() {
  const me = await liffUser();
  if (!me)
    return (
      <LiffFrame className="items-center justify-center gap-6">
        <Lockup />
        <LiffLogin />
      </LiffFrame>
    );
  if (!me.roleIntent) redirect('/liff/role');
  if (me.roleIntent === 'SANGHA') {
    const m = activeMembership(me);
    if (!m) redirect('/liff/verify');
    redirect(m.position === 'MONK' || m.position === 'NOVICE' ? '/liff/requests' : '/liff/temple');
  }
  redirect('/liff/merit');
}

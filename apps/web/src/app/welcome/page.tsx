import { CONSENT_VERSION, type AccountView } from '@matchima/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { WelcomeForm } from '@/components/account/welcome-form';
import { Shell } from '@/components/site/shell';
import { account } from '@/i18n/th-account';
import { api, ApiError } from '@/lib/api';

const t = account.welcome;
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** /welcome (boards MC-Onboard · MC-Onboard-M). Board step 2 is not designed, so this is the only step. */
export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ consent?: string }>;
}) {
  const consent = (await searchParams).consent === CONSENT_VERSION ? CONSENT_VERSION : null;
  let a: AccountView;
  try {
    a = await api<AccountView>('/me/account', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      redirect(
        `/login?next=${encodeURIComponent(`/welcome${consent ? `?consent=${consent}` : ''}`)}`,
      );
    throw e;
  }
  return (
    <Shell next="/welcome">
      <div className="mx-auto my-0 flex w-full max-w-[560px] flex-col gap-[14px] px-4 pb-8 pt-[22px] md:my-14 md:rounded-[18px] md:border md:border-line md:bg-surface md:p-8">
        <h1 className="text-[26px] font-semibold leading-[1.35]">{t.title}</h1>
        <p className="text-[15px] text-ink-muted">{t.sub}</p>
        <WelcomeForm name={a.displayName} notify={a.notify} consentVersion={consent} />
      </div>
    </Shell>
  );
}

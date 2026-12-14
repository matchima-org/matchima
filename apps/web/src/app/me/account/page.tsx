import type { AccountView } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DataCard, NotifyCard, ProfileCard } from '@/components/account/account-sections';
import { LogoutButton } from '@/components/account/logout-button';
import { MeTabs } from '@/components/account/me-tabs';
import { Shell } from '@/components/site/shell';
import { account } from '@/i18n/th-account';
import { api, ApiError } from '@/lib/api';

const t = account.acc;
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** /me/account (boards MC-Account · MC-Account-M). */
export default async function Account() {
  let a: AccountView;
  try {
    a = await api<AccountView>('/me/account', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect('/login?next=%2Fme%2Faccount');
    throw e;
  }
  const sangha = a.roles.some((r) => r !== 'DONOR' && r !== 'VERIFIER');
  return (
    <Shell next="/me/account">
      <div className="wrap flex flex-col gap-5 py-10 lg:py-14">
        <MeTabs />
        <h1 className="text-[28px] leading-[1.35]">{t.title}</h1>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <ProfileCard a={a} />
          <NotifyCard a={a} />
          <section
            aria-labelledby="roles"
            className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 md:p-5"
          >
            <h2 id="roles" className="font-sans text-[18px] font-semibold">
              {t.rolesTitle}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div>
                <b>{t.lay[0]}</b>
                <p className="text-[14px] text-ink-muted">{t.lay[1]}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <b>{t.sangha[0]}</b>
                <p className="text-[14px] text-ink-muted">{t.sangha[1]}</p>
              </div>
              {sangha ? (
                <span className="text-[14px] font-semibold text-bodhi">{t.sanghaActive}</span>
              ) : (
                <Link
                  href="/liff/role"
                  className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:text-ink"
                >
                  {t.askRole}
                </Link>
              )}
            </div>
          </section>
          <div id="data">
            <DataCard a={a} />
          </div>
        </div>
        <div>
          <LogoutButton />
        </div>
      </div>
    </Shell>
  );
}

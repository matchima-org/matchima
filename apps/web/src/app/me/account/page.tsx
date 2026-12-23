import { type AccountView, boardEnabled } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DataCard, NotifyCard, ProfileCard, rowCls } from '@/components/account/account-sections';
import { LogoutButton } from '@/components/account/logout-button';
import { MeTabs } from '@/components/account/me-tabs';
import { Shell } from '@/components/site/shell';
import { account } from '@/i18n/th-account';
import { isSangha } from '@/lib/account-roles';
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
  const sangha = isSangha(a.roles);
  return (
    <Shell next="/me/account">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-14 pt-8 md:px-6">
        <h1 className="text-[26px] leading-[1.35] md:text-[30px]">{account.me.title}</h1>
        <MeTabs board={boardEnabled()} />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <ProfileCard a={a} />
          <NotifyCard a={a} />
          <section
            aria-labelledby="roles"
            className="flex flex-col gap-[14px] rounded-[18px] border border-line bg-surface p-6"
          >
            <h2
              id="roles"
              className="font-serif text-[22px] font-bold leading-[1.4] md:text-[20px]"
            >
              {t.rolesTitle}
            </h2>
            <div className={rowCls}>
              <div className="flex min-w-0 flex-1 flex-col">
                <b className="text-[15px]">{t.lay[0]}</b>
                <span className="text-[14px] text-ink-muted">{t.lay[1]}</span>
              </div>
            </div>
            <div className={rowCls}>
              <div className="flex min-w-0 flex-1 flex-col">
                <b className="text-[15px]">{t.sangha[0]}</b>
                <span className="text-[14px] text-ink-muted">{t.sangha[1]}</span>
              </div>
              {sangha ? (
                <span className="text-[14px] font-semibold text-bodhi">{t.sanghaActive}</span>
              ) : (
                <Link
                  href="/liff/role"
                  className="inline-flex min-h-touch flex-none items-center whitespace-nowrap text-[15px] font-semibold text-kasaya-deep underline hover:text-kasaya-deep"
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

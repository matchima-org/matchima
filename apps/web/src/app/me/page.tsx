import type { AccountView } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogoutButton } from '@/components/account/logout-button';
import { MeTabs } from '@/components/account/me-tabs';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { IconChevronRight } from '@/components/ui/icons';
import { account } from '@/i18n/th-account';
import { api, ApiError } from '@/lib/api';

const t = account.me;
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * /me (boards OnlineMeDesktop · OnlineMeDesktopPad · OnlineMe). Board rows without a working feature yet
 * (lessons in progress, bookmarks, AI history, practice log) are hidden, not shown empty (work order §3).
 */
export default async function Me() {
  let a: AccountView;
  try {
    a = await api<AccountView>('/me/account', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect('/login?next=%2Fme');
    throw e;
  }
  const sangha = a.roles.some((r) => r !== 'DONOR' && r !== 'VERIFIER');
  const rows: [readonly [string, string], string][] = [
    [t.giving, '/me/giving'],
    [t.account, '/me/account'],
    [t.data, '/me/account#data'],
    ...(sangha ? ([[t.sangha, '/liff']] as [readonly [string, string], string][]) : []),
  ];
  return (
    <Shell next="/me">
      <Hero eyebrow={t.title} title={a.displayName} lead={t.lineNote} />
      <div className="wrap flex flex-col gap-6 py-8 lg:py-12">
        <MeTabs />
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map(([[title, sub], href]) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-2 text-ink no-underline hover:text-ink"
              >
                <span className="flex flex-col">
                  <b>{title}</b>
                  <span className="text-[14px] text-ink-muted">{sub}</span>
                </span>
                <IconChevronRight size={18} />
              </Link>
            </li>
          ))}
        </ul>
        <div>
          <LogoutButton />
        </div>
      </div>
    </Shell>
  );
}

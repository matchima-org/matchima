import { type AccountView, boardEnabled } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shell } from '@/components/site/shell';
import { IconChevronRight } from '@/components/ui/icons';
import { account } from '@/i18n/th-account';
import { board } from '@/i18n/th-board';
import { isSangha } from '@/lib/account-roles';
import { api, ApiError } from '@/lib/api';
import { mineHref } from '@/lib/board/text';
import { csrfToken } from '@/lib/csrf';

const t = account.me;
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

const card =
  'flex min-h-[94px] w-full items-center justify-between gap-4 rounded-[14px] border border-line bg-surface px-5 py-[14px] text-left text-ink no-underline hover:text-ink';

/**
 * /me (boards OnlineMeDesktop · OnlineMeDesktopPad · OnlineMe): avatar + name band, then "บัญชีและข้อมูล" as separate
 * cards. Board sections without a working feature yet (lessons in progress, bookmarks, AI history, practice log)
 * are hidden, not shown empty (work order §3). The board has no tab bar here; "บุญของฉัน" stays as the first card
 * so the giving history is still one tap away.
 */
export default async function Me() {
  let a: AccountView;
  try {
    a = await api<AccountView>('/me/account', { auth: true });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect('/login?next=%2Fme');
    throw e;
  }
  const csrf = await csrfToken();
  const rows: [readonly [string, string], string][] = [
    [t.giving, '/me/giving'],
    ...(boardEnabled()
      ? ([[board.account, mineHref('threads')]] as [readonly [string, string], string][])
      : []),
    [t.account, '/me/account'],
    [t.data, '/me/account#data'],
    ...(isSangha(a.roles) ? ([[t.sangha, '/liff']] as [readonly [string, string], string][]) : []),
  ];
  return (
    <Shell next="/me">
      <section
        data-testid="hero"
        className="md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))]"
      >
        <div className="wrap flex flex-col max-md:pt-6 md:flex-row md:items-center md:gap-4 md:py-10">
          <span
            aria-hidden
            className="relative z-10 flex h-16 w-16 flex-none items-center justify-center rounded-full bg-sand text-[21px] font-bold text-kasaya-deep max-md:-mb-2 md:bg-surface/[.12] md:text-surface"
          >
            {Array.from(a.displayName)[0]}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-[2px] bg-maroon-deep py-7 pt-9 text-surface [clip-path:inset(0_-100vmax)] shadow-[0_0_0_100vmax_var(--maroon-deep)] md:bg-transparent md:py-0 md:shadow-none">
            <span className="text-[14px] font-bold md:text-[15px]">{t.title}</span>
            <h1 className="font-serif text-[26px] font-bold leading-[1.35] text-surface md:text-[30px]">
              {a.displayName}
            </h1>
            <span className="text-[14px] text-surface/[.82] md:text-[15px]">{t.lineNote}</span>
          </div>
        </div>
      </section>
      <div className="wrap flex flex-col gap-[18px] py-8 lg:py-12">
        <h2 className="font-serif text-[21px] font-bold leading-[1.4] md:text-[24px]">
          {t.accountTitle}
        </h2>
        <ul className="flex flex-col gap-[10px]">
          {rows.map(([[title, sub], href]) => (
            <li key={href}>
              <Link href={href} className={card}>
                <span className="flex min-w-0 flex-col gap-[2px]">
                  <b className="text-[14px] md:text-[15px]">{title}</b>
                  <span className="text-[13px] text-ink-muted md:text-[14px]">{sub}</span>
                </span>
                <IconChevronRight size={18} className="flex-none" />
              </Link>
            </li>
          ))}
          <li>
            <div className={card}>
              <span className="flex min-w-0 flex-col gap-[2px]">
                <b className="text-[14px] md:text-[15px]">{t.lang[0]}</b>
                <span className="text-[13px] text-ink-muted md:text-[14px]">{t.lang[1]}</span>
              </span>
            </div>
          </li>
          <li>
            <form action="/auth/logout" method="post">
              <input type="hidden" name="csrf" value={csrf} />
              <button className={card}>
                <b className="text-[14px] md:text-[15px]">{t.logout}</b>
              </button>
            </form>
          </li>
        </ul>
      </div>
    </Shell>
  );
}

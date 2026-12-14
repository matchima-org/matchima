import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { Mark } from '@/components/ui/logo';
import { account } from '@/i18n/th-account';
import { lineLoginHref } from '@/lib/login-url';
import { safeNext } from '@/lib/safe-next';

const t = account.login;
export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** /login (boards OnlineLoginDesktop · OnlineLoginDesktopPad · OnlineLogin · OnlineStateBrowser). */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const guest = /^\/(me|welcome)(\/|$|\?)/.test(next) ? '/' : next;
  return (
    <Shell next={next}>
      <div className="mx-auto my-0 flex w-full max-w-[560px] flex-col gap-5 px-5 py-12 md:my-16 md:rounded-[24px] md:border md:border-line md:bg-surface md:p-9 items-center text-center md:items-start md:text-left">
        <Mark size={64} />
        <h1 className="text-[28px] leading-[1.35]">{t.title}</h1>
        <p className="text-ink-muted">{t.sub}</p>
        <a
          href={lineLoginHref(next)}
          className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-kasaya-deep font-semibold text-surface no-underline hover:text-surface"
        >
          {t.line}
        </a>
        <Link
          href={guest}
          className="flex min-h-touch w-full items-center justify-center rounded-full border border-border bg-surface font-semibold text-ink no-underline hover:text-ink"
        >
          {t.guest}
        </Link>
        <p className="text-[14px] text-ink-muted">{t.note}</p>
        <p className="text-[14px]">
          {t.noAccount}{' '}
          <Link href="/signup" className="font-semibold underline">
            {t.signup}
          </Link>
        </p>
      </div>
    </Shell>
  );
}

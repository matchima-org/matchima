import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { IconChat } from '@/components/ui/icons';
import { account } from '@/i18n/th-account';
import { lineLoginHref } from '@/lib/login-url';
import { safeNext } from '@/lib/safe-next';

const t = account.login;
export const metadata: Metadata = { title: t.title, robots: { index: false } };

/**
 * /login (boards OnlineLoginDesktop · OnlineLoginDesktopPad · OnlineStateBrowser). From 768px a 560px card with one
 * LINE button; on a phone the message sits in the middle and the two buttons are pinned to the bottom.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const guest = /^\/(me|welcome)(\/|$|\?)/.test(next) ? '/' : next;
  const line = lineLoginHref(next);
  return (
    <Shell next={next} className="flex flex-col">
      {/* Phone */}
      <div className="flex flex-1 flex-col gap-[14px] p-5 md:hidden">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
          <span className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-sand text-kasaya-deep">
            <IconChat size={40} />
          </span>
          <h1 className="text-[24px] leading-[1.4]">{t.mTitle}</h1>
          <p className="text-ink-muted">{t.mBody}</p>
        </div>
        <a
          href={line}
          className="flex h-[50px] items-center justify-center rounded-[12px] bg-kasaya-deep font-bold text-surface no-underline hover:text-surface"
        >
          {t.line}
        </a>
        <Link
          href={guest}
          className="flex h-[52px] items-center justify-center rounded-[12px] border border-border text-ink no-underline hover:text-ink"
        >
          {t.guest}
        </Link>
        <p className="text-center text-[14px]">
          {t.noAccount}{' '}
          <Link
            href="/signup"
            className="inline-flex min-h-touch items-center font-semibold underline"
          >
            {t.signup}
          </Link>
        </p>
      </div>
      {/* 768px and up */}
      <div className="hidden px-6 pb-[72px] pt-14 md:block">
        <section className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] rounded-[20px] border border-line bg-surface p-9">
          <header className="flex flex-col gap-[10px]">
            <h1 className="text-[30px] leading-[1.35]">{t.title}</h1>
            <p className="text-[19px] text-ink-muted">{t.sub}</p>
          </header>
          <a
            href={line}
            className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-kasaya-deep px-6 text-[15px] font-bold text-surface no-underline hover:text-surface"
          >
            {t.line}
          </a>
          <p className="text-[15px] text-ink-muted">{t.note}</p>
          <p className="text-[14px]">
            {t.noAccount}{' '}
            <Link
              href="/signup"
              className="inline-flex min-h-touch items-center font-semibold underline"
            >
              {t.signup}
            </Link>
          </p>
        </section>
      </div>
    </Shell>
  );
}

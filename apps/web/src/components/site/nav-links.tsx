'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { site } from '@/i18n/th-site';
import { cn } from '@/lib/cn';
import { IconBook, IconLibrary, IconLogin, IconPractice, IconSparkle, IconUser } from '../ui/icons';

/** The four approved main menus (MC-Decisions item 2). Giving is a header button, not a fifth menu. */
export const MAIN_NAV = [
  { href: '/pariyatti', label: site.nav.pariyatti, Icon: IconBook },
  { href: '/patipatti', label: site.nav.patipatti, Icon: IconPractice },
  { href: '/pativedha', label: site.nav.pativedha, Icon: IconSparkle },
  { href: '/knowledge', label: site.nav.knowledge, Icon: IconLibrary },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Desktop / iPad top menu (≥ 768px). */
export function TopNav() {
  const path = usePathname() ?? '/';
  return (
    <nav
      aria-label={site.nav.label}
      className="hidden min-w-0 flex-1 gap-[2px] self-stretch overflow-x-auto md:flex"
    >
      {MAIN_NAV.map(({ href, label }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center whitespace-nowrap px-2 text-[15px] font-semibold no-underline lg:px-[14px]',
              active
                ? 'text-ink shadow-[inset_0_-2px_0_var(--kasaya-deep)]'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Mobile bottom menu (< 768px): the four menus + sign in / mine (OnlineHomeV3M `.bn`).
 * `showAccount={false}` (SITE_MODE=preview) drops the sign-in / mine item.
 */
export function BottomNav({
  signedIn,
  showAccount = true,
}: {
  signedIn: boolean;
  showAccount?: boolean;
}) {
  const path = usePathname() ?? '/';
  const account = signedIn
    ? { href: '/me', label: site.nav.me, Icon: IconUser }
    : { href: '/login', label: site.nav.login, Icon: IconLogin };
  const items = showAccount ? [...MAIN_NAV, account] : [...MAIN_NAV];
  return (
    <nav
      aria-label={site.nav.label}
      data-testid="bottom-nav"
      className={cn(
        'sticky bottom-0 z-20 grid border-t border-line bg-surface px-[2px] pb-[max(4px,env(safe-area-inset-bottom))] pt-1 shadow-[0_-4px_16px_rgba(20,32,27,.06)] md:hidden',
        showAccount ? 'grid-cols-5' : 'grid-cols-4',
      )}
    >
      {items.map(({ href, label, Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-[60px] flex-col items-center justify-center gap-[2px] text-[13px] font-semibold no-underline',
              active ? 'text-ink' : 'text-ink-muted hover:text-ink-muted',
            )}
          >
            <span
              className={cn(
                'flex h-[30px] w-[52px] items-center justify-center rounded-full',
                active && 'bg-sand',
              )}
            >
              <Icon size={24} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

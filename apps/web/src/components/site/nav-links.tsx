'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { site } from '@/i18n/th-site';
import { cn } from '@/lib/cn';
import { IconCap, IconLibrary, IconLogin, IconTarget, IconUser, IconWheel } from '../ui/icons';

/** The four approved main menus (MC-Decisions item 2). Giving is a header button, not a fifth menu. */
export const MAIN_NAV = [
  { href: '/pariyatti', label: site.nav.pariyatti, Icon: IconCap },
  { href: '/patipatti', label: site.nav.patipatti, Icon: IconTarget },
  { href: '/pativedha', label: site.nav.pativedha, Icon: IconWheel },
  { href: '/knowledge', label: site.nav.knowledge, Icon: IconLibrary },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
/** The menu the page belongs to. กระทู้ของฉัน (/me/board) is part of ปฏิเวธ (MC-Board-Mine, MC-Board-Notif). */
const usePlace = () => {
  const path = usePathname() ?? '/';
  return isActive(path, '/me/board') ? '/pativedha/board' : path;
};

/** Desktop / iPad top menu (≥ 768px). */
export function TopNav() {
  const path = usePlace();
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
              'flex items-center whitespace-nowrap px-2 text-[15px] font-bold no-underline lg:px-[14px]',
              active
                ? 'text-ink shadow-[inset_0_-3px_0_var(--kasaya-deep)]'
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
 * ร่วมบุญ in the header: filled while the reader is in the giving section (UI-Web-*, UI-M-*, MC-Give). `bar`: beside a
 * phone title bar it is one size larger than beside the logo (OnlineAbout, UI-M-Need).
 */
export function GivingLink({ bar }: { bar: boolean }) {
  const path = usePathname() ?? '/';
  const here = isActive(path, '/giving');
  return (
    <Link
      href="/giving"
      aria-current={here ? 'page' : undefined}
      className={cn(
        'flex h-10 items-center whitespace-nowrap rounded-full px-[10px] text-[13px] font-semibold text-kasaya-deep no-underline shadow-[inset_0_0_0_1.5px_var(--kasaya-deep)] hover:text-kasaya-deep md:h-11 md:px-[18px] md:text-[15px] md:font-bold',
        bar && 'max-md:px-3 max-md:text-[14px]',
        here && 'bg-sand',
        // บุญของฉัน: on a phone it belongs to ร่วมบุญ (UI-M-MyGiving), from 768px to ของฉัน (MC-MyGiving)
        isActive(path, '/me/giving') && 'max-md:bg-sand',
      )}
    >
      {site.nav.giving}
    </Link>
  );
}

/**
 * ของฉัน in the header. From 768px it is filled in the member's own pages and while the account is being set up
 * (OnlineMeDesktop, MC-Account, MC-MyGiving, MC-Onboard) and an outline everywhere else (ReadDesk*, AskDesk*,
 * MC-Board*). On a phone it is the 40px initial circle (MC-Onboard-M).
 */
export function MeLink({ initial, className }: { initial: string; className?: string }) {
  const path = usePlace();
  const here = isActive(path, '/me');
  return (
    <Link
      href="/me"
      aria-current={here ? 'page' : undefined}
      className={cn(
        'flex h-10 items-center gap-[6px] whitespace-nowrap rounded-full border border-kasaya-warm bg-sand p-[3px] text-[15px] font-bold text-ink no-underline hover:text-ink md:h-11 md:py-0 md:pl-[14px] md:pr-[6px]',
        !here && path !== '/welcome' && 'md:border-line md:bg-transparent',
        className,
      )}
    >
      {/* The text is the link's name at every width (only drawn from md; phones show the initial). */}
      <span className="sr-only md:not-sr-only">{site.nav.me}</span>
      <span
        aria-hidden
        className="flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full bg-cream-soft text-[14px] text-kasaya-deep"
      >
        {initial}
      </span>
    </Link>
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
  const path = usePlace();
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
              'flex min-h-[60px] flex-col items-center justify-center gap-[2px] text-[13px] font-bold no-underline',
              active
                ? 'text-kasaya-deep hover:text-kasaya-deep'
                : 'text-ink-muted hover:text-ink-muted',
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

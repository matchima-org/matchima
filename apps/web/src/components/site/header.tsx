import Link from 'next/link';
import { site } from '@/i18n/th-site';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
import { Mark } from '../ui/logo';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { IconBack, IconSearch } from '../ui/icons';
import { GivingLink, MeLink, TopNav } from './nav-links';

/**
 * One header for every page (work order step 1, board OnlineHomeV3 / V3M / V3Pad):
 * logo · 4 menus · search · ร่วมบุญ · เข้าสู่ระบบ. Height 72px from 768px up, 56px below.
 * Logo icon 30px and wordmark 21px at every width.
 *
 * `bar` (owner 2026-12-21, MO-10-39): below 768px a deep page's header is its title bar, as the phone boards draw
 * it (OnlineAbout, TipiTreeM, AskMobileHome, UI-M-Need …): back · page title · search · ร่วมบุญ, same 56px height.
 * From 768px the logo header is unchanged.
 */
export async function SiteHeader({
  next = '/',
  bar,
  signInOnPhone = false,
}: {
  next?: string;
  bar?: { href: string; title: string };
  /** The giving overview pages: their bottom bar has no sign-in item, so the header keeps the button (UI-M-Home). */
  signInOnPhone?: boolean;
}) {
  const me = await currentUser();
  // SITE_MODE=preview: nobody can sign in, so the sign-in button is not shown
  const preview = isPreview();
  const initial = Array.from(me?.displayName.match(/\p{L}/u)?.[0] ?? site.nav.me)[0];
  const login = `/login?next=${encodeURIComponent(next)}`;
  return (
    <header
      data-testid="site-header"
      className="sticky top-0 z-30 flex h-14 items-center gap-[2px] border-b border-line bg-ground/95 px-[6px] backdrop-blur md:static md:h-[72px] md:gap-3 md:px-6 lg:gap-7 lg:px-10"
    >
      {bar && (
        <div data-testid="site-bar" className="flex min-w-0 flex-1 items-center gap-1 md:hidden">
          <Link
            href={bar.href}
            aria-label={th.back}
            className="flex h-11 w-11 flex-none items-center justify-center text-ink"
          >
            <IconBack />
          </Link>
          <span className="min-w-0 truncate font-serif text-[19px] font-bold leading-[1.3]">
            {bar.title}
          </span>
        </div>
      )}
      <Link
        href="/"
        data-testid="site-logo"
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 pl-[6px] text-ink no-underline hover:text-ink md:flex-none md:gap-[10px] md:pl-0',
          bar && 'max-md:hidden',
        )}
      >
        <Mark size={30} className="flex-none" />
        <span className="whitespace-nowrap font-serif text-[21px] font-semibold leading-none">
          {site.brand}
        </span>
      </Link>
      <TopNav />
      <div className="flex flex-none items-center gap-1 md:gap-2">
        <Link
          href="/search"
          aria-label={site.nav.search}
          className="flex h-11 w-9 items-center justify-center rounded-full text-ink md:w-11 md:border md:border-line"
        >
          <IconSearch size={20} />
        </Link>
        <GivingLink bar={Boolean(bar)} />
        {/* Below 414px the sign-in button is hidden (the bottom menu carries it); the signed-in state is the
            40px initial circle (board MC-Onboard-M). The giving overview pages keep it from 375px, as UI-M-Home
            draws it at 390: their bottom bar is the giving menu, and บุญของฉัน there asks for sign-in anyway. */}
        {preview ? null : me ? (
          <MeLink initial={initial ?? ''} className={cn(bar && 'max-md:hidden')} />
        ) : (
          <Link
            href={login}
            className={cn(
              'flex h-10 items-center whitespace-nowrap rounded-full bg-kasaya-deep px-[10px] text-[13px] font-bold text-surface no-underline hover:text-surface md:h-11 md:px-5 md:text-[15px]',
              signInOnPhone ? 'max-[374px]:hidden' : 'max-[413px]:hidden',
              bar && 'max-md:hidden',
            )}
          >
            {site.nav.login}
          </Link>
        )}
      </div>
    </header>
  );
}

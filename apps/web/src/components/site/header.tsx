import Link from 'next/link';
import { site } from '@/i18n/th-site';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
import { Mark } from '../ui/logo';
import { IconSearch } from '../ui/icons';
import { TopNav } from './nav-links';

/**
 * One header for every page (work order step 1, board OnlineHomeV3 / V3M / V3Pad):
 * logo · 4 menus · search · ร่วมบุญ · เข้าสู่ระบบ. Height 72px from 768px up, 56px below.
 * Logo icon 30px and wordmark 21px at every width.
 */
export async function SiteHeader({ next = '/' }: { next?: string }) {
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
      <Link
        href="/"
        data-testid="site-logo"
        className="flex min-w-0 flex-1 items-center gap-2 pl-[6px] text-ink no-underline hover:text-ink md:flex-none md:gap-[10px] md:pl-0"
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
        <Link
          href="/giving"
          className="flex h-10 items-center whitespace-nowrap rounded-full px-[10px] text-[13px] font-semibold text-kasaya-deep no-underline shadow-[inset_0_0_0_1.5px_var(--kasaya-deep)] hover:text-kasaya-deep md:h-11 md:px-[18px] md:text-[15px]"
        >
          {site.nav.giving}
        </Link>
        {/* Below 414px the sign-in button is hidden (the bottom menu carries it); the signed-in state is the
            40px initial circle (board MC-Onboard-M). */}
        {preview ? null : me ? (
          <Link
            href="/me"
            className="flex h-10 items-center gap-[6px] whitespace-nowrap rounded-full border border-kasaya-warm bg-sand p-[3px] text-[15px] font-bold text-ink no-underline hover:text-ink md:h-11 md:py-0 md:pl-[14px] md:pr-[6px]"
          >
            {/* The text is the link's name at every width (only drawn from md; phones show the initial). */}
            <span className="sr-only md:not-sr-only">{site.nav.me}</span>
            <span
              aria-hidden
              className="flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full bg-cream-soft text-[14px] text-kasaya-deep max-md:h-[32px] max-md:w-[32px]"
            >
              {initial}
            </span>
          </Link>
        ) : (
          <Link
            href={login}
            className="flex h-10 items-center whitespace-nowrap rounded-full bg-kasaya-deep px-[10px] max-[413px]:hidden text-[13px] font-semibold text-surface no-underline hover:text-surface md:h-11 md:px-5 md:text-[15px]"
          >
            {site.nav.login}
          </Link>
        )}
      </div>
    </header>
  );
}

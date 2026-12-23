import { cn } from '@/lib/cn';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
import { site } from '@/i18n/th-site';
import { AskFab } from './ask-fab';
import { BackBar } from './back-bar';
import { SiteFooter } from './footer';
import { SiteHeader } from './header';
import { GivingTabs } from '../liff/liff-nav';
import { BottomNav } from './nav-links';

/**
 * Page frame for the whole Matchima.org site: one header, one footer, one bottom menu (work order step 1).
 * One route for every width (no /m/ URLs, no UA sniffing). Below 768px the 4 menus move to the bottom bar;
 * the giving overview pages show the giving menu there instead (`tabs`), as their phone boards draw it;
 * giving detail pages may add a back bar under the header on small screens.
 */
export async function Shell({
  children,
  back,
  next,
  narrow,
  className,
  fab = true,
  footer = true,
  sub,
  phoneHeader = true,
  backRow = true,
  tabs,
}: {
  children: React.ReactNode;
  back?: { href: string; title: string };
  next?: string;
  narrow?: 'tablet' | 'liff';
  className?: string;
  fab?: boolean;
  /**
   * false = full-screen app frame (/ai boards): the frame is exactly one viewport high (header, app, bottom menu),
   * no site footer, the app scrolls inside. Pages that need a footer then render it themselves inside the app.
   */
  footer?: boolean;
  /** Section sub-menu under the header (giving: GivingNav). */
  sub?: React.ReactNode;
  /** false = no site header below 768px: the page draws its own bar (reading room, OnlineRead). */
  phoneHeader?: boolean;
  /** false = `back` is only the phone title bar; no row under the header at 768–1023px (MC-Board-*-Pad). */
  backRow?: boolean;
  /**
   * 'giving' = below 768px the bottom bar is the giving menu, not the site's four menus, and the header keeps its
   * sign-in button (UI-M-Home, UI-M-Needs, UI-M-About, UI-M-MyGiving; owner 2026-12-24, MO-12-3).
   */
  tabs?: 'giving';
}) {
  const me = await currentUser();
  return (
    <div className={cn('flex flex-col', footer ? 'min-h-dvh' : 'h-dvh overflow-hidden')}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:p-2"
      >
        {site.skip}
      </a>
      <div className={cn('contents', !phoneHeader && 'max-md:hidden')}>
        <SiteHeader next={next} bar={back} signInOnPhone={tabs === 'giving'} />
      </div>
      {sub}
      {back && backRow && <BackBar {...back} />}
      <main
        id="main"
        className={cn(
          'flex-1',
          !footer && 'min-h-0',
          narrow === 'tablet' && 'mx-auto w-full max-w-tablet',
          narrow === 'liff' && 'mx-auto w-full max-w-liff',
          className,
        )}
      >
        {children}
      </main>
      {footer && <SiteFooter />}
      {fab && <AskFab />}
      {tabs === 'giving' ? (
        <GivingTabs merit="/giving/needs" className="md:hidden" />
      ) : (
        <BottomNav signedIn={!!me} showAccount={!isPreview()} />
      )}
    </div>
  );
}

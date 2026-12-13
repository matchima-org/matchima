import { cn } from '@/lib/cn';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
import { site } from '@/i18n/th-site';
import { AskFab } from './ask-fab';
import { BackBar } from './back-bar';
import { SiteFooter } from './footer';
import { SiteHeader } from './header';
import { BottomNav } from './nav-links';

/**
 * Page frame for the whole Matchima.org site: one header, one footer, one bottom menu (work order step 1).
 * One route for every width (no /m/ URLs, no UA sniffing). Below 768px the 4 menus move to the bottom bar;
 * giving detail pages may add a back bar under the header on small screens.
 */
export async function Shell({
  children,
  back,
  next,
  narrow,
  className,
  fab = true,
  sub,
}: {
  children: React.ReactNode;
  back?: { href: string; title: string };
  next?: string;
  narrow?: 'tablet' | 'liff';
  className?: string;
  fab?: boolean;
  /** Section sub-menu under the header (giving: GivingNav). */
  sub?: React.ReactNode;
}) {
  const me = await currentUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:p-2"
      >
        {site.skip}
      </a>
      <SiteHeader next={next} />
      {sub}
      {back && <BackBar {...back} />}
      <main
        id="main"
        className={cn(
          'flex-1',
          narrow === 'tablet' && 'mx-auto w-full max-w-tablet',
          narrow === 'liff' && 'mx-auto w-full max-w-liff',
          className,
        )}
      >
        {children}
      </main>
      <SiteFooter />
      {fab && <AskFab />}
      <BottomNav signedIn={!!me} showAccount={!isPreview()} />
    </div>
  );
}

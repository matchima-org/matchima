import { cn } from '@/lib/cn';
import { BackBar } from './back-bar';
import { SiteFooter } from './footer';
import { SiteHeader } from './header';
import { TabBar } from './tab-bar';

/**
 * Donor-web page frame. One route for every width (no /m/ URLs, no UA sniffing):
 * < 1024px → mobile layout (header + tab bar, or back bar on detail pages); ≥ 1024px → desktop header/footer.
 */
export function Shell({
  children,
  back,
  next,
  narrow,
  className,
}: {
  children: React.ReactNode;
  back?: { href: string; title: string };
  next?: string;
  narrow?: 'tablet' | 'liff';
  className?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      {back ? (
        <>
          <BackBar {...back} />
          <div className="hidden lg:block">
            <SiteHeader next={next} />
          </div>
        </>
      ) : (
        <SiteHeader next={next} />
      )}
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
      {/* The disclaimer footer is on every page and every width (design README). */}
      <SiteFooter />
      {!back && <TabBar />}
    </div>
  );
}

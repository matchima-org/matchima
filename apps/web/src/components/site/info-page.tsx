import { cn } from '@/lib/cn';
import { Shell } from './shell';
import { TocNav } from './toc-nav';

/**
 * Text page frame for /methodology, /changelog, /privacy, /terms (boards MethodologyDesktop, ChangelogDesktop,
 * OnlineLegalDesktop and their phone versions):
 * - `plain`: light heading, entries on the left and an optional `aside` top right (ChangelogDesktop).
 * - `dark`: title, subtitle and the sections sit in one maroon band, the table of contents card at the top right
 *   (MethodologyDesktop); on a phone only the title is in the band (OnlineMethodology). `after` follows on the
 *   light page.
 * - default: maroon band with extra row, title, subtitle; the contents card starts level with the band top and
 *   hangs over its bottom edge, the text follows on the light page (OnlineLegalDesktop).
 */
export function InfoPage({
  title,
  sub,
  toc,
  tocLabel = 'สารบัญ',
  plain = false,
  size = 'lg',
  heroExtra,
  dark = false,
  aside,
  after,
  children,
}: {
  title: string;
  sub?: string;
  plain?: boolean;
  /** Row above the title inside the band (legal pages: privacy / terms tabs). */
  heroExtra?: React.ReactNode;
  size?: 'md' | 'lg';
  /** MethodologyDesktop: the sections sit inside the dark band, under the title. */
  dark?: boolean;
  /** Right column next to the title (plain mode). */
  aside?: React.ReactNode;
  /** Sections under the dark band, on the light page. */
  after?: React.ReactNode;
  toc?: { id: string; label: string }[];
  tocLabel?: string;
  children: React.ReactNode;
}) {
  const hasToc = !!toc && toc.length > 0;
  const cols = 'lg:grid-cols-[minmax(0,760px)_360px] lg:justify-between lg:gap-x-12';
  const heading = (
    <>
      {heroExtra}
      <div className={cn('flex flex-col gap-[10px]', dark && 'max-md:gap-1')}>
        <h1
          className={cn(
            'max-w-[600px] font-serif font-bold',
            dark ? 'text-surface' : 'text-ink md:text-surface',
            size === 'lg'
              ? 'text-[24px] leading-[1.35] md:text-[38px]'
              : 'text-[26px] leading-[1.35] md:text-[30px]',
          )}
        >
          {title}
        </h1>
        {sub && (
          <p
            className={cn(
              'max-w-[684px] text-[14px] leading-[1.7] md:text-[19px]',
              dark ? 'text-surface/[.82]' : 'text-ink-muted md:text-surface/[.82]',
            )}
          >
            {sub}
          </p>
        )}
      </div>
    </>
  );
  const chips = hasToc && (
    <nav aria-label={tocLabel} className="-mx-5 flex gap-2 overflow-x-auto px-5 lg:hidden">
      {toc.map((t) => (
        <a
          key={t.id}
          href={`#${t.id}`}
          className="flex min-h-touch flex-none items-center rounded-full border border-line bg-surface px-4 text-[14px] text-ink no-underline"
        >
          {t.label}
        </a>
      ))}
    </nav>
  );

  if (plain) {
    return (
      <Shell back={{ href: '/', title }}>
        <div
          className={cn(
            'wrap grid grid-cols-1 gap-8 pb-10 pt-5 md:pt-14 lg:items-start lg:pb-14',
            cols,
          )}
        >
          <div className="flex min-w-0 flex-col gap-4 md:gap-6">
            <header className="flex flex-col gap-[10px] border-b border-line max-md:sr-only">
              <h1 className="text-[30px] leading-[1.3] md:text-[38px]">{title}</h1>
              {sub && <p className="text-[19px] text-ink-muted">{sub}</p>}
            </header>
            {children}
          </div>
          {aside && <div className="lg:sticky lg:top-6">{aside}</div>}
        </div>
      </Shell>
    );
  }

  // Legal pages: light on a phone (board OnlineLegal), maroon band from 768px (OnlineLegalDesktop).
  const band = 'flex flex-col gap-4 [clip-path:inset(0_-100vmax)]';
  const maroon =
    'md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))] md:text-surface md:shadow-[0_0_0_100vmax_var(--maroon-deep)]';
  return (
    <Shell back={{ href: '/', title }}>
      <div className={cn('wrap grid grid-cols-1', cols)}>
        <div className="flex min-w-0 flex-col">
          {dark ? (
            <>
              <div className={cn(band, maroon, 'md:pb-14 md:pt-10')}>
                <div
                  className={cn(
                    band,
                    'max-md:gap-1 max-md:bg-maroon-deep max-md:py-9 max-md:shadow-[0_0_0_100vmax_var(--maroon-deep)]',
                  )}
                >
                  {heading}
                </div>
                <div className="flex flex-col gap-6 pt-4">
                  {chips}
                  {children}
                </div>
              </div>
              {after && <div className="flex flex-col gap-6 py-8 md:py-14">{after}</div>}
            </>
          ) : (
            <>
              <div className={cn(band, maroon, 'py-4 text-ink md:py-10')}>{heading}</div>
              <article className="flex min-w-0 flex-col gap-6 py-10 lg:pb-16">
                {chips}
                {children}
              </article>
            </>
          )}
        </div>
        {hasToc && <TocNav label={tocLabel} items={toc} className="lg:mt-[54px]" />}
      </div>
    </Shell>
  );
}

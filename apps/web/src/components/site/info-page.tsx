import { cn } from '@/lib/cn';
import { Shell } from './shell';
import { TocNav } from './toc-nav';

/**
 * Text page frame for /methodology, /changelog, /privacy, /terms (boards MethodologyDesktop, ChangelogDesktop,
 * OnlineLegalDesktop and their phone versions):
 * - `plain`: light heading, entries on the left and an optional `aside` top right (ChangelogDesktop).
 * - `dark`: title, subtitle and all sections sit in one maroon band, the table of contents card at the top right
 *   (MethodologyDesktop).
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
  toc?: { id: string; label: string }[];
  tocLabel?: string;
  children: React.ReactNode;
}) {
  const hasToc = !!toc && toc.length > 0;
  const cols = 'lg:grid-cols-[minmax(0,760px)_360px] lg:justify-between lg:gap-x-12';
  const heading = (
    <>
      {heroExtra}
      <h1
        className={cn(
          'max-w-[600px] font-serif font-bold',
          dark ? 'text-surface' : 'text-ink md:text-surface',
          size === 'lg' ? 'text-[30px] md:text-[38px]' : 'text-[26px] md:text-[30px]',
          'leading-[1.35]',
        )}
      >
        {title}
      </h1>
      {sub && (
        <p
          className={cn(
            'max-w-[684px] text-[17px] leading-[1.7] md:text-[19px]',
            dark ? 'text-surface/80' : 'text-ink-muted md:text-surface/80',
          )}
        >
          {sub}
        </p>
      )}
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
        <div className={cn('wrap grid grid-cols-1 gap-8 py-10 lg:items-start lg:py-14', cols)}>
          <div className="flex min-w-0 flex-col gap-4 md:gap-6">
            <header className="flex flex-col gap-[10px] border-b border-line pb-5 max-md:sr-only">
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
  const bandInner = cn(
    'flex flex-col gap-4 [clip-path:inset(0_-100vmax)]',
    dark
      ? 'bg-maroon-deep py-7 text-surface shadow-[0_0_0_100vmax_var(--maroon-deep)] md:py-10 md:pb-14'
      : 'py-4 text-ink md:bg-maroon-deep md:pb-12 md:pt-[48px] md:text-surface md:shadow-[0_0_0_100vmax_var(--maroon-deep)]',
  );
  return (
    <Shell back={{ href: '/', title }}>
      <div className={cn('wrap grid grid-cols-1', cols)}>
        <div className="flex min-w-0 flex-col">
          <div className={bandInner}>
            {heading}
            {dark && (
              <div className="flex flex-col gap-6 pt-4 text-cream-soft">
                {chips}
                {children}
              </div>
            )}
          </div>
          {!dark && (
            <article className="flex min-w-0 flex-col gap-6 py-10 lg:pb-16">
              {chips}
              {children}
            </article>
          )}
        </div>
        {hasToc && <TocNav label={tocLabel} items={toc} className="lg:mt-[54px]" />}
      </div>
    </Shell>
  );
}

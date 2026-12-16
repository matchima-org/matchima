import { cn } from '@/lib/cn';
import { Hero } from './hero';
import { Shell } from './shell';
import { TocNav } from './toc-nav';

/**
 * Text page frame for /methodology, /changelog, /contact, /privacy, /terms (boards *Desktop + Online* mobile):
 * maroon hero with title + subtitle (MethodologyDesktop, ContactDesktop, OnlineLegalDesktop; 38px title, legal 30px),
 * then the content column and an optional table of contents on the right from 1024px.
 * `plain` keeps the light heading (ChangelogDesktop).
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
  children,
}: {
  title: string;
  sub?: string;
  plain?: boolean;
  /** Extra row inside the hero (legal pages: privacy / terms tabs). */
  heroExtra?: React.ReactNode;
  size?: 'md' | 'lg';
  /** MethodologyDesktop: the sections sit inside the dark band, under the hero. */
  dark?: boolean;
  toc?: { id: string; label: string }[];
  tocLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Shell>
      {!plain && (
        <Hero title={title} lead={sub} size={size}>
          {heroExtra}
        </Hero>
      )}
      <div className={cn(dark && 'bg-maroon-deep text-cream-soft')}>
        <div
          className={cn(
            'wrap grid grid-cols-1 gap-8 py-10 lg:gap-14 lg:py-16',
            toc && toc.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_360px]',
          )}
        >
          <article className="flex min-w-0 flex-col gap-6">
            {toc && toc.length > 0 && (
              <nav
                aria-label={tocLabel}
                className="-mx-5 flex gap-2 overflow-x-auto px-5 lg:hidden"
              >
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
            )}
            {plain && (
              <header className="flex flex-col gap-2 border-b border-line pb-5">
                <h1 className="text-[30px] leading-[1.3] md:text-[38px]">{title}</h1>
                {sub && <p className="text-[17px] text-ink-muted">{sub}</p>}
              </header>
            )}
            {children}
          </article>
          {toc && toc.length > 0 && <TocNav label={tocLabel} items={toc} />}
        </div>
      </div>
    </Shell>
  );
}

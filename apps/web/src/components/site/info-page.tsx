import { Shell } from './shell';

/**
 * Text page frame for /methodology, /changelog, /contact, /privacy, /terms (boards *Desktop + Online* mobile):
 * title + subtitle, content column, and an optional table of contents on the right from 1024px.
 */
export function InfoPage({
  title,
  sub,
  toc,
  tocLabel = 'สารบัญ',
  children,
}: {
  title: string;
  sub?: string;
  toc?: { id: string; label: string }[];
  tocLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Shell>
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-5 py-10 md:px-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-14 lg:py-16">
        <article className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-2 border-b border-line pb-5">
            <h1 className="text-[32px] leading-[1.3] md:text-[36px]">{title}</h1>
            {sub && <p className="text-[17px] text-ink-muted">{sub}</p>}
          </header>
          {children}
        </article>
        {toc && toc.length > 0 && (
          <nav aria-label={tocLabel} className="hidden lg:block">
            <div className="sticky top-6 flex flex-col gap-1 rounded-lg border border-line bg-surface p-4">
              <b className="text-[14px]">{tocLabel}</b>
              {toc.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className="flex min-h-touch items-center text-[14px]"
                >
                  {t.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </div>
    </Shell>
  );
}

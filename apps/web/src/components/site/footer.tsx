import Link from 'next/link';
import { PLACEHOLDER, site } from '@/i18n/th-site';

/**
 * One footer for every page (board OnlineHomeV3 `.f3`): brand + 6 columns. 1280px+: one row of 7;
 * 1024–1279px: brand on its own row, then 6 columns (7 in a row wrapped every label);
 * 640–1023px: two columns; below 640px each column folds (details/summary, no JS).
 * The language switch is hidden until translated content exists (work order §5, SECTIONS lang.*).
 */
export function SiteFooter() {
  return (
    <footer data-testid="site-footer" className="mt-auto bg-brand-maroon text-cream-soft">
      <div className="mx-auto max-w-[1280px] px-[clamp(20px,3vw,40px)] pb-[92px] pt-9 md:pb-7 md:pt-16 lg:pb-8 lg:pt-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-7 lg:grid-cols-6 lg:gap-x-6 lg:gap-y-8 xl:grid-cols-[1.25fr_repeat(6,minmax(0,1fr))] xl:gap-10">
          <div className="mb-4 sm:col-span-2 sm:mb-0 lg:col-span-6 xl:col-span-1">
            <Link
              href="/"
              className="block font-serif text-[21px] font-semibold leading-[1.3] text-surface no-underline hover:text-surface"
            >
              {site.brand}
            </Link>
            <p className="mt-2 max-w-[300px] text-[14px] leading-[1.6] opacity-85">
              {site.tagline}
            </p>
          </div>
          {site.footer.cols.map((c) => (
            <div key={c.title}>
              {/* Mobile: folded */}
              <details className="border-t border-surface/15 sm:hidden [&:last-child]:border-b">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
                  <h2 className="m-0 font-serif text-[15px] font-bold text-surface">{c.title}</h2>
                  <span
                    aria-hidden
                    className="mr-[6px] mt-[-4px] h-2 w-2 rotate-45 border-b-2 border-r-2 border-cream-soft"
                  />
                </summary>
                <ul className="pb-3">
                  {c.links.map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="flex min-h-touch items-center text-[15px] text-cream-soft no-underline hover:text-surface hover:underline"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
              {/* 640px+: open columns */}
              <div className="hidden sm:block">
                <h2 className="mb-[10px] font-serif text-[13px] font-bold leading-[18px] tracking-[.02em] text-surface">
                  {c.title}
                </h2>
                <ul>
                  {c.links.map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="flex min-h-touch items-center text-[14px] leading-[1.45] text-cream-soft no-underline hover:text-surface hover:underline lg:min-h-[34px]"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 lg:mt-10 lg:border-t lg:border-surface/15 lg:pt-5">
          <p className="max-w-[860px] text-[13px] leading-[1.65] opacity-85">{site.footer.note}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          <span className="inline-flex min-h-touch items-center">{PLACEHOLDER.foundation}</span>
          <span className="inline-flex min-h-touch items-center">{PLACEHOLDER.email}</span>
          <Link
            href="/privacy"
            className="inline-flex min-h-touch items-center text-cream-soft underline hover:text-surface"
          >
            {site.footer.privacy}
          </Link>
          <Link
            href="/terms"
            className="inline-flex min-h-touch items-center text-cream-soft underline hover:text-surface"
          >
            {site.footer.terms}
          </Link>
        </div>
      </div>
    </footer>
  );
}

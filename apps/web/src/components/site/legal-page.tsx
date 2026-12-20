import Link from 'next/link';
import { InfoPage } from './info-page';
import { site } from '@/i18n/th-site';

/** /privacy and /terms share one layout (board OnlineLegalDesktop). Text waits for the lawyer (work order §3). */
export function LegalPage({
  title,
  sections,
  current,
  children,
}: {
  current: 'privacy' | 'terms';
  title: string;
  sections: readonly (readonly [string, string])[];
  children?: React.ReactNode;
}) {
  const l = site.legal;
  return (
    <InfoPage
      size="md"
      heroExtra={
        <nav aria-label={l.tabs} className="flex flex-wrap gap-2">
          {(
            [
              ['privacy', site.footer.privacy, '/privacy'],
              ['terms', l.termsTitle, '/terms'],
            ] as const
          ).map(([k, label, href]) => (
            <Link
              key={k}
              href={href}
              aria-current={k === current ? 'page' : undefined}
              className={
                k === current
                  ? 'flex min-h-[46px] items-center rounded-full bg-kasaya-deep px-5 text-[15px] font-bold text-surface no-underline hover:text-surface'
                  : 'flex min-h-[46px] items-center rounded-full border border-line bg-surface px-5 text-[15px] font-bold text-ink no-underline hover:text-ink md:border-surface/40 md:bg-surface/10 md:text-surface md:hover:text-surface'
              }
            >
              {label}
            </Link>
          ))}
        </nav>
      }
      title={title}
      sub={l.updated}
      tocLabel={l.toc}
      toc={sections.map(([t], i) => ({ id: `s${i + 1}`, label: t }))}
    >
      <p className="rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
        {l.draft}
      </p>
      {sections.map(([t, b], i) => (
        <section key={t} id={`s${i + 1}`} className="flex flex-col gap-1">
          <h2 className="font-serif text-[19px] font-bold leading-[1.45]">{t}</h2>
          <p className="text-[18px]">{b}</p>
        </section>
      ))}
      <p className="rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
        {l.contact}
      </p>
      {children}
    </InfoPage>
  );
}

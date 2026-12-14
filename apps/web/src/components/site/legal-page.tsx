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
        <nav aria-label={l.tabs} className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ['privacy', l.privacyTitle, '/privacy'],
              ['terms', l.termsTitle, '/terms'],
            ] as const
          ).map(([k, label, href]) => (
            <Link
              key={k}
              href={href}
              aria-current={k === current ? 'page' : undefined}
              className={
                k === current
                  ? 'flex min-h-touch items-center rounded-full bg-brand-cream px-4 font-bold text-maroon-raised no-underline hover:text-maroon-raised'
                  : 'flex min-h-touch items-center rounded-full border border-surface/40 bg-surface/10 px-4 font-semibold text-surface no-underline hover:text-surface'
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
      <p className="rounded-[12px] border border-line bg-surface-subtle p-3 text-[14px] text-ink-muted">
        {l.draft}
      </p>
      {sections.map(([t, b], i) => (
        <section key={t} id={`s${i + 1}`} className="flex flex-col gap-1">
          <h2 className="font-sans text-[20px] font-semibold">{t}</h2>
          <p>{b}</p>
        </section>
      ))}
      <p className="text-[14px] text-ink-muted">{l.contact}</p>
      {children}
    </InfoPage>
  );
}

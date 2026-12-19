import Link from 'next/link';
import { cn } from '@/lib/cn';

/** Hero buttons (boards: cream solid 50px pill, translucent outline pill). */
export const heroPrimary =
  'inline-flex min-h-[50px] items-center rounded-full bg-brand-cream px-[22px] text-[14px] font-bold text-maroon-raised no-underline hover:text-maroon-raised md:text-[15px]';
export const heroGhost =
  'inline-flex min-h-[50px] items-center rounded-full border border-surface/40 bg-surface/10 px-[22px] text-[14px] font-bold text-surface no-underline hover:text-surface md:text-[15px]';

/**
 * Maroon page hero (boards PariyattiHome, PatipattiHome, PativedhaHome, HoTraiAttha, LibSourcesDesktop,
 * OnlineAboutDesktop … and their M versions): eyebrow, serif title, lead, buttons, small chips and an
 * optional side card. Full-bleed band from 1024px up; below that the band covers the text block and the
 * side card drops under it as a sand card (PariyattiHomeM).
 */
export function Hero({
  eyebrow,
  title,
  lead,
  crumbs,
  actions,
  chips,
  aside,
  asideLabel,
  size = 'md',
  children,
}: {
  eyebrow?: string;
  title: string;
  lead?: React.ReactNode;
  crumbs?: [string, string?][];
  actions?: React.ReactNode;
  /** Small notes under the buttons; `dashed` marks one that needs signing in. */
  chips?: { label: string; dashed?: boolean }[];
  aside?: React.ReactNode;
  asideLabel?: string;
  /** `lg` = site and หอไตร pages (38px title), `md` = section pages (30px). */
  size?: 'md' | 'lg';
  children?: React.ReactNode;
}) {
  return (
    <section
      data-testid="hero"
      className="lg:bg-maroon-deep lg:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))]"
    >
      <div
        className={cn(
          // minmax(0,1fr): a long unbroken line (search form, eyebrow) must not widen the column past a 320px screen.
          'wrap grid grid-cols-[minmax(0,1fr)] gap-6 lg:items-center lg:gap-12',
          aside ? 'lg:grid-cols-2 lg:py-10' : 'lg:py-14',
        )}
      >
        <div className="flex flex-col gap-3 bg-maroon-deep py-7 text-surface [clip-path:inset(0_-100vmax)] shadow-[0_0_0_100vmax_var(--maroon-deep)] lg:bg-transparent lg:py-0 lg:shadow-none">
          {crumbs && crumbs.length > 1 && (
            <nav aria-label="ตำแหน่ง" className="text-[14px] text-surface/75">
              {crumbs.map(([label, href], i) => (
                <span key={label}>
                  {i > 0 && ' › '}
                  {href ? (
                    <Link href={href} className="text-surface/75 no-underline hover:text-surface">
                      {label}
                    </Link>
                  ) : (
                    <b className="text-surface">{label}</b>
                  )}
                </span>
              ))}
            </nav>
          )}
          {eyebrow && <span className="text-[14px] font-bold md:text-[15px]">{eyebrow}</span>}
          <h1
            className={cn(
              'font-serif font-bold leading-[1.35] text-surface',
              size === 'lg' ? 'text-[30px] md:text-[38px]' : 'text-[26px] md:text-[30px]',
            )}
          >
            {title}
          </h1>
          {lead && (
            <p className="max-w-[684px] text-[17px] leading-[1.7] text-surface/80 md:text-[19px]">
              {lead}
            </p>
          )}
          {actions && <div className="mt-2 flex flex-wrap gap-3">{actions}</div>}
          {chips && chips.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <li
                  key={c.label}
                  className={cn(
                    'rounded-full bg-surface/10 px-[10px] py-[2px] text-[13px] font-semibold',
                    c.dashed && 'border border-dashed border-kasaya',
                  )}
                >
                  {c.label}
                </li>
              ))}
            </ul>
          )}
          {children}
        </div>
        {aside && (
          <aside
            aria-label={asideLabel}
            className="flex flex-col gap-3 rounded-[24px] border border-kasaya-warm bg-sand p-5 text-ink lg:bg-surface/[.12] lg:p-7 lg:text-surface"
          >
            {aside}
          </aside>
        )}
      </div>
    </section>
  );
}

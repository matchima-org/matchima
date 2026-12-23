import Link from 'next/link';
import { cn } from '@/lib/cn';

/** Hero buttons (boards: cream solid 50px pill, translucent outline pill). */
export const heroPrimary =
  'inline-flex min-h-[50px] items-center rounded-full bg-brand-cream px-[22px] text-[14px] font-bold text-maroon-raised no-underline hover:text-maroon-raised md:text-[15px]';
export const heroGhost =
  'inline-flex min-h-[50px] items-center rounded-full border border-surface/40 bg-surface/10 px-[22px] text-[14px] font-bold text-surface no-underline hover:text-surface md:text-[15px]';

/** Page body under a hero: 32px rhythm on a phone, 56px from 768px (boards' main gap), same step under the band. */
export const heroBody = 'wrap flex flex-col gap-8 pb-10 pt-8 md:gap-14 md:pb-[72px] md:pt-14';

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
  tight = false,
  titleAs = 'h1',
  children,
}: {
  eyebrow?: string;
  title: string;
  lead?: React.ReactNode;
  crumbs?: [string, string?][];
  actions?: React.ReactNode;
  /** Small notes under the buttons; `dashed` marks one that needs signing in, `outline` a white-bordered tag (PatipattiWay), `warm` an orange-tinted
   *  one (HoTraiDict). */
  chips?: { label: string; dashed?: boolean; outline?: boolean; warm?: boolean }[];
  aside?: React.ReactNode;
  asideLabel?: string;
  /** `lg` = site and หอไตร pages (38px title), `md` = section pages (30px). */
  size?: 'md' | 'lg';
  /** 14px crumbs and 40px band padding (LibSourcesDesktop, LibSourceDesktop). */
  tight?: boolean;
  /** `p` when the page draws its title twice (phone block + hero) and keeps one screen-reader h1 of its own. */
  titleAs?: 'h1' | 'p';
  children?: React.ReactNode;
}) {
  const Title = titleAs;
  return (
    <section
      data-testid="hero"
      // From 768px the whole band is dark and the side card sits in it (PariyattiHomePad, PatipattiHomePad); the two
      // columns start at 1024px. Below 768px only the text block is dark and the card drops under it as a sand card.
      className="md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))]"
    >
      <div
        className={cn(
          // minmax(0,1fr): a long unbroken line (search form, eyebrow) must not widen the column past a 320px screen.
          'wrap grid grid-cols-[minmax(0,1fr)] gap-6 md:gap-8 md:py-10 lg:items-center lg:gap-12',
          aside ? 'lg:grid-cols-2' : !tight && 'md:py-[clamp(36px,5vw,56px)]',
        )}
      >
        <div
          className={cn(
            'flex flex-col gap-4 bg-maroon-deep text-surface [clip-path:inset(0_-100vmax)] shadow-[0_0_0_100vmax_var(--maroon-deep)] md:bg-transparent md:py-0 md:shadow-none',
            // Phone boards: 24px above and below the text when a side card follows, 36px when none does.
            aside ? 'py-6' : 'py-9',
          )}
        >
          {crumbs && crumbs.length > 1 && (
            // Boards: 15px crumbs (14px on a phone) at 82% white, no underline, 32px targets, an 18px '›' with 8px gaps.
            <nav
              aria-label="ตำแหน่ง"
              className={cn(
                'flex flex-wrap items-center text-[14px] text-surface/[.82]',
                tight ? 'gap-[6px]' : 'gap-2 md:text-[15px]',
              )}
            >
              {crumbs.map(([label, href], i) => (
                <span
                  key={label}
                  className={cn('inline-flex items-center', tight ? 'gap-[6px]' : 'gap-2')}
                >
                  {i > 0 && (
                    <span aria-hidden className={cn('leading-none', !tight && 'text-[18px]')}>
                      ›
                    </span>
                  )}
                  {href ? (
                    <Link
                      href={href}
                      className={cn(
                        'inline-flex items-center text-surface/[.82] no-underline hover:text-surface',
                        tight ? 'min-h-6' : 'min-h-8',
                      )}
                    >
                      {label}
                    </Link>
                  ) : (
                    <span
                      aria-current="page"
                      className={cn('inline-flex items-center', tight ? 'min-h-6' : 'min-h-8')}
                    >
                      {label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}
          {eyebrow && <span className="text-[14px] font-bold md:text-[15px]">{eyebrow}</span>}
          <Title
            aria-hidden={titleAs === 'p' ? true : undefined}
            // Size first, leading after it: tailwind-merge drops a leading-* that comes before a text-[px] size.
            className={cn(
              'max-w-[600px] font-serif font-bold text-surface',
              size === 'lg' ? 'text-[30px] md:text-[38px]' : 'text-[26px] md:text-[30px]',
              'leading-[1.35]',
            )}
          >
            {title}
          </Title>
          {lead && (
            <p className="max-w-[684px] text-[17px] leading-[1.7] text-surface/[.82] md:text-[19px]">
              {lead}
            </p>
          )}
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          {chips && chips.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <li
                  key={c.label}
                  className={cn(
                    'rounded-full px-[10px] py-[2px] text-[13px] font-bold',
                    c.outline
                      ? 'border border-surface/50'
                      : c.warm
                        ? 'bg-kasaya-warm/[.16]'
                        : 'bg-surface/[.12]',
                    c.dashed && 'border border-dashed border-kasaya bg-surface/[.16]',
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
            className="flex flex-col gap-3 rounded-[24px] border border-kasaya-warm bg-sand p-5 text-ink md:bg-surface/[.12] md:p-[24px_28px] md:text-surface"
          >
            {aside}
          </aside>
        )}
      </div>
    </section>
  );
}

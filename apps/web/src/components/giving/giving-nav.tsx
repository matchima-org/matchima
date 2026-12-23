'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

/**
 * Giving sub-menu under the site header (boards MC-Give, UI-Web-*), from 768px. Below that the phone boards draw no
 * row: the bottom bar carries the section (UI-M-Home; owner 2026-12-24, MO-12-3).
 */
export const GIVING_NAV: [string, string][] = [
  ['ภาพรวม', '/giving'],
  ['รายการร่วมบุญ', '/giving/needs'],
  ['วัดในเครือข่าย', '/giving/temples'],
  ['ความโปร่งใส', '/giving/transparency'],
];
export const GIVING_SANGHA: [string, string] = ['สำหรับวัดและพระสงฆ์', '/liff'];

const active = (path: string, href: string) =>
  href === '/giving' ? path === '/giving' : path === href || path.startsWith(`${href}/`);

/** `hideOnMobile`: detail pages that draw a back bar below lg (boards: one bar instead of header + sub-menu + back). */
export function GivingNav({ hideOnMobile = false }: { hideOnMobile?: boolean }) {
  const path = usePathname();
  return (
    <nav
      aria-label="ร่วมบุญ"
      data-testid="giving-nav"
      className={cn(
        'border-b border-line bg-surface max-md:hidden',
        hideOnMobile && 'max-lg:hidden',
      )}
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 md:gap-3 md:px-10">
        <span className="mr-2 hidden whitespace-nowrap font-serif font-semibold text-brand-maroon md:inline">
          ร่วมบุญ
        </span>
        {GIVING_NAV.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            aria-current={active(path, href) ? 'page' : undefined}
            className={cn(
              'flex min-h-touch items-center whitespace-nowrap px-2 text-[15px] no-underline',
              active(path, href)
                ? 'font-semibold text-ink shadow-[inset_0_-3px_0_var(--kasaya)]'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {label}
          </Link>
        ))}
        <Link
          href={GIVING_SANGHA[1]}
          className="ml-auto flex min-h-touch items-center whitespace-nowrap px-2 text-[14px] underline md:-mr-2"
        >
          {GIVING_SANGHA[0]}
        </Link>
      </div>
    </nav>
  );
}

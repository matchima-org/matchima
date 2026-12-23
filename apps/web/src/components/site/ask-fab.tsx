'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { site } from '@/i18n/th-site';
import { cn } from '@/lib/cn';
import { IconSparkle } from '../ui/icons';

/** Floating "ถาม AI" button (OnlineHomeV3*; one size on every other board: PariyattiHome, HoTraiAtthaM, MC-Board …). Not on the AI page itself or in giving. */
export function AskFab() {
  const path = usePathname() ?? '/';
  if (path.startsWith('/ai') || path.startsWith('/giving') || path.startsWith('/me/giving'))
    return null;
  return (
    <Link
      href="/ai"
      className={cn(
        'fixed right-4 z-30 inline-flex h-12 items-center rounded-full bg-kasaya-deep px-4 font-bold leading-none text-surface no-underline hover:text-surface md:bottom-6',
        path === '/'
          ? 'bottom-[84px] gap-2 text-[16px] shadow-[0_10px_28px_rgba(5,49,36,.35)] md:right-6 md:h-[52px] md:px-5 md:text-[17px]'
          : 'bottom-20 gap-[6px] text-[14px] shadow-[0_6px_20px_rgba(17,15,13,.22)] md:right-[clamp(16px,3vw,28px)] md:h-14 md:gap-2 md:px-[22px] md:text-[16px]',
      )}
    >
      <IconSparkle size={20} />
      {site.nav.ask}
    </Link>
  );
}

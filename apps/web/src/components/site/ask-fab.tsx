'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { site } from '@/i18n/th-site';
import { IconSparkle } from '../ui/icons';

/** Floating "ถาม AI" button (boards OnlineHomeV3*, OnlineStatesDesktop). Not on the AI page itself or in giving. */
export function AskFab() {
  const path = usePathname() ?? '/';
  if (path.startsWith('/ai') || path.startsWith('/giving') || path.startsWith('/me/giving'))
    return null;
  return (
    <Link
      href="/ai"
      className="fixed bottom-[84px] right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-kasaya-deep px-4 text-[14px] font-bold text-surface lg:text-[17px] no-underline shadow-[0_10px_28px_rgba(5,49,36,.35)] hover:text-surface md:bottom-6 md:right-6 md:min-h-[52px] md:px-5"
    >
      <IconSparkle size={20} />
      {site.nav.ask}
    </Link>
  );
}

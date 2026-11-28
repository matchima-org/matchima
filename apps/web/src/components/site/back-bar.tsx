import Link from 'next/link';
import { th } from '@/i18n/th';
import { IconBack } from '../ui/icons';

/** Mobile detail header: back button + title (replaces the tab bar on detail pages). */
export function BackBar({ href, title }: { href: string; title: string }) {
  return (
    <div className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-line bg-surface px-2 lg:hidden">
      <Link
        href={href}
        aria-label={th.back}
        className="flex h-11 w-11 items-center justify-center text-ink"
      >
        <IconBack />
      </Link>
      <b className="text-[17px]">{title}</b>
    </div>
  );
}

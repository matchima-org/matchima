import Link from 'next/link';
import { th } from '@/i18n/th';
import { IconBack } from '../ui/icons';

/** Tablet detail row (768–1023px): back button + title under the logo header on deep pages. Below 768px the
 *  header itself is the title bar (SiteHeader `bar`). */
export function BackBar({ href, title }: { href: string; title: string }) {
  return (
    <div className="hidden h-12 items-center gap-1 border-b border-line bg-surface px-2 md:flex lg:hidden">
      <Link
        href={href}
        aria-label={th.back}
        className="flex h-11 w-11 shrink-0 items-center justify-center text-ink"
      >
        <IconBack />
      </Link>
      <b className="min-w-0 truncate text-[17px]">{title}</b>
    </div>
  );
}

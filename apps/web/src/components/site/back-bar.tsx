import Link from 'next/link';
import { th } from '@/i18n/th';
import { IconBack } from '../ui/icons';

/** Mobile detail header: back button + title under the logo header on deep pages (giving details, learning sub-pages, source and library documents). */
export function BackBar({ href, title }: { href: string; title: string }) {
  return (
    <div className="flex h-12 items-center gap-1 border-b border-line bg-surface px-2 lg:hidden">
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

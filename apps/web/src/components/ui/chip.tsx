import Link from 'next/link';
import { cn } from '@/lib/cn';

/** Filter chip (category pills on Home / Needs). Selected = kasaya-deep fill + aria-current. */
export function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'inline-flex min-h-touch items-center whitespace-nowrap rounded-full border px-[14px] text-[14px] no-underline lg:px-4',
        active
          ? 'border-kasaya-deep bg-kasaya-deep text-surface hover:text-surface'
          : 'border-border bg-surface text-ink hover:text-ink',
      )}
    >
      {children}
    </Link>
  );
}

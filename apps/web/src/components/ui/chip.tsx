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
        // Boards: 38px high (mobile) / 40px (desktop); the ::after keeps a 44px hit area.
        "relative inline-flex min-h-[38px] items-center whitespace-nowrap rounded-full border px-[14px] text-[14px] no-underline after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-[''] lg:min-h-[40px] lg:px-4 lg:after:-inset-y-[2px]",
        active
          ? 'border-kasaya-deep bg-kasaya-deep text-surface hover:text-surface'
          : 'border-border bg-surface text-ink hover:text-ink',
      )}
    >
      {children}
    </Link>
  );
}

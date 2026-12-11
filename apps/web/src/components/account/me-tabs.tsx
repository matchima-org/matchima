'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { account } from '@/i18n/th-account';
import { cn } from '@/lib/cn';

/** ของฉัน · บุญของฉัน · บัญชี (board MC-Account side menu; tabs on small screens). */
export function MeTabs() {
  const path = usePathname();
  return (
    <nav aria-label={account.me.title} className="flex gap-1 overflow-x-auto border-b border-line">
      {account.acc.tabs.map(([label, href]) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-touch items-center whitespace-nowrap px-3 text-[15px] font-semibold no-underline',
              active
                ? 'text-ink shadow-[inset_0_-2px_0_var(--kasaya-deep)]'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

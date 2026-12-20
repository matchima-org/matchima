'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { account } from '@/i18n/th-account';
import { cn } from '@/lib/cn';

/** ของฉัน · บุญของฉัน · บัญชี (board MC-Account side menu; tabs on small screens). */
export function MeTabs() {
  const path = usePathname();
  return (
    <nav aria-label={account.me.title} className="flex gap-7 overflow-x-auto border-b border-line">
      {account.acc.tabs.map(([label, href]) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              // Board MC-MyGiving: 48px, 16px, active = semibold with a 3px #C0732A underline.
              'flex min-h-[48px] items-center whitespace-nowrap text-[16px] no-underline',
              active
                ? 'font-semibold text-ink shadow-[inset_0_-3px_0_var(--kasaya)]'
                : 'text-ink-muted hover:text-ink-muted',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

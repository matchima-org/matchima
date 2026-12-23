'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { account } from '@/i18n/th-account';
import { board as boardText } from '@/i18n/th-board';
import { mineHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';

/**
 * ของฉัน · บุญของฉัน · บัญชี (board MC-Account side menu; tabs on small screens). `board` = ลานสนทนา is on
 * (BOARD_ENABLED, known to the server only): กระทู้ของฉัน comes before บัญชี.
 */
export function MeTabs({ board }: { board: boolean }) {
  const path = usePathname();
  const tabs = [...account.acc.tabs];
  if (board) tabs.splice(-1, 0, [boardText.account[0], mineHref('threads')]);
  return (
    <nav aria-label={account.me.title} className="flex gap-7 overflow-x-auto border-b border-line">
      {tabs.map(([label, href]) => {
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

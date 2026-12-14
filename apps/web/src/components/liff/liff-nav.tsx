'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { IconHeart, IconHome, IconList, IconShield } from '../ui/icons';

const items = [
  { href: '/giving', label: th.liff.nav.home, Icon: IconHome },
  { href: '/liff/merit', label: th.liff.nav.merit, Icon: IconHeart },
  { href: '/me/giving', label: th.liff.nav.mine, Icon: IconList },
  { href: '/giving/transparency', label: th.liff.nav.about, Icon: IconShield },
];

/** Lay bottom navigation inside LIFF (UI-L1). */
export function LiffNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="เมนูล่าง"
      className="sticky bottom-0 grid grid-cols-4 border-t border-line bg-surface pb-2"
    >
      {items.map(({ href, label, Icon }) => {
        const on = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-[2px] text-[12px] no-underline',
              on ? 'font-semibold text-kasaya-deep' : 'text-ink-muted',
            )}
          >
            <Icon />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

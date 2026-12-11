'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { IconHeart, IconHome, IconList, IconShield } from '../ui/icons';

const tabs = [
  { href: '/', label: th.tabs.home, Icon: IconHome, match: (p: string) => p === '/' },
  {
    href: '/giving/needs',
    label: th.tabs.give,
    Icon: IconHeart,
    match: (p: string) => p.startsWith('/giving') && !p.startsWith('/giving/transparency'),
  },
  {
    href: '/me/giving',
    label: th.tabs.mine,
    Icon: IconList,
    match: (p: string) => p.startsWith('/me'),
  },
  {
    href: '/giving/transparency',
    label: th.tabs.about,
    Icon: IconShield,
    match: (p: string) => p.startsWith('/giving/transparency'),
  },
];

/** Mobile bottom navigation (< 1024px). Detail pages use a back bar instead. */
export function TabBar() {
  const path = usePathname() ?? '/';
  return (
    <nav
      aria-label="เมนูล่าง"
      className="sticky bottom-0 z-10 flex border-t border-line bg-surface pb-[max(8px,env(safe-area-inset-bottom))] lg:hidden"
    >
      {tabs.map(({ href, label, Icon, match }) => {
        const active = match(path);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-touch flex-1 flex-col items-center gap-[2px] py-2 text-[12px] no-underline',
              active ? 'font-semibold text-kasaya-deep' : 'text-ink-muted hover:text-ink-muted',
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

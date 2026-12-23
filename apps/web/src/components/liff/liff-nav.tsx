'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { IconHeart, IconHome, IconList, IconShield } from '../ui/icons';

/**
 * The lay bottom menu of ร่วมบุญ: หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส. Inside LIFF it is UI-L1-Merit's bar; below
 * 768px the giving overview pages carry the same bar in place of the site's bottom menu (UI-M-Home, UI-M-Needs,
 * UI-M-About, UI-M-MyGiving; owner 2026-12-24, MO-12-3). `merit` is the page ทำบุญ opens: the category picker inside
 * LIFF, the list of Needs on the web, where UI-M-Needs marks ทำบุญ as the current tab.
 */
export function GivingTabs({ merit, className }: { merit: string; className?: string }) {
  const path = usePathname();
  const items = [
    { href: '/giving', label: th.liff.nav.home, Icon: IconHome },
    { href: merit, label: th.liff.nav.merit, Icon: IconHeart },
    { href: '/me/giving', label: th.liff.nav.mine, Icon: IconList },
    { href: '/giving/transparency', label: th.liff.nav.about, Icon: IconShield },
  ];
  return (
    <nav
      aria-label="เมนูล่าง"
      data-testid="giving-tabs"
      className={cn(
        'sticky bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface pb-2',
        className,
      )}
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

/** Lay bottom navigation inside LIFF (UI-L1). */
export function LiffNav() {
  return <GivingTabs merit="/liff/merit" />;
}

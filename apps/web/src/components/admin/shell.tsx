import Link from 'next/link';
import { Children, cloneElement, isValidElement } from 'react';
import { cookies } from 'next/headers';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { CSRF } from '@/lib/session';
import { Mark } from '../ui/logo';

import { ADMIN_NAV, type AdminKey } from './nav';

/**
 * One /admin frame (UI-A1…A5, MC-Admin-*): maroon sidebar grouped by เรียนธรรม · ร่วมบุญ · ระบบ, then content.
 * Desktop only (≥ 1024px); smaller screens get a notice instead of the console.
 */
const MC_KEYS: AdminKey[] = ['texts', 'courses', 'ai', 'members'];

export async function AdminShell({
  active,
  me,
  children,
}: {
  active: AdminKey;
  me: { displayName: string; roles?: { role: string }[] };
  children: React.ReactNode;
}) {
  const csrf = (await cookies()).get(CSRF)?.value ?? '';
  return (
    <>
      <p className="flex min-h-dvh items-center justify-center p-6 text-center text-[18px] font-semibold lg:hidden">
        {th.admin.desktopOnly}
      </p>
      <div className="hidden min-h-dvh lg:flex">
        <nav
          aria-label="เมนูผู้ตรวจ"
          data-testid="admin-nav"
          className="flex w-[240px] shrink-0 flex-col gap-1 bg-brand-maroon p-[14px] text-brand-cream"
        >
          <div className="mb-3 flex items-center gap-2 px-1 py-2">
            <Mark size={30} />
            <b className="text-[17px] text-cream-soft">{th.admin.console}</b>
          </div>
          {ADMIN_NAV.map((g) => (
            <div key={g.group} className="flex flex-col gap-1">
              <h2 className="mt-3 px-0 font-sans text-[12px] font-normal tracking-[.06em] text-brand-cream opacity-70">
                {g.group}
              </h2>
              {g.items.map(([href, label, key]) => (
                <Link
                  key={key}
                  href={href}
                  aria-current={active === key ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[40px] items-center rounded-[10px] px-3 text-[14px] font-normal no-underline',
                    active === key
                      ? 'bg-brand-cream font-semibold text-brand-maroon hover:text-brand-maroon'
                      : 'text-cream-soft hover:bg-white/10 hover:text-cream-soft',
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div className="mt-auto flex flex-col gap-2 border-t border-white/20 pt-3 text-[14px]">
            <span className="flex flex-col">
              <b className="font-semibold">{me.displayName}</b>
              {me.roles?.some((r) => r.role === 'VERIFIER') && (
                <span className="text-[13px] text-cream-soft/80">{th.admin.team}</span>
              )}
            </span>
            <form action="/auth/admin-logout" method="post">
              <input type="hidden" name="csrf" value={csrf} />
              <button className="min-h-touch text-cream-soft underline">{th.admin.logout}</button>
            </form>
          </div>
        </nav>
        <main
          id="main"
          className={cn(
            'flex min-w-0 flex-1 flex-col gap-5 bg-ground py-6',
            // Boards: UI-A* 24px, MC-Admin-* 24px 28px
            MC_KEYS.includes(active) ? 'px-7' : 'px-6',
          )}
        >
          {children}
        </main>
      </div>
    </>
  );
}

/** Joined segmented control (UI-A2: "พระสงฆ์ | วัด") or filter pills (UI-A3), 40px / 36px high. */
export function Tabs({
  items,
  pills = false,
}: {
  items: { href: string; label: string; count?: number; active: boolean }[];
  pills?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap',
        pills ? 'gap-2' : 'w-fit overflow-hidden rounded-lg border border-border bg-surface',
      )}
    >
      {items.map((t, i) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={cn(
            'relative flex items-center gap-1 whitespace-nowrap no-underline',
            // 44px hit area around the board's smaller visual
            "after:absolute after:inset-x-0 after:-inset-y-[2px] after:content-['']",
            pills
              ? 'min-h-[36px] rounded-full border px-3 text-[13px]'
              : cn('min-h-[40px] px-5 text-[14px]', i > 0 && 'border-l border-border'),
            t.active
              ? pills
                ? 'border-kasaya-deep bg-kasaya-deep font-semibold text-surface hover:text-surface'
                : 'bg-kasaya-deep font-semibold text-surface hover:text-surface'
              : pills
                ? 'border-border bg-surface text-ink hover:text-ink'
                : 'bg-surface text-ink hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && <span>({t.count})</span>}
        </Link>
      ))}
    </div>
  );
}

/** Queue counters (UI-A1): five tiles, the open queue filled with the action colour. */
export function StatTiles({
  items,
}: {
  items: { href: string; label: string; count: number; active: boolean }[];
}) {
  return (
    <nav
      aria-label={th.admin.queue.title}
      className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3"
    >
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={cn(
            'flex flex-col rounded-[10px] border p-[14px] no-underline',
            t.active
              ? 'border-kasaya-deep bg-kasaya-deep text-surface hover:text-surface'
              : 'border-line bg-surface text-ink hover:border-kasaya-deep hover:text-ink',
          )}
        >
          <span className={cn('text-[13px]', !t.active && 'text-ink-muted')}>{t.label}</span>
          <span className="text-[24px] font-bold">{t.count}</span>
        </Link>
      ))}
    </nav>
  );
}

/**
 * Admin table. Default (UI-A*): 15px, header surface-subtle with bold ink, radius 14. `dense` (MC-Admin-*): 14px cells,
 * header 12px muted semibold, rows separated by a top border.
 */
export function Table({
  cols,
  children,
  dense = false,
  className,
}: {
  cols: readonly string[];
  children: React.ReactNode;
  dense?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('overflow-x-auto rounded-[14px] border border-line bg-surface', className)}>
      <table
        className={cn('w-full border-collapse text-left', dense ? 'text-[14px]' : 'text-[15px]')}
      >
        <thead>
          <tr className="bg-surface-subtle">
            {cols.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={cn(
                  'px-3',
                  dense ? 'py-[10px] text-[12px] font-semibold text-ink-muted' : 'py-3 font-bold',
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/**
 * Selectable table row: the whole row is the link (a stretched link inside the first cell), as the boards select by
 * clicking the row. Keeps a real anchor for keyboard and screen readers.
 */
export function RowLink({
  href,
  selected,
  children,
}: {
  href: string;
  selected?: boolean;
  children: React.ReactNode;
}) {
  const cells = Children.toArray(children);
  const [first, ...rest] = cells;
  return (
    <tr
      className={cn(
        'relative border-t border-line first:border-0 hover:bg-surface-subtle',
        selected && 'bg-line hover:bg-line',
      )}
    >
      {isValidElement<{ children?: React.ReactNode }>(first)
        ? cloneElement(
            first,
            undefined,
            <Link
              href={href}
              aria-current={selected ? 'true' : undefined}
              className="text-ink no-underline after:absolute after:inset-0 after:content-[''] hover:text-ink"
            >
              {first.props.children}
            </Link>,
          )
        : first}
      {rest}
    </tr>
  );
}

/** Status pill in admin tables (board: เผยแพร่ / ซ่อน). */
export function Pill({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-[10px] py-[2px] text-[12px] font-semibold',
        on ? 'bg-bodhi/15 text-bodhi' : 'bg-surface-subtle text-ink-muted',
      )}
    >
      {children}
    </span>
  );
}

export function Panel({
  title,
  meta,
  children,
  className,
}: {
  title: string;
  /** Muted text on the right of the title row (UI-A2: "พรรษา [n] · ส่งเมื่อ [วันที่]"). */
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        'flex flex-col gap-3 rounded-[10px] border border-line bg-surface p-4',
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h2 className="font-sans text-[16px] font-bold">{title}</h2>
        {meta && <span className="text-[14px] text-ink-muted">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

/** Page title of the MC-Admin-* boards: 24px/600 with the muted line right under it. */
export function AdminHeader({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-[24px] font-semibold">{title}</h1>
      {sub && <p className="text-[14px] text-ink-muted">{sub}</p>}
    </div>
  );
}

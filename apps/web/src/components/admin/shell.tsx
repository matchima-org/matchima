import Link from 'next/link';
import { Children, cloneElement, isValidElement } from 'react';
import { cookies } from 'next/headers';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { CSRF } from '@/lib/session';
import { Mark } from '../ui/logo';

import { adminNav, type AdminKey } from './nav';

/**
 * One /admin frame (UI-A1…A5, MC-Admin-*): maroon sidebar grouped by เรียนธรรม · ร่วมบุญ · ระบบ, then content.
 * Desktop only (≥ 1024px); smaller screens get a notice instead of the console. A page that is laid out for phones too
 * (`small`) shows there under a bar without the menu, whose other pages would only answer with that notice.
 */
const MC_KEYS: AdminKey[] = ['texts', 'courses', 'ai', 'board', 'live', 'members'];

export async function AdminShell({
  active,
  me,
  small = false,
  children,
}: {
  active: AdminKey;
  me: { displayName: string; roles: { role: string }[] };
  small?: boolean;
  children: React.ReactNode;
}) {
  const csrf = (await cookies()).get(CSRF)?.value ?? '';
  const roles = me.roles.map((r) => r.role);
  return (
    <>
      {!small && (
        <p className="flex min-h-dvh items-center justify-center p-6 text-center text-[18px] font-semibold lg:hidden">
          {th.admin.desktopOnly}
        </p>
      )}
      <div className={cn('min-h-dvh lg:flex', small ? 'flex flex-col lg:flex-row' : 'hidden')}>
        <nav
          aria-label="เมนูผู้ตรวจ"
          data-testid="admin-nav"
          className="flex shrink-0 justify-between bg-brand-maroon px-4 py-[6px] text-cream-soft lg:w-[240px] lg:flex-col lg:justify-start lg:px-[14px] lg:py-[18px]"
        >
          <div className="flex items-center gap-[10px] lg:mb-[6px]">
            <Mark size={30} />
            <b className="font-serif text-[17px] font-semibold text-ground">{th.admin.console}</b>
          </div>
          {adminNav(roles).map((g) => (
            <div key={g.group} className="hidden flex-col lg:flex">
              <h2 className="mb-1 mt-[14px] font-sans text-[12px] font-normal leading-[1.65] tracking-[.06em] opacity-70">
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
                      : 'text-cream-soft hover:bg-surface/10 hover:text-cream-soft',
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div className="flex flex-col text-[12px] lg:mt-auto lg:pt-3">
            <span className="hidden break-words text-cream-soft/80 lg:block">
              {me.displayName} ·{' '}
              {roles.includes('VERIFIER') ? th.admin.team : th.admin.audit.roles.BOARD_MODERATOR}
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
            'flex min-w-0 flex-1 flex-col gap-4 bg-ground py-6',
            // Boards: UI-A* 24px, MC-Admin-* 24px 28px
            MC_KEYS.includes(active) ? 'max-lg:px-4 lg:px-7' : 'px-6',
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

/** Pills over a list (MC-Admin-Board, MC-Admin-Live), 34px high with a 44px hit area. */
export function PillTabs({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((x) => (
        <Link
          key={x.href}
          href={x.href}
          aria-current={x.active ? 'page' : undefined}
          className={cn(
            "relative inline-flex min-h-[34px] items-center rounded-full border px-[14px] text-[13px] font-semibold no-underline after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-['']",
            x.active
              ? 'border-brand-maroon bg-brand-maroon text-cream-soft hover:text-cream-soft'
              : 'border-line bg-transparent text-ink hover:border-kasaya-deep hover:text-ink',
          )}
        >
          {x.label}
        </Link>
      ))}
    </nav>
  );
}

/** ก่อนหน้า · 1 / 3 · ถัดไป under a list that does not fit on one page. */
export function Pager({
  list,
  href,
  prev,
  next,
}: {
  list: { page: number; pageSize: number; total: number };
  href: (page: number) => string;
  prev: string;
  next: string;
}) {
  const pages = Math.ceil(list.total / list.pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label="หน้า" className="flex items-center gap-4 text-[14px]">
      {list.page > 1 && <Link href={href(list.page - 1)}>{prev}</Link>}
      <span>
        {list.page} / {pages}
      </span>
      {list.page < pages && <Link href={href(list.page + 1)}>{next}</Link>}
    </nav>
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
 * Admin table. Default (UI-A1): 15px, header surface-subtle with bold ink, radius 14; `small` (UI-A2 … A5): the same at
 * 14px. `dense` (MC-Admin-*): 14px cells, header 12px muted semibold, rows separated by a top border. `stack`: below 1280px each row is a block of its own and
 * the cells place themselves in it, for a table that shares its width with a card or stands on a phone.
 */
export function Table({
  cols,
  children,
  small = false,
  dense = false,
  stack = false,
  foot,
  className,
}: {
  cols: readonly string[];
  children: React.ReactNode;
  small?: boolean;
  dense?: boolean;
  stack?: boolean;
  /** A note under the rows, inside the frame of the table (MC-Admin-Live). */
  foot?: string;
  className?: string;
}) {
  return (
    <div className={cn('overflow-x-auto rounded-[14px] border border-line bg-surface', className)}>
      <table
        className={cn(
          'w-full border-collapse text-left',
          dense || small ? 'text-[14px]' : 'text-[15px]',
          stack && 'max-xl:block',
        )}
      >
        <thead className={cn(stack && 'max-xl:hidden')}>
          <tr className="border-b border-line bg-surface-subtle">
            {cols.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={cn(
                  'px-3 py-[10px]',
                  dense ? 'text-[12px] font-semibold text-ink-muted' : 'font-bold',
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn(stack && 'max-xl:block')}>{children}</tbody>
      </table>
      {foot && (
        <p className="border-t border-line px-[14px] py-3 text-[12px] leading-[1.7] text-ink-muted">
          {foot}
        </p>
      )}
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
  tone = 'line',
  className,
  children,
}: {
  href: string;
  selected?: boolean;
  /** Colour of the selected row: MC-Admin-Board draws it lighter than UI-A*. */
  tone?: 'line' | 'ground';
  className?: string;
  children: React.ReactNode;
}) {
  const cells = Children.toArray(children);
  const [first, ...rest] = cells;
  return (
    <tr
      className={cn(
        'relative border-t border-line first:border-0 hover:bg-surface-subtle',
        selected && (tone === 'ground' ? 'bg-ground hover:bg-ground' : 'bg-line hover:bg-line'),
        className,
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
    <div className="flex flex-col">
      <h1 className="text-[24px] font-semibold leading-[1.35]">{title}</h1>
      {sub && <p className="text-[14px] text-ink-muted">{sub}</p>}
    </div>
  );
}

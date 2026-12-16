import Link from 'next/link';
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
              <h2 className="mt-3 px-0 font-sans text-[13px] font-semibold text-brand-cream/80">
                {g.group}
              </h2>
              {g.items.map(([href, label, key]) => (
                <Link
                  key={key}
                  href={href}
                  aria-current={active === key ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[40px] items-center rounded-[10px] px-3 text-[15px] font-semibold no-underline',
                    active === key
                      ? 'bg-cream-soft text-brand-maroon hover:text-brand-maroon'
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
        <main id="main" className="flex min-w-0 flex-1 flex-col gap-5 bg-ground p-8">
          {children}
        </main>
      </div>
    </>
  );
}

export function Tabs({
  items,
}: {
  items: { href: string; label: string; count?: number; active: boolean }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={cn(
            'flex min-h-touch items-center gap-1 rounded-full border px-4 text-[14px] no-underline',
            t.active
              ? 'border-kasaya-deep bg-kasaya-deep font-semibold text-surface hover:text-surface'
              : 'border-border bg-surface text-ink hover:text-ink',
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

export function Table({ cols, children }: { cols: readonly string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line bg-ground">
            {cols.map((c, i) => (
              <th key={i} scope="col" className="px-3 py-2 font-semibold">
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

export function RowLink({
  href,
  selected,
  children,
}: {
  href: string;
  selected?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tr className={cn('border-b border-line last:border-0', selected && 'bg-ground')}>
      {children}
      <td className="whitespace-nowrap px-3 py-2 text-right">
        <Link href={href} className="font-semibold">
          เปิดดู
        </Link>
      </td>
    </tr>
  );
}

/** Status pill in admin tables (board: เผยแพร่ / ซ่อน). */
export function Pill({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-[28px] items-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold',
        on ? 'bg-bodhi/15 text-bodhi' : 'bg-surface-subtle text-ink-muted',
      )}
    >
      {children}
    </span>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5"
    >
      <h2 className="text-[20px]">{title}</h2>
      {children}
    </section>
  );
}

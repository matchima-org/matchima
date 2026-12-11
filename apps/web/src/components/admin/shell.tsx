import Link from 'next/link';
import { cookies } from 'next/headers';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { CSRF } from '@/lib/session';
import { Mark } from '../ui/logo';

const NAV = [
  ['/admin/giving', th.admin.nav.queue, 'queue'],
  ['/admin/giving/identity', th.admin.nav.identities, 'identities'],
  ['/admin/giving/slips', th.admin.nav.slips, 'slips'],
  ['/admin/giving/overdue', th.admin.nav.overdue, 'overdue'],
  ['/admin/giving/reports', th.admin.nav.reports, 'reports'],
  ['/admin/audit', th.admin.nav.audit, 'audit'],
  ['/admin/giving/stats', th.admin.nav.stats, 'stats'],
] as const;

/** UI-A* frame: sidebar + content, desktop only (≥ 1024px). Smaller screens get a notice instead of the console. */
export async function AdminShell({
  active,
  me,
  children,
}: {
  active: (typeof NAV)[number][2];
  me: { displayName: string };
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
          className="flex w-[240px] shrink-0 flex-col gap-1 bg-ink p-4 text-surface"
        >
          <div className="mb-4 flex items-center gap-2">
            <Mark size={32} />
            <span className="flex flex-col leading-tight">
              <b>Matchima</b>
              <span className="text-[13px] opacity-80">{th.admin.team}</span>
            </span>
          </div>
          {NAV.map(([href, label, key]) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-2 text-[15px] text-surface no-underline hover:bg-surface/10 hover:text-surface',
                active === key && 'bg-surface/15 font-semibold',
              )}
            >
              {label}
            </Link>
          ))}
          <div className="mt-auto flex flex-col gap-2 border-t border-surface/20 pt-3 text-[14px]">
            <span>{me.displayName}</span>
            <form action="/auth/admin-logout" method="post">
              <input type="hidden" name="csrf" value={csrf} />
              <button className="text-surface underline">{th.admin.logout}</button>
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
            'flex min-h-touch items-center gap-2 rounded-md border px-4 text-[15px] no-underline',
            t.active
              ? 'border-2 border-kasaya-deep bg-surface font-semibold text-kasaya-deep'
              : 'border-border bg-surface text-ink hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="rounded-full bg-ground px-2 text-[13px]">{t.count}</span>
          )}
        </Link>
      ))}
    </div>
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

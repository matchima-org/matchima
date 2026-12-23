import { DEFAULT_POLICY } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { FollowUpForm } from '@/components/admin/actions';
import { AdminShell, Table } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';
import { thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.admin.overdue.title };
export const dynamic = 'force-dynamic';

type FollowUp = { channel: 'PHONE' | 'LINE' | 'COORDINATOR'; note: string; createdAt: string };
type Item = {
  id: string;
  title: string;
  temple: { name: string };
  dueAt: string | null;
  daysLeft: number | null;
  daysOverdue?: number;
  escalated?: boolean;
  followUps: FollowUp[];
};

/** UI-A4-Overdue: proof due within 7 days, overdue (temple blocked), over 60 days (escalated). */
export default async function Overdue() {
  const me = await requireAdmin();
  const t = th.admin.overdue;
  const { overdue, soon } = await adminApi<{ overdue: Item[]; soon: Item[] }>('/admin/overdue');
  const escalated = overdue.filter((o) => o.escalated);
  const rows = [
    ...overdue.map((o) => ({
      ...o,
      kind: o.escalated ? ('escalated' as const) : ('blocked' as const),
    })),
    ...soon.map((s) => ({ ...s, kind: 'soon' as const })),
  ];
  const box = 'flex flex-col rounded-[10px] border bg-surface p-[14px]';
  const label = 'text-[13px] text-ink-muted';
  const num = 'text-[24px] font-bold';
  const cap = 'text-[12px] text-ink-muted';
  return (
    <AdminShell active="overdue" me={me}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-[28px] font-semibold">{t.title}</h1>
        <p className="text-[14px] text-ink-muted">{t.rule(DEFAULT_POLICY.proofDueDays)}</p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className={`${box} border-line`}>
          <span className={label}>{t.soon(DEFAULT_POLICY.proofReminderDays)[0]}</span>
          <span className={num}>{soon.length}</span>
          <span className={cap}>{t.soon(DEFAULT_POLICY.proofReminderDays)[1]}</span>
        </div>
        <div className={`${box} border-2 border-kasaya-deep`}>
          <span className={label}>{t.blocked[0]}</span>
          <span className={num}>{overdue.length - escalated.length}</span>
          <span className={cap}>{t.blocked[1]}</span>
        </div>
        <div className={`${box} border-line`}>
          <span className={label}>{t.escalated(DEFAULT_POLICY.proofEscalationDays)[0]}</span>
          <span className={num}>{escalated.length}</span>
          <span className={cap}>{t.escalated(DEFAULT_POLICY.proofEscalationDays)[1]}</span>
        </div>
      </div>
      <Table cols={t.cols}>
        {rows.length === 0 && (
          <tr>
            <td colSpan={7} className="px-3 py-6 text-center text-ink-muted">
              {th.admin.queue.empty}
            </td>
          </tr>
        )}
        {rows.map((r) => {
          const f = r.followUps[0];
          return (
            <tr key={r.id} className="border-b border-line align-top last:border-0">
              <td className="px-3 py-[10px]">{r.temple.name}</td>
              <td className="px-3 py-[10px]">
                <Link
                  href={`/admin/giving?id=${r.id}`}
                  className="text-ink no-underline hover:underline"
                >
                  {r.title}
                </Link>
              </td>
              <td className="px-3 py-[10px]">{r.dueAt ? thaiDate(r.dueAt) : '–'}</td>
              <td className="px-3 py-[10px]">
                {r.kind === 'soon' ? t.left(r.daysLeft ?? 0) : t.over(r.daysOverdue ?? 0)}
              </td>
              <td className="px-3 py-[10px]">
                {f ? `${t.channel[f.channel]} · ${thaiDate(f.createdAt)}` : t.auto}
              </td>
              <td className="px-3 py-[10px]">{t.status[r.kind]}</td>
              <td className="px-3 py-[10px]">
                <FollowUpForm needId={r.id} />
              </td>
            </tr>
          );
        })}
      </Table>
      <p className="text-[13px] text-ink-muted">{t.footer}</p>
    </AdminShell>
  );
}

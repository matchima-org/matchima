import { DEFAULT_POLICY } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { FollowUpForm } from '@/components/admin/actions';
import { AdminShell, Table } from '@/components/admin/shell';
import { Badge } from '@/components/ui/badge';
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
  const box = 'flex flex-col gap-1 rounded-lg border bg-surface p-4';
  return (
    <AdminShell active="overdue" me={me}>
      <h1 className="text-[28px]">{t.title}</h1>
      <p className="text-ink-muted">{t.rule(DEFAULT_POLICY.proofDueDays)}</p>
      <div className="grid grid-cols-3 gap-4">
        <div className={`${box} border-line`}>
          <b>{t.soon(DEFAULT_POLICY.proofReminderDays)[0]}</b>
          <span className="text-[28px] font-semibold">{soon.length}</span>
          <span className="text-[13px] text-ink-muted">
            {t.soon(DEFAULT_POLICY.proofReminderDays)[1]}
          </span>
        </div>
        <div className={`${box} border-alert`}>
          <b>{t.blocked[0]}</b>
          <span className="text-[28px] font-semibold">{overdue.length - escalated.length}</span>
          <span className="text-[13px] text-ink-muted">{t.blocked[1]}</span>
        </div>
        <div className={`${box} border-alert`}>
          <b>{t.escalated(DEFAULT_POLICY.proofEscalationDays)[0]}</b>
          <span className="text-[28px] font-semibold">{escalated.length}</span>
          <span className="text-[13px] text-ink-muted">
            {t.escalated(DEFAULT_POLICY.proofEscalationDays)[1]}
          </span>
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
              <td className="px-3 py-2">{r.temple.name}</td>
              <td className="px-3 py-2 font-semibold">
                <Link href={`/admin/giving?id=${r.id}`}>{r.title}</Link>
              </td>
              <td className="px-3 py-2">{r.dueAt ? thaiDate(r.dueAt) : '–'}</td>
              <td className="px-3 py-2">
                {r.kind === 'soon' ? t.left(r.daysLeft ?? 0) : t.over(r.daysOverdue ?? 0)}
              </td>
              <td className="px-3 py-2">
                {f ? `${t.channel[f.channel]} · ${thaiDate(f.createdAt)}` : t.auto}
              </td>
              <td className="px-3 py-2">
                <Badge tone={r.kind === 'soon' ? 'open' : 'overdue'}>{t.status[r.kind]}</Badge>
              </td>
              <td className="px-3 py-2">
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

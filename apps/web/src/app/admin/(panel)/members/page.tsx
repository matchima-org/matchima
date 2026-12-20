import type { AdminMemberRequestRow } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminHeader, AdminShell, Table } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { adminApi, requireAdmin } from '@/lib/admin';
import { thaiDate } from '@/lib/format';

const t = adminLearn.members;
export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /admin/members (MC-Admin-Members): data requests; the api writes member.requests.view to the Audit Log. */
export default async function Members() {
  const me = await requireAdmin();
  const rows = await adminApi<AdminMemberRequestRow[]>('/admin/members/requests');
  return (
    <AdminShell active="members" me={me}>
      <AdminHeader title={t.title} sub={t.lead} />
      {rows.length === 0 ? (
        <p className="text-ink-muted">{t.empty}</p>
      ) : (
        <Table cols={[...t.cols, '']} dense>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-line first:border-0">
              <td className="px-3 py-3">{r.displayName}</td>
              <td className="px-3 py-3">{t.kind[r.kind]}</td>
              <td className="px-3 py-3">{thaiDate(r.createdAt)}</td>
              <td className="px-3 py-3">{r.status === 'PENDING' ? t.due : '—'}</td>
              <td className="px-3 py-3">{t.status[r.status]}</td>
              <td className="px-3 py-3 text-right">
                <Link href={`/admin/members/${r.userId}`} className="font-semibold">
                  {t.open}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p role="note" className="rounded-[12px] bg-alert-soft px-[14px] py-3 text-[14px]">
        {t.ownerOnly}
      </p>
    </AdminShell>
  );
}

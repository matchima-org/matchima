import type { AdminMemberRequestRow } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminShell, Table } from '@/components/admin/shell';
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
      <h1 className="text-[28px]">{t.title}</h1>
      <p className="text-ink-muted">{t.lead}</p>
      <p role="note" className="rounded-md border border-line bg-surface p-4 text-[14px]">
        {t.ownerOnly}
      </p>
      {rows.length === 0 ? (
        <p className="text-ink-muted">{t.empty}</p>
      ) : (
        <Table cols={[...t.cols, '']}>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="px-3 py-2">{r.displayName}</td>
              <td className="px-3 py-2">{t.kind[r.kind]}</td>
              <td className="px-3 py-2">{thaiDate(r.createdAt)}</td>
              <td className="px-3 py-2">{r.status === 'PENDING' ? t.due : '—'}</td>
              <td className="px-3 py-2">{t.status[r.status]}</td>
              <td className="px-3 py-2 text-right">
                <Link href={`/admin/members/${r.userId}`} className="font-semibold">
                  {t.open}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminShell>
  );
}

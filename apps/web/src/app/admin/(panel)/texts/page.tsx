import type { Metadata } from 'next';
import { AdminHeader, AdminShell, Pill, Table } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { requireAdmin } from '@/lib/admin';
import { corpus } from '@/lib/corpus';

const t = adminLearn.texts;
export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /admin/texts (MC-Admin-Texts): editions and rights from the corpus connector. Import stays locked. */
export default async function Texts() {
  const me = await requireAdmin();
  const r = await corpus().editions();
  return (
    <AdminShell active="texts" me={me}>
      <AdminHeader title={t.title} sub={t.lead} />
      <p role="status" className="rounded-[12px] bg-alert-soft px-4 py-3 text-[14px] text-ink">
        {t.locked}
      </p>
      {r.ok ? (
        <Table cols={t.cols} dense>
          {r.value.map((e) => (
            <tr key={e.id} className="border-t border-line first:border-0">
              <td className="px-3 py-3">
                <b>{e.name}</b>
                <span className="block text-[13px] text-ink-muted">
                  {[e.publisher, e.year].filter(Boolean).join(' · ')}
                </span>
              </td>
              <td className="px-3 py-3">arnon.online</td>
              <td className="px-3 py-3">{t.level(e.rightsLevel)}</td>
              <td className="px-3 py-3">{e.license}</td>
              <td className="px-3 py-3">
                <Pill on={e.rightsLevel === 3}>{e.rightsLevel === 3 ? t.open : t.closed}</Pill>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <p>{t.down}</p>
      )}
    </AdminShell>
  );
}

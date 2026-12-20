import type { Metadata } from 'next';
import { AdminHeader, AdminShell, Pill, Table } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { requireAdmin } from '@/lib/admin';
import { TRACKS } from '@/lib/learning';

const t = adminLearn.courses;
export const metadata: Metadata = { title: t.title };

/** /admin/courses (MC-Admin-Courses): read-only view of the course registry (content blank). */
export default async function Courses() {
  const me = await requireAdmin();
  return (
    <AdminShell active="courses" me={me}>
      <AdminHeader title={t.title} sub={t.lead} />
      <Table cols={t.cols} dense>
        {TRACKS.flatMap((tr) =>
          tr.levels.map((l) => (
            <tr key={`${tr.id}/${l.id}`} className="border-t border-line first:border-0">
              <td className="px-3 py-3">
                <b>{tr.name}</b> › {l.name}
              </td>
              <td className="px-3 py-3">
                {t.lessons(l.subjects.reduce((n, s) => n + s.lessons.length, 0))}
              </td>
              <td className="px-3 py-3">{t.noCites}</td>
              <td className="px-3 py-3">
                <Pill on={false}>{t.template}</Pill>
              </td>
            </tr>
          )),
        )}
      </Table>
      <p className="rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">{t.note}</p>
    </AdminShell>
  );
}

import type { Metadata } from 'next';
import { AdminShell, Pill, Table } from '@/components/admin/shell';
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
      <h1 className="text-[28px]">{t.title}</h1>
      <p className="text-ink-muted">{t.lead}</p>
      <Table cols={t.cols}>
        {TRACKS.flatMap((tr) =>
          tr.levels.map((l) => (
            <tr key={`${tr.id}/${l.id}`} className="border-b border-line last:border-0">
              <td className="px-3 py-2">
                {tr.name} › {l.name}
              </td>
              <td className="px-3 py-2">
                {t.lessons(l.subjects.reduce((n, s) => n + s.lessons.length, 0))}
              </td>
              <td className="px-3 py-2">{t.noCites}</td>
              <td className="px-3 py-2">
                <Pill on={false}>{t.template}</Pill>
              </td>
            </tr>
          )),
        )}
      </Table>
      <p className="text-[14px] text-ink-muted">{t.note}</p>
    </AdminShell>
  );
}

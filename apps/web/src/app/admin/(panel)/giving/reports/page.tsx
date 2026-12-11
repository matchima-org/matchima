import type { Metadata } from 'next';
import Link from 'next/link';
import { NoteActions } from '@/components/admin/actions';
import { AdminShell } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';
import { thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.admin.reports.title };
export const dynamic = 'force-dynamic';

type Report = {
  id: string;
  targetType: 'NEED' | 'TEMPLE';
  targetId: string;
  reason: keyof typeof th.report.reasons;
  detail: string | null;
  createdAt: string;
};

/** Reports from donors ("รายงานสิ่งผิดปกติ"). No hi-fi screen: Design System parts (DECISIONS_PENDING P7-3). */
export default async function Reports() {
  const me = await requireAdmin();
  const t = th.admin.reports;
  const rows = await adminApi<Report[]>('/admin/reports');
  return (
    <AdminShell active="reports" me={me}>
      <h1 className="text-[28px]">{t.title}</h1>
      {rows.length === 0 && <p className="text-ink-muted">{t.empty}</p>}
      <div className="grid grid-cols-2 gap-4">
        {rows.map((r) => (
          <section
            key={r.id}
            className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4"
          >
            <div className="flex justify-between text-[14px]">
              <b>{th.report.reasons[r.reason]}</b>
              <span className="text-ink-muted">{thaiDate(r.createdAt)}</span>
            </div>
            <Link
              href={
                r.targetType === 'NEED'
                  ? `/admin/giving?id=${r.targetId}`
                  : `/giving/temples/${r.targetId}`
              }
            >
              {r.targetType === 'NEED' ? 'Need' : 'วัด'} {r.targetId}
            </Link>
            {r.reason === 'HEALTH_DATA_EXPOSED' && (
              <span className="text-[14px] font-semibold text-alert">{t.paused}</span>
            )}
            {r.detail && <p className="whitespace-pre-line text-[15px]">{r.detail}</p>}
            <NoteActions
              noteLabel={t.note}
              actions={[
                {
                  label: t.resolve,
                  endpoint: `/admin/reports/${r.id}/resolve`,
                  body: { dismiss: false },
                },
                {
                  label: t.dismiss,
                  endpoint: `/admin/reports/${r.id}/resolve`,
                  body: { dismiss: true },
                  tone: 'secondary',
                },
              ]}
            />
          </section>
        ))}
      </div>
    </AdminShell>
  );
}

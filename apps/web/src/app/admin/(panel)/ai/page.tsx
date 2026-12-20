import type { Metadata } from 'next';
import { AdminHeader, AdminShell } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { requireAdmin } from '@/lib/admin';
import { isPreview } from '@/lib/site-mode';

const t = adminLearn.ai;
export const metadata: Metadata = { title: t.title };

/** /admin/ai (MC-Admin-AI): nothing to review yet because no question is stored; shows the rules every answer follows. */
export default async function AdminAi() {
  const me = await requireAdmin();
  return (
    <AdminShell active="ai" me={me}>
      <AdminHeader title={t.title} sub={t.lead} />
      {/* internal detail: only while the site runs in preview mode, before a real provider exists */}
      {isPreview() && (
        <p className="text-[13px] text-ink-muted">{t.provider('fake (ยังไม่เลือกผู้ให้บริการ)')}</p>
      )}
      <p
        role="status"
        className="rounded-[12px] border border-line bg-surface px-4 py-3 text-[14px]"
      >
        {t.empty}
      </p>
      <section className="flex flex-col gap-1 rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">
        <b>{t.rules}</b>
        <ul className="list-disc pl-5">
          {t.ruleList.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}

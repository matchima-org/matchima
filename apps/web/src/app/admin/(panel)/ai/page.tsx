import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { requireAdmin } from '@/lib/admin';

const t = adminLearn.ai;
export const metadata: Metadata = { title: t.title };

/** /admin/ai (MC-Admin-AI): nothing to review yet because no question is stored; shows the rules every answer follows. */
export default async function AdminAi() {
  const me = await requireAdmin();
  return (
    <AdminShell active="ai" me={me}>
      <h1 className="text-[28px]">{t.title}</h1>
      <p className="text-ink-muted">{t.lead}</p>
      <p className="text-[14px]">{t.provider('fake (ยังไม่เลือกผู้ให้บริการ)')}</p>
      <p role="status" className="rounded-lg border border-line bg-surface p-5">
        {t.empty}
      </p>
      <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[20px]">{t.rules}</h2>
        <ul className="list-disc pl-5">
          {t.ruleList.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}

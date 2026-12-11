import type { AdminMemberView } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminShell, Panel } from '@/components/admin/shell';
import { adminLearn } from '@/i18n/th-admin-learn';
import { adminApi, requireAdmin } from '@/lib/admin';
import { ApiError } from '@/lib/api';
import { thaiDate } from '@/lib/format';

const t = adminLearn.members;
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** /admin/members/[id]: one member's account. Opening it writes member.view to the Audit Log (api). */
export default async function Member({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  let m: AdminMemberView;
  try {
    m = await adminApi<AdminMemberView>(`/admin/members/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
  const f = t.fields;
  const rows: [string, string][] = [
    [f.name, m.displayName],
    [f.line, m.lineLinked ? t.yes : t.no],
    [f.since, thaiDate(m.createdAt)],
    [f.status, m.status],
    [f.roles, m.roles.join(', ') || '—'],
    [
      f.notify,
      [
        m.notify.lessons && 'บทเรียน',
        m.notify.givingReports && 'รายงานผลร่วมบุญ',
        m.notify.news && 'ข่าว',
      ]
        .filter(Boolean)
        .join(', ') || '—',
    ],
  ];
  return (
    <AdminShell active="members" me={me}>
      <Link href="/admin/members" className="text-[14px] font-semibold">
        ‹ {t.back}
      </Link>
      <h1 className="text-[28px]">{m.displayName}</h1>
      <p role="status" className="text-[14px] text-ink-muted">
        {t.viewed}
      </p>
      <Panel title={t.profile}>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title={t.consents}>
        <ul>
          {m.consents.map((c) => (
            <li key={c.kind + c.version}>
              {c.kind} · {c.version} · {thaiDate(c.acceptedAt)}
            </li>
          ))}
          {m.consents.length === 0 && <li>—</li>}
        </ul>
      </Panel>
      <Panel title={t.requests}>
        <ul>
          {m.requests.map((r) => (
            <li key={r.id}>
              {t.kind[r.kind]} · {thaiDate(r.createdAt)} · {t.status[r.status]}
            </li>
          ))}
          {m.requests.length === 0 && <li>—</li>}
        </ul>
      </Panel>
    </AdminShell>
  );
}

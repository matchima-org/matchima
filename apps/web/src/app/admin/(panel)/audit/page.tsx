import {
  AUDIT_ACTOR_FILTERS,
  AUDIT_ENTITY_FILTERS,
  needStatusBadge,
  type NeedStatus,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminShell, Table } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';

export const metadata: Metadata = { title: th.admin.audit.title };
export const dynamic = 'force-dynamic';

type Row = {
  id: string;
  createdAt: string;
  actorKind: 'USER' | 'VERIFIER' | 'MODERATOR' | 'SYSTEM';
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  targetName: string | null;
  before: unknown;
  after: unknown;
  meta: Record<string, unknown> | null;
};
type PageT = { items: Row[]; total: number; page: number; pageSize: number };

const fmt = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bangkok',
});

/** Status codes shown as the Thai status labels the rest of the site uses; unknown values stay as written. */
const status = (v: string) => {
  const l = needStatusBadge(v as NeedStatus).label;
  return l && l !== v ? l : v;
};

/** Short detail line. Values are already minimised by the api (no documents, slips or health data in the log). */
function detail(r: Row) {
  const parts: string[] = [];
  const b = r.before as { status?: string } | null;
  const a = r.after as Record<string, unknown> | null;
  if (b?.status && a?.status) parts.push(`${status(b.status)} → ${status(String(a.status))}`);
  else if (a) parts.push(JSON.stringify(a).slice(0, 80));
  const note = r.meta?.note;
  if (typeof note === 'string' && note) parts.push(note.slice(0, 80));
  return parts.join(' · ');
}

/** UI-A5-Audit: read-only, filterable, CSV export. No edit or delete exists anywhere (append-only). */
export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const actor = AUDIT_ACTOR_FILTERS.includes(sp.actor as never) ? sp.actor! : 'ALL';
  const entity = AUDIT_ENTITY_FILTERS.includes(sp.entity as never) ? sp.entity! : 'ALL';
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? '').slice(0, 100);
  const qs = new URLSearchParams({ actor, entity, page: String(page), ...(q ? { q } : {}) });
  const data = await adminApi<PageT>(`/admin/audit?${qs}`);
  const t = th.admin.audit;
  const csv = new URLSearchParams({ actor, entity, ...(q ? { q } : {}) });
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const sel = 'min-h-[40px] rounded-lg border border-border bg-surface px-3 text-[15px]';
  const link = (p: number) =>
    `/admin/audit?${new URLSearchParams({ ...Object.fromEntries(qs), page: String(p) })}`;
  return (
    <AdminShell active="audit" me={me}>
      <form className="flex flex-wrap items-center justify-between gap-3" action="/admin/audit">
        <h1 className="text-[28px] font-semibold">{t.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[14px]">
            {t.actor}
            <select name="actor" defaultValue={actor} className={sel}>
              {AUDIT_ACTOR_FILTERS.map((a) => (
                <option key={a} value={a}>
                  {t.actors[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[14px]">
            {t.entity}
            <select name="entity" defaultValue={entity} className={sel}>
              {AUDIT_ENTITY_FILTERS.map((a) => (
                <option key={a} value={a}>
                  {t.entities[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[14px]">
            {t.search}
            <input name="q" defaultValue={q} className={sel} />
          </label>
          <button className="min-h-[40px] rounded-lg border border-border bg-surface px-4 text-[15px]">
            {t.filter}
          </button>
          <a
            href={`/bff-admin/admin/audit.csv?${csv}`}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-border bg-surface px-4 text-[15px] text-ink no-underline hover:text-ink"
          >
            {t.csv}
          </a>
        </div>
      </form>
      <Table cols={t.cols}>
        {data.items.map((r) => (
          <tr key={r.id} className="border-b border-line align-top last:border-0">
            <td className="whitespace-nowrap px-3 py-2">{fmt.format(new Date(r.createdAt))}</td>
            <td className="whitespace-nowrap px-3 py-2">
              {r.actorKind === 'SYSTEM'
                ? t.system
                : `${r.actorName ?? '–'}${r.actorRole ? ` (${t.roles[r.actorRole] ?? r.actorRole})` : ''}`}
            </td>
            <td className="whitespace-nowrap px-3 py-2">{t.actions[r.action] ?? r.action}</td>
            <td className="px-3 py-2">
              {r.targetName ??
                `${t.entityTypes[r.entityType] ?? r.entityType} ${r.entityId.slice(0, 10)}`}
            </td>
            <td className="px-3 py-2 text-ink-muted">{detail(r)}</td>
          </tr>
        ))}
      </Table>
      <nav aria-label="หน้า" className="flex items-center gap-4 text-[14px]">
        {page > 1 && <Link href={link(page - 1)}>{t.prev}</Link>}
        <span>
          {page} / {pages} · {data.total}
        </span>
        {page < pages && <Link href={link(page + 1)}>{t.next}</Link>}
      </nav>
      <p className="text-[13px] text-ink-muted">{t.footer}</p>
    </AdminShell>
  );
}

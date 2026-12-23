import { NEED_CATEGORY_LABEL, type KpiRate, type KpiReport } from '@matchima/shared';
import type { Metadata } from 'next';
import { AdminShell, Table } from '@/components/admin/shell';
import { Badge } from '@/components/ui/badge';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';

export const metadata: Metadata = { title: th.admin.stats.title };
export const dynamic = 'force-dynamic';

const fmt = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bangkok',
});

/** PRD §7 pilot KPIs for the team. Green (bodhi) is not used: it means verified/done only (Design System). No hi-fi screen: plain tables from the Design System (DECISIONS_PENDING P10-6). */
export default async function Stats() {
  const me = await requireAdmin();
  const t = th.admin.stats;
  const r = await adminApi<KpiReport>('/admin/stats');
  const rows = Object.keys(t.rows) as (keyof typeof t.rows)[];
  const met = (k: KpiRate) => k.percent !== null && k.percent >= k.target;
  return (
    <AdminShell active="stats" me={me}>
      <h1 className="text-[28px]">{t.title}</h1>
      <p className="text-ink-muted">{t.lead}</p>
      <Table cols={t.cols}>
        {rows.map((k) => {
          const v = r[k];
          return (
            <tr key={k} className="border-b border-line last:border-0">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                <b>{t.rows[k][0]}</b>
                <span className="block text-[13px] text-ink-muted">{t.rows[k][1]}</span>
              </th>
              <td className="px-3 py-[10px]">
                {v.percent === null ? (
                  <span className="text-ink-muted">{t.noData}</span>
                ) : (
                  <Badge tone={met(v) ? 'info' : 'neutral'}>
                    {v.percent}% · {met(v) ? t.met : t.below}
                  </Badge>
                )}
              </td>
              <td className="px-3 py-[10px]">≥ {v.target}%</td>
              <td className="px-3 py-[10px]">
                {v.numerator} / {v.denominator}
              </td>
            </tr>
          );
        })}
      </Table>
      <h2 className="text-[20px]">{t.timeTitle}</h2>
      <Table cols={t.timeCols}>
        {r.timeToFund.length === 0 && (
          <tr>
            <td colSpan={4} className="px-3 py-4 text-center text-ink-muted">
              {t.noData}
            </td>
          </tr>
        )}
        {r.timeToFund.map((c) => (
          <tr key={c.category} className="border-b border-line last:border-0">
            <td className="px-3 py-[10px]">{NEED_CATEGORY_LABEL[c.category]}</td>
            <td className="px-3 py-[10px]">
              {c.targetDays !== null ? (
                <Badge tone={c.medianDays <= c.targetDays ? 'info' : 'neutral'}>
                  {c.medianDays} · {c.medianDays <= c.targetDays ? t.met : t.below}
                </Badge>
              ) : (
                c.medianDays
              )}
            </td>
            <td className="px-3 py-[10px]">{c.targetDays !== null ? `≤ ${c.targetDays}` : '–'}</td>
            <td className="px-3 py-[10px]">{c.count}</td>
          </tr>
        ))}
      </Table>
      <p className="text-[13px] text-ink-muted">
        {t.at} {fmt.format(new Date(r.generatedAt))}
      </p>
    </AdminShell>
  );
}

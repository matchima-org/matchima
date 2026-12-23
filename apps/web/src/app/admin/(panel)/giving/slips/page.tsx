import type { SlipReviewItem } from '@matchima/shared';
import type { Metadata } from 'next';
import { DocButton, NoteActions } from '@/components/admin/actions';
import { AdminShell, Panel, RowLink, Table, Tabs } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';
import { baht, thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.admin.slips.title };
export const dynamic = 'force-dynamic';

type Tab = 'mismatch' | 'unreadable' | 'auto';

/** UI-A3-Slips. Recorded amounts are append-only: a resolution creates the Donation row, corrections are adjustment rows. */
export default async function Slips({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; id?: string }>;
}) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const tab: Tab = sp.tab === 'unreadable' || sp.tab === 'auto' ? sp.tab : 'mismatch';
  const t = th.admin.slips;
  const [counts, rows] = await Promise.all([
    adminApi<Record<Tab, number>>('/admin/slips/counts'),
    adminApi<SlipReviewItem[]>(`/admin/slips?tab=${tab}`),
  ]);
  // Boards open with the first row selected and the panel filled.
  const selectedId = sp.id ?? rows[0]?.id;
  const s = rows.find((r) => r.id === selectedId);
  const issues = (r: SlipReviewItem) => r.issues.map((i) => t.issues[i] ?? i).join(', ') || '–';
  return (
    <AdminShell active="slips" me={me}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold">{t.title}</h1>
        <Tabs
          pills
          items={(Object.keys(t.tabs) as Tab[]).map((k) => ({
            href: `/admin/giving/slips?tab=${k}`,
            label: t.tabs[k],
            count: counts[k],
            active: tab === k,
          }))}
        />
      </div>
      <p className="rounded-[10px] border border-line bg-surface px-4 py-3 text-[13px]">
        {t.leadParts.map((part, i) => (i % 2 === 1 ? <b key={i}>{part}</b> : part))}
      </p>
      <div className="flex flex-wrap items-start gap-4">
        <Table cols={t.cols} className="min-w-0 flex-[3_1_520px]">
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-6 text-center text-ink-muted">
                {th.admin.queue.empty}
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <RowLink
              key={r.id}
              href={`/admin/giving/slips?tab=${tab}&id=${r.id}`}
              selected={r.id === selectedId}
            >
              <td className="px-3 py-[10px]">{thaiDate(r.createdAt)}</td>
              <td className="px-3 py-[10px] font-semibold">{r.needTitle}</td>
              <td className="px-3 py-[10px]">{baht(r.claimedSatang)}</td>
              <td className="px-3 py-[10px]">{r.slipSatang === null ? '—' : baht(r.slipSatang)}</td>
              <td className="px-3 py-[10px]">{issues(r)}</td>
            </RowLink>
          ))}
        </Table>
        {s ? (
          <Panel title={`${issues(s)} · ${s.needTitle}`} className="min-w-0 flex-[2_1_320px]">
            <DocButton slipId={s.id} label={t.image} isPrivate />
            <dl className="grid grid-cols-2 gap-[6px] text-[14px]">
              <div className="contents">
                <dt className="text-ink-muted">{t.receiver}</dt>
                <dd>
                  {s.receiverOnSlip ?? '—'} {s.receiverMatches ? '✓' : '✗'}
                </dd>
              </div>
              <div className="contents">
                <dt className="text-ink-muted">{t.claimed}</dt>
                <dd>{baht(s.claimedSatang)} บาท</dd>
              </div>
              <div className="contents">
                <dt className="text-ink-muted">{t.onSlip}</dt>
                <dd className="font-semibold">
                  {s.slipSatang === null ? '—' : `${baht(s.slipSatang)} บาท`}
                </dd>
              </div>
            </dl>
            {s.status === 'NEEDS_REVIEW' && !s.receiverMatches && (
              <p role="note" className="rounded-md border border-alert p-3 text-[14px] text-alert">
                {t.wrongReceiver}
              </p>
            )}
            {s.status === 'NEEDS_REVIEW' && (
              <NoteActions
                noteLabel={t.note}
                after={`/admin/giving/slips?tab=${tab}`}
                actions={[
                  ...(s.slipSatang !== null && s.receiverMatches
                    ? [
                        {
                          label: t.recordSlip(baht(s.slipSatang)),
                          endpoint: `/admin/slips/${s.id}/resolve`,
                          body: { action: 'RECORD_SLIP_AMOUNT', slipAmountSatang: s.slipSatang },
                        },
                      ]
                    : []),
                  ...(s.receiverMatches
                    ? [
                        {
                          label: t.recordClaimed,
                          endpoint: `/admin/slips/${s.id}/resolve`,
                          body: { action: 'RECORD_CLAIMED_AMOUNT' },
                          tone: 'secondary' as const,
                        },
                      ]
                    : []),
                  {
                    label: t.reject,
                    endpoint: `/admin/slips/${s.id}/resolve`,
                    body: { action: 'REJECT' },
                    tone: 'danger' as const,
                  },
                ]}
              />
            )}
            <span className="text-[13px] text-ink-muted">{t.immutable}</span>
          </Panel>
        ) : (
          <p className="min-w-0 flex-[2_1_320px] rounded-lg border border-dashed border-line p-6 text-center text-ink-muted">
            {th.admin.queue.pick}
          </p>
        )}
      </div>
    </AdminShell>
  );
}

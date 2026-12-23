import { NEED_CATEGORY_LABEL, NEED_CHECKLIST, type NeedCategory } from '@matchima/shared';
import type { Metadata } from 'next';
import { ChecklistDecision, DocButton, NoteActions } from '@/components/admin/actions';
import { AdminShell, Panel, RowLink, StatTiles, Table } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin } from '@/lib/admin';
import { baht, thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.admin.queue.title };
export const dynamic = 'force-dynamic';

type Counts = {
  needs: number;
  proofs: number;
  identities: number;
  slips: number;
  temples: number;
  receivers: number;
  reports: number;
  overdue: number;
};
type Row = {
  id: string;
  title: string;
  category: NeedCategory;
  type: string;
  targetSatang: number;
  endorsedAt: string | null;
  temple: { name: string };
};
type Doc = { id: string; purpose: string; bucket: 'PUBLIC' | 'PRIVATE' };
type Review = {
  id: string;
  title: string;
  reason: string;
  type: string;
  status: string;
  targetSatang: number;
  raisedSatang: number;
  deadline: string;
  temple: { name: string; province: string; status: string };
  createdBy: { displayName: string };
  creatorIdentity: { chaya: string | null; position: string } | null;
  endorsements: { decision: string; createdAt: string; abbot: { displayName: string } }[];
  receiver: {
    accountName: string;
    bankName: string;
    accountNumber: string;
    eDonationEnrolled: boolean;
    institutional: boolean;
  } | null;
  documents: Doc[];
  decisions: { decision: string; note: string | null; createdAt: string }[];
  proofs: {
    id: string;
    kind: 'RECEIPT' | 'DELIVERY_PHOTO' | 'REPORT';
    documentId: string | null;
    text: string | null;
    spentSatang: number | null;
    surplusNote: string | null;
    messageToDonors: string | null;
  }[];
};

const PURPOSE: Record<string, string> = {
  NEED_EVIDENCE: 'ใบแจ้งหนี้ / ใบเสนอราคา',
  NEED_PHOTO: 'รูปประกอบ',
  MEDICAL_DOC: 'เอกสารแพทย์',
  PROOF_RECEIPT: 'ใบเสร็จ',
  PROOF_PHOTO: 'รูปการส่งมอบ',
};

/** UI-A1-Queue: endorsed Needs (6-item checklist) and submitted proofs waiting to close. */
export default async function Queue({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; id?: string; q?: string }>;
}) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const tab = sp.tab === 'proofs' ? 'proofs' : 'needs';
  const t = th.admin.queue;
  const q = (sp.q ?? '').trim().slice(0, 100);
  const [counts, all] = await Promise.all([
    adminApi<Counts>('/admin/queues'),
    adminApi<Row[]>(tab === 'proofs' ? '/admin/proofs' : '/admin/needs'),
  ]);
  // The queue endpoints return every waiting row, so the search narrows the list here.
  const rows = q
    ? all.filter((r) =>
        [r.title, r.temple.name, r.id].some((x) => x.toLowerCase().includes(q.toLowerCase())),
      )
    : all;
  const keep = `${tab === 'proofs' ? 'tab=proofs&' : ''}${q ? `q=${encodeURIComponent(q)}&` : ''}`;
  // Boards open with the first row selected and its review panel filled.
  const selectedId = sp.id ?? rows[0]?.id;
  const review = selectedId
    ? await adminApi<Review>(`/admin/needs/${encodeURIComponent(selectedId)}`).catch(() => null)
    : null;

  return (
    <AdminShell active="queue" me={me}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold">{t.title}</h1>
        <form role="search" className="flex items-center gap-2 text-[14px]">
          {tab === 'proofs' && <input type="hidden" name="tab" value="proofs" />}
          <label htmlFor="queue-q">{t.search}</label>
          <input
            id="queue-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t.searchPh}
            className="min-h-touch w-[260px] rounded-md border border-border bg-surface px-3"
          />
        </form>
      </div>
      <StatTiles
        items={[
          {
            href: '/admin/giving',
            label: t.tabs.needs,
            count: counts.needs,
            active: tab === 'needs',
          },
          {
            href: '/admin/giving/identity?tab=temples',
            label: t.tabs.temples,
            count: counts.temples,
            active: false,
          },
          { href: '/admin/giving/slips', label: t.tabs.slips, count: counts.slips, active: false },
          {
            href: '/admin/giving?tab=proofs',
            label: t.tabs.proofs,
            count: counts.proofs,
            active: tab === 'proofs',
          },
          {
            href: '/admin/giving/overdue',
            label: t.tabs.overdue,
            count: counts.overdue,
            active: false,
          },
        ]}
      />
      <div className="flex flex-wrap items-start gap-4">
        <Table cols={t.cols} className="min-w-0 flex-[3_1_520px]">
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-3 py-6 text-center text-ink-muted">
                {q ? t.noMatch : t.empty}
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <RowLink
              key={r.id}
              href={`/admin/giving?${keep}id=${r.id}`}
              selected={r.id === selectedId}
            >
              <td className="px-3 py-[10px] font-semibold">{r.title}</td>
              <td className="px-3 py-[10px]">{r.temple.name}</td>
              <td className="px-3 py-[10px]">{NEED_CATEGORY_LABEL[r.category]}</td>
              <td className="px-3 py-[10px]">
                {r.type === 'SERVICE' ? '–' : baht(r.targetSatang)}
              </td>
              <td className="px-3 py-[10px]">{t.endorsed}</td>
              <td className="px-3 py-[10px]">{r.endorsedAt ? th.admin.ago(r.endorsedAt) : '–'}</td>
            </RowLink>
          ))}
        </Table>
        {review ? (
          <ReviewPanel n={review} />
        ) : (
          <p className="min-w-0 flex-[2_1_320px] rounded-lg border border-dashed border-line p-6 text-center text-ink-muted">
            {t.pick}
          </p>
        )}
      </div>
    </AdminShell>
  );
}

function ReviewPanel({ n }: { n: Review }) {
  const t = th.admin.queue;
  const docs = n.documents.filter((d) => !d.purpose.startsWith('PROOF_'));
  return (
    <Panel title={n.title} className="min-w-0 flex-[2_1_320px]">
      <dl className="grid grid-cols-2 gap-2 text-[14px]">
        <div>
          <dt className="text-ink-muted">วัด</dt>
          <dd>
            {n.temple.name} · {n.temple.province}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t.creator}</dt>
          <dd>
            {n.creatorIdentity?.chaya ?? n.createdBy.displayName} ·{' '}
            {n.creatorIdentity
              ? th.liff.verify.positions[n.creatorIdentity.position as 'MONK']
              : 'ไม่พบการยืนยันตัวตน'}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">ยอด</dt>
          <dd>{n.type === 'SERVICE' ? 'บริการ' : `${baht(n.targetSatang)} บาท`}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t.deadline}</dt>
          <dd>{thaiDate(n.deadline)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-ink-muted">{t.receiver}</dt>
          <dd>
            {n.receiver
              ? `${n.receiver.accountName} · ${n.receiver.bankName} ${n.receiver.accountNumber}${n.receiver.eDonationEnrolled ? ' · e-Donation' : ''}`
              : '–'}
            {n.receiver && !n.receiver.institutional && (
              <span className="ml-2 font-semibold text-alert">{t.notInstitutional}</span>
            )}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-ink-muted">เจ้าอาวาส</dt>
          <dd>
            {n.endorsements
              .map((e) => `${e.abbot.displayName} · ${e.decision} · ${thaiDate(e.createdAt)}`)
              .join(' / ') || '–'}
          </dd>
        </div>
      </dl>
      <div>
        <b className="text-[14px]">{t.reason}</b>
        <p className="whitespace-pre-line text-[15px]">{n.reason}</p>
      </div>
      <div className="flex flex-col gap-1">
        <b className="text-[14px]">{t.evidence}</b>
        <div className="flex flex-wrap gap-2">
          {docs.length === 0 && <span className="text-ink-muted">–</span>}
          {docs.map((d) => (
            <DocButton
              key={d.id}
              id={d.id}
              label={PURPOSE[d.purpose] ?? d.purpose}
              isPrivate={d.bucket === 'PRIVATE'}
            />
          ))}
        </div>
      </div>
      {n.status === 'ENDORSED' && (
        <ChecklistDecision
          endpoint={`/admin/needs/${n.id}/decision`}
          checklist={NEED_CHECKLIST}
          labels={{ APPROVE: t.approve, REQUEST_CHANGES: t.changes, REJECT: t.reject }}
          noteLabel={t.note}
          after="/admin/giving"
        />
      )}
      {n.status === 'FULFILLED' && <ProofReview n={n} />}
      {n.decisions.length > 0 && (
        <div className="text-[13px] text-ink-muted">
          <b>{t.history}</b>
          {n.decisions.map((d, i) => (
            <div key={i}>
              {thaiDate(d.createdAt)} · {d.decision}
              {d.note ? ` · ${d.note}` : ''}
            </div>
          ))}
        </div>
      )}
      <span className="text-[13px] text-ink-muted">{t.audited}</span>
    </Panel>
  );
}

function ProofReview({ n }: { n: Review }) {
  const c = th.admin.close;
  const last = n.proofs.at(-1);
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <b>{c.title}</b>
      <div className="text-[14px]">
        {c.raised} {baht(n.raisedSatang)} บาท · {c.spent}{' '}
        {last?.spentSatang != null ? `${baht(last.spentSatang)} บาท` : '–'}
      </div>
      {last?.surplusNote && (
        <div className="text-[14px]">
          {c.surplus}: {last.surplusNote}
        </div>
      )}
      {last?.messageToDonors && (
        <div className="text-[14px]">
          {c.message}: {last.messageToDonors}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {n.proofs.map((p) =>
          p.documentId ? (
            <DocButton key={p.id} id={p.documentId} label={c.kinds[p.kind]} />
          ) : (
            <span key={p.id} className="text-[14px]">
              {p.text}
            </span>
          ),
        )}
      </div>
      <NoteActions
        noteLabel={th.admin.queue.note}
        noteRequired="some"
        after="/admin/giving?tab=proofs"
        actions={[
          {
            label: c.approve,
            endpoint: `/admin/needs/${n.id}/close`,
            body: { decision: 'APPROVE' },
          },
          {
            label: c.changes,
            endpoint: `/admin/needs/${n.id}/close`,
            body: { decision: 'REQUEST_CHANGES' },
            tone: 'secondary',
            needsNote: true,
          },
        ]}
      />
    </div>
  );
}

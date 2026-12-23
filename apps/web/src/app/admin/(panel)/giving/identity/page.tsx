import {
  IDENTITY_CHECKLIST,
  TEMPLE_KIND_LABEL,
  THAI_BANKS,
  type BankCode,
  type MemberPosition,
  type TempleKind,
} from '@matchima/shared';
import type { Metadata } from 'next';
import { ChecklistDecision, DocButton, NoteActions } from '@/components/admin/actions';
import { AdminShell, Panel, RowLink, Table, Tabs } from '@/components/admin/shell';
import { th } from '@/i18n/th';
import { adminApi, requireAdmin, type AdminMe } from '@/lib/admin';
import { thaiDate } from '@/lib/format';

export const metadata: Metadata = { title: th.admin.identity.title };
export const dynamic = 'force-dynamic';

type Identity = {
  id: string;
  position: MemberPosition;
  chaya: string | null;
  formerName: string;
  pansa: number | null;
  status: 'SUBMITTED' | 'ENDORSED';
  requiredApprovals: number;
  createdAt: string;
  ordinationDocumentId: string | null;
  selfieDocumentId: string | null;
  appointmentDocumentId: string | null;
  user: { displayName: string };
  temple: { name: string; province: string; status: string };
  approvals: string[];
  possibleDuplicate: boolean;
};
type Receiver = {
  accountName: string;
  bankCode: string;
  accountNumber: string;
  eDonationEnrolled: boolean;
  passbookDocumentId: string | null;
  type: string;
};
type TempleRow = {
  id: string;
  name: string;
  kind: TempleKind;
  province: string;
  district: string;
  registryNo: string | null;
  createdAt: string;
  ownReceivers: Receiver[];
  members: { position: MemberPosition; status: string; user: { displayName: string } }[];
  documents: { id: string; purpose: string; sensitivity: string }[];
};
type Change = {
  id: string;
  reason: string;
  createdAt: string;
  temple: { name: string; receiver: Receiver | null };
  proposedReceiver: Receiver;
  proposedInstitutional: boolean;
  requestedBy: { displayName: string };
  firstApproverId: string | null;
  firstApprover: { displayName: string } | null;
};

const bank = (c: string) => THAI_BANKS[c as BankCode] ?? c;
const acct = (r: Receiver) =>
  `${r.accountName} · ${bank(r.bankCode)} ${r.accountNumber}${r.eDonationEnrolled ? ' · e-Donation' : ''}`;
const DOC: Record<string, string> = {
  PASSBOOK: 'หน้าสมุดบัญชี',
  APPOINTMENT_LETTER: 'หนังสือแต่งตั้ง',
  TEMPLE_PHOTO: 'รูปวัด',
};

/** UI-A2-Identity: monks (abbots need 2 Verifiers), temples, and receiving-account changes (2P). */
export default async function Identities({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; id?: string }>;
}) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const tab = sp.tab === 'temples' || sp.tab === 'receivers' ? sp.tab : 'monks';
  const t = th.admin.identity;
  const [ids, temples, changes] = await Promise.all([
    adminApi<Identity[]>('/admin/identities'),
    adminApi<TempleRow[]>('/admin/temples'),
    adminApi<Change[]>('/admin/receiver-changes'),
  ]);
  const tabs = [
    {
      href: '/admin/giving/identity',
      label: t.tabs.monks,
      count: ids.length,
      active: tab === 'monks',
    },
    {
      href: '/admin/giving/identity?tab=temples',
      label: t.tabs.temples,
      count: temples.length,
      active: tab === 'temples',
    },
    {
      href: '/admin/giving/identity?tab=receivers',
      label: t.tabs.receivers,
      count: changes.length,
      active: tab === 'receivers',
    },
  ];
  const pos = th.liff.verify.positions;
  // Boards open with the first row selected and its panel filled.
  const first = tab === 'monks' ? ids[0]?.id : tab === 'temples' ? temples[0]?.id : changes[0]?.id;
  const sel = sp.id ?? first;

  return (
    <AdminShell active="identities" me={me}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px]">{t.title}</h1>
        <Tabs items={tabs} />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        {tab === 'monks' && (
          <>
            <Table cols={t.cols} small className="min-w-0 flex-[2_1_360px]">
              {ids.map((i) => (
                <RowLink
                  key={i.id}
                  href={`/admin/giving/identity?id=${i.id}`}
                  selected={i.id === sel}
                >
                  <td className="px-3 py-[10px] font-semibold">{i.chaya ?? i.formerName}</td>
                  <td className="px-3 py-[10px]">{i.temple.name}</td>
                  <td className="px-3 py-[10px]">{pos[i.position]}</td>
                  <td className="px-3 py-[10px]">
                    {i.position === 'ABBOT'
                      ? t.callTemple
                      : i.status === 'ENDORSED'
                        ? t.abbotEndorsed
                        : t.waitAbbot}
                  </td>
                  <td className="px-3 py-[10px]">{th.admin.ago(i.createdAt)}</td>
                </RowLink>
              ))}
            </Table>
            <IdentityPanel i={ids.find((x) => x.id === sel)} me={me} />
          </>
        )}
        {tab === 'temples' && (
          <>
            <Table
              small
              cols={['วัด', 'จังหวัด', 'ประเภท', 'ผู้ลงทะเบียน', 'รอมา']}
              className="min-w-0 flex-[2_1_360px]"
            >
              {temples.map((x) => (
                <RowLink
                  key={x.id}
                  href={`/admin/giving/identity?tab=temples&id=${x.id}`}
                  selected={x.id === sel}
                >
                  <td className="px-3 py-[10px] font-semibold">{x.name}</td>
                  <td className="px-3 py-[10px]">{x.province}</td>
                  <td className="px-3 py-[10px]">{TEMPLE_KIND_LABEL[x.kind]}</td>
                  <td className="px-3 py-[10px]">
                    {x.members.map((m) => `${m.user.displayName} (${pos[m.position]})`).join(', ')}
                  </td>
                  <td className="px-3 py-[10px]">{th.admin.ago(x.createdAt)}</td>
                </RowLink>
              ))}
            </Table>
            <TemplePanel x={temples.find((y) => y.id === sel)} />
          </>
        )}
        {tab === 'receivers' && (
          <>
            <Table
              small
              cols={['วัด', 'บัญชีใหม่', 'ผู้ขอ', 'ผู้ตรวจ', 'รอมา']}
              className="min-w-0 flex-[2_1_360px]"
            >
              {changes.map((c) => (
                <RowLink
                  key={c.id}
                  href={`/admin/giving/identity?tab=receivers&id=${c.id}`}
                  selected={c.id === sel}
                >
                  <td className="px-3 py-[10px] font-semibold">{c.temple.name}</td>
                  <td className="px-3 py-[10px]">
                    {c.proposedReceiver.accountName} ···{c.proposedReceiver.accountNumber.slice(-4)}
                  </td>
                  <td className="px-3 py-[10px]">{c.requestedBy.displayName}</td>
                  <td className="px-3 py-[10px]">{c.firstApprover ? '1/2' : '0/2'}</td>
                  <td className="px-3 py-[10px]">{th.admin.ago(c.createdAt)}</td>
                </RowLink>
              ))}
            </Table>
            <ChangePanel c={changes.find((y) => y.id === sel)} me={me} />
          </>
        )}
      </div>
    </AdminShell>
  );
}

function Empty() {
  return (
    <p className="min-w-0 flex-[3_1_420px] rounded-lg border border-dashed border-line p-6 text-center text-ink-muted">
      {th.admin.queue.pick}
    </p>
  );
}

function IdentityPanel({ i, me }: { i?: Identity; me: AdminMe }) {
  if (!i) return <Empty />;
  const t = th.admin.identity;
  const mine = i.approvals.includes(me.id);
  return (
    <Panel
      title={`${i.chaya ?? i.formerName} · ${th.liff.verify.positions[i.position]} · ${i.temple.name}`}
      meta={`${i.formerName} · ${t.pansa(i.pansa)} · ${t.sentAt} ${thaiDate(i.createdAt)}`}
      className="min-w-0 flex-[3_1_420px]"
    >
      {i.possibleDuplicate && <p className="font-semibold text-alert">{t.duplicate}</p>}
      <div className="flex flex-wrap gap-2">
        {i.ordinationDocumentId && (
          <DocButton id={i.ordinationDocumentId} label={t.docs.ordination} isPrivate />
        )}
        {i.selfieDocumentId && (
          <DocButton id={i.selfieDocumentId} label={t.docs.selfie} isPrivate />
        )}
        {i.appointmentDocumentId && (
          <DocButton id={i.appointmentDocumentId} label={t.docs.appointment} isPrivate />
        )}
      </div>
      {i.requiredApprovals > 1 && (
        <b className="text-[14px]">{t.approvals(i.approvals.length, i.requiredApprovals)}</b>
      )}
      <ChecklistDecision
        endpoint={`/admin/identities/${i.id}/decision`}
        checklist={IDENTITY_CHECKLIST}
        labels={{ APPROVE: t.approve, REQUEST_CHANGES: t.changes, REJECT: t.reject }}
        noteLabel={t.note}
        after="/admin/giving/identity"
        disabled={mine ? t.youApproved : null}
        columns={2}
      />
      <span className="text-[12px] text-ink-muted">{t.twoPerson}</span>
    </Panel>
  );
}

function TemplePanel({ x }: { x?: TempleRow }) {
  if (!x) return <Empty />;
  const r = x.ownReceivers[0];
  return (
    <Panel title={x.name} className="min-w-0 flex-[3_1_420px]">
      <span className="text-[14px]">
        {TEMPLE_KIND_LABEL[x.kind]} · {x.district} {x.province}{' '}
        {x.registryNo ? `· ทะเบียน ${x.registryNo}` : ''}
      </span>
      {r && <span className="text-[14px]">บัญชีรับเงิน: {acct(r)}</span>}
      <div className="flex flex-wrap gap-2">
        {x.documents.map((d) => (
          <DocButton
            key={d.id}
            id={d.id}
            label={DOC[d.purpose] ?? d.purpose}
            isPrivate={d.sensitivity !== 'NORMAL'}
          />
        ))}
      </div>
      <NoteActions
        noteLabel={th.admin.identity.note}
        noteRequired="some"
        after="/admin/giving/identity?tab=temples"
        actions={[
          {
            label: th.admin.identity.templeApprove,
            endpoint: `/admin/temples/${x.id}/decision`,
            body: { decision: 'APPROVE' },
          },
          {
            label: th.admin.identity.changes,
            endpoint: `/admin/temples/${x.id}/decision`,
            body: { decision: 'REQUEST_CHANGES' },
            tone: 'secondary',
            needsNote: true,
          },
          {
            label: th.admin.identity.reject,
            endpoint: `/admin/temples/${x.id}/decision`,
            body: { decision: 'REJECT' },
            tone: 'danger',
            needsNote: true,
          },
        ]}
      />
    </Panel>
  );
}

function ChangePanel({ c, me }: { c?: Change; me: AdminMe }) {
  if (!c) return <Empty />;
  const t = th.admin.identity;
  return (
    <Panel title={`${t.receiverTitle} · ${c.temple.name}`} className="min-w-0 flex-[3_1_420px]">
      <dl className="flex flex-col gap-2 text-[14px]">
        <div>
          <dt className="text-ink-muted">{t.current}</dt>
          <dd>{c.temple.receiver ? acct(c.temple.receiver) : '–'}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t.proposed}</dt>
          <dd className="font-semibold">
            {acct(c.proposedReceiver)}
            {!c.proposedInstitutional && (
              <span className="ml-2 text-alert">{th.admin.queue.notInstitutional}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t.requestedBy}</dt>
          <dd>
            {c.requestedBy.displayName} · {c.reason}
          </dd>
        </div>
      </dl>
      {c.proposedReceiver.passbookDocumentId && (
        <DocButton id={c.proposedReceiver.passbookDocumentId} label="หน้าสมุดบัญชี" isPrivate />
      )}
      {c.firstApprover && <b className="text-[14px]">{t.firstBy(c.firstApprover.displayName)}</b>}
      {c.firstApproverId === me.id ? (
        <p className="text-[14px] text-ink-muted">{t.youApproved}</p>
      ) : (
        <NoteActions
          noteLabel={t.note}
          noteRequired="some"
          after="/admin/giving/identity?tab=receivers"
          actions={[
            {
              label: t.receiverApprove,
              endpoint: `/admin/receiver-changes/${c.id}/decision`,
              body: { approve: true },
            },
            {
              label: t.receiverReject,
              endpoint: `/admin/receiver-changes/${c.id}/decision`,
              body: { approve: false },
              tone: 'danger',
              needsNote: true,
            },
          ]}
        />
      )}
      <span className="text-[12px] text-ink-muted">{t.needTwo}</span>
    </Panel>
  );
}

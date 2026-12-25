import {
  BOARD_ROOM_LABEL,
  LIVE_ADMIN_STATUS_LABEL,
  LIVE_ADMIN_TABS,
  type LiveAdminCounts,
  LiveAdminQuery,
  type LiveAdminRoom,
  type LiveAdminRooms,
  type LiveAdminStatus,
  type LiveAdminTab,
  type LiveHostRow,
  type LiveLog,
  LIVE_REPORT_REASON_LABEL,
  type LiveReports,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminHeader, AdminShell, Pager, PillTabs, Table } from '@/components/admin/shell';
import { AckReport, AppointHost, CancelRoom, RevokeHost } from '@/components/live/admin-controls';
import { plain, RoomForm } from '@/components/live/admin-form';
import { live } from '@/i18n/th-live';
import { adminApi, requireAdmin } from '@/lib/admin';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { requireLive } from '@/lib/live/api';
import { dayAndTime, names } from '@/lib/live/text';

const t = live.admin;
export const metadata: Metadata = { title: live.title };
export const dynamic = 'force-dynamic';

const href = (tab: LiveAdminTab, page = 1, id?: string) => {
  const p = new URLSearchParams({ tab });
  if (page > 1) p.set('page', String(page));
  if (id) p.set('id', id);
  return `/admin/live?${p}`;
};

const STATUS: Record<LiveAdminStatus, string> = {
  LIVE: 'bg-sand text-kasaya-deep',
  SCHEDULED: 'bg-sand-deep text-ink',
  BLOCKED: 'bg-sand text-kasaya-deep',
  ENDED: 'bg-sand-deep text-ink',
  CANCELLED: 'bg-sand-deep text-ink',
};
/** A room that has not opened: the team may still change it, or cancel it. */
const notOpened = (status: LiveAdminStatus) => status === 'SCHEDULED' || status === 'BLOCKED';
function Status({ of }: { of: LiveAdminStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-[10px] py-[2px] text-[12px] font-semibold',
        STATUS[of],
      )}
    >
      {LIVE_ADMIN_STATUS_LABEL[of]}
    </span>
  );
}

const At = ({ iso }: { iso: string }) => <time dateTime={iso}>{dayAndTime(iso)}</time>;

/** Rows are table rows from 1280px and blocks of their own below that, with the name of a cell in front of it. */
const tr =
  'border-t border-line first:border-0 max-xl:flex max-xl:flex-wrap max-xl:items-center max-xl:gap-x-3 max-xl:gap-y-1 max-xl:p-3';
const main = 'break-words p-3 align-top max-xl:w-full max-xl:p-0 max-xl:font-semibold';
const cell = 'break-words p-3 align-top max-xl:p-0 max-xl:text-[13px] max-xl:text-ink-muted';
const act = 'p-3 align-top max-xl:ml-auto max-xl:p-0';
function Named({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <>
      <span className="xl:hidden">{name} </span>
      {children}
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-[14px] border border-line bg-surface px-4 py-3 text-[14px]">
      {children}
    </p>
  );
}

function Side({
  title,
  first = false,
  children,
}: {
  title: string;
  /** Above the list on a phone: a row was pressed. */
  first?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      data-testid="live-side"
      className={cn(
        'flex flex-col gap-[10px] rounded-[14px] border border-line bg-surface p-4 text-[14px]',
        first && 'max-lg:order-first',
      )}
    >
      <h2 className="font-sans text-[14px] font-bold leading-[1.65]">{title}</h2>
      {children}
    </section>
  );
}

/** A room that is open or over: read only. */
function RoomFacts({ r }: { r: LiveAdminRoom }) {
  const d = t.detail;
  const facts: [string, React.ReactNode][] = [
    [d.status, <Status key="s" of={r.status} />],
    [d.room, BOARD_ROOM_LABEL[r.room]],
    [d.at, <At key="a" iso={r.startsAt} />],
    [d.opened, r.openedAt ? <At key="o" iso={r.openedAt} /> : d.none],
    ...(r.endedAt
      ? ([[r.status === 'CANCELLED' ? d.cancelled : d.ended, <At key="e" iso={r.endedAt} />]] as [
          string,
          React.ReactNode,
        ][])
      : []),
    ...(r.endReason && r.status !== 'CANCELLED'
      ? ([[d.reason, d.why[r.endReason]]] as [string, React.ReactNode][])
      : []),
    [d.hosts, names(r.hostRefs.map((x) => x.name)) || t.noHost],
    [d.speakers, names(r.speakerRefs.map((x) => x.name)) || d.none],
    [d.listeners, r.listeners],
    [d.most, r.maxListeners],
    [d.tags, names(r.tags.map((x) => `@${x.label}`)) || d.none],
  ];
  return (
    <dl className="flex flex-col gap-2">
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt className="text-[12px] text-ink-muted">{name}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

async function Rooms({ page, id }: { page: number; id: string | undefined }) {
  const [list, hosts] = await Promise.all([
    adminApi<LiveAdminRooms>(`/admin/live/rooms?page=${page}`),
    adminApi<LiveHostRow[]>('/admin/live/hosts'),
  ]);
  let room: LiveAdminRoom | null = null;
  if (id)
    try {
      room = await adminApi<LiveAdminRoom>(`/admin/live/rooms/${encodeURIComponent(id)}`);
    } catch (e) {
      if (!(e instanceof ApiError && (e.status === 404 || e.status === 400))) throw e;
    }
  const open = !!room && notOpened(room.status);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3">
        {list.items.length ? (
          <Table cols={t.cols} dense stack foot={t.cancel.note}>
            {list.items.map((r) => (
              <tr key={r.id} className={cn(tr, r.id === room?.id && 'bg-ground')}>
                <td className={cn(main, 'xl:w-[22%]')}>{r.title}</td>
                <td className={cn(cell, 'xl:w-[16%]')}>
                  <At iso={r.startsAt} />
                </td>
                <td className={cn(cell, 'xl:w-[18%]')}>
                  <Named name={t.cols[2]!}>{names(r.hosts) || t.noHost}</Named>
                </td>
                <td className={cn(cell, 'xl:w-[8%]')}>
                  <Named name={t.cols[3]!}>{r.listeners}</Named>
                </td>
                <td className={cn(act, 'max-xl:ml-0 xl:w-[14%]')}>
                  <Status of={r.status} />
                </td>
                <td className={cn(act, 'xl:w-[22%]')}>
                  <span className="inline-flex flex-wrap items-center gap-[6px]">
                    <Link
                      href={href('rooms', page, r.id)}
                      aria-label={t.openOf(r.title)}
                      aria-current={r.id === room?.id ? 'true' : undefined}
                      className={plain}
                    >
                      {t.open}
                    </Link>
                    {notOpened(r.status) && <CancelRoom id={r.id} title={r.title} />}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{t.empty}</Empty>
        )}
        <Pager list={list} href={(n) => href('rooms', n)} prev={t.prev} next={t.next} />
      </div>
      <Side title={room ? (open ? t.form.edit : room.title) : t.form.new} first={!!room}>
        {room && !open ? (
          <RoomFacts r={room} />
        ) : (
          <RoomForm key={room?.id ?? 'new'} hosts={hosts} room={room} limit={list.listenerLimit} />
        )}
        {room && (
          <Link href={href('rooms', page)} className="self-start text-[13px] font-semibold">
            {t.form.new} ›
          </Link>
        )}
      </Side>
    </div>
  );
}

async function Hosts() {
  const hosts = await adminApi<LiveHostRow[]>('/admin/live/hosts');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      {hosts.length ? (
        <Table cols={t.hosts.cols} dense stack>
          {hosts.map((h) => (
            <tr key={h.id} className={tr}>
              <td className={cn(main, 'xl:w-[30%]')}>{h.name}</td>
              <td className={cn(cell, 'xl:w-[22%]')}>
                <Named name={t.hosts.cols[1]!}>
                  <At iso={h.grantedAt} />
                </Named>
              </td>
              <td className={cn(cell, 'xl:w-[20%]')}>
                <Named name={t.hosts.cols[2]!}>{h.grantedBy ?? t.detail.none}</Named>
              </td>
              <td className={act}>
                <RevokeHost id={h.id} name={h.name} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{t.hosts.empty}</Empty>
      )}
      <Side title={t.hosts.form}>
        <AppointHost />
      </Side>
    </div>
  );
}

async function Reports({ page }: { page: number }) {
  const list = await adminApi<LiveReports>(`/admin/live/reports?page=${page}`);
  if (!list.items.length) return <Empty>{t.reports.empty}</Empty>;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Table cols={t.reports.cols} dense stack>
        {list.items.map((r) => {
          const reason = LIVE_REPORT_REASON_LABEL[r.reason];
          return (
            <tr key={r.id} className={tr}>
              <td className={cn(main, 'xl:w-[28%]')}>{reason}</td>
              <td className={cn(cell, 'xl:w-[18%]')}>
                <Named name={t.reports.cols[1]!}>{r.name}</Named>
              </td>
              <td className={cn(cell, 'xl:w-[22%]')}>
                <Named name={t.reports.cols[2]!}>{r.room.title}</Named>
              </td>
              <td className={cn(cell, 'xl:w-[16%]')}>
                <At iso={r.at} />
              </td>
              <td className={cn(act, 'xl:w-[16%]')}>
                {r.ackAt ? (
                  <span className="text-[13px] text-ink-muted">
                    {t.reports.done(r.ackBy ?? t.detail.none)}
                  </span>
                ) : (
                  <AckReport id={r.id} label={t.reports.ackOf(reason, r.name)} />
                )}
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager list={list} href={(n) => href('reports', n)} prev={t.prev} next={t.next} />
      <p className="text-[12px] text-ink-muted">{t.reports.note}</p>
    </div>
  );
}

async function Log({ page }: { page: number }) {
  const list = await adminApi<LiveLog>(`/admin/live/log?page=${page}`);
  if (!list.items.length) return <Empty>{t.log.empty}</Empty>;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Table cols={t.log.cols} dense stack>
        {list.items.map((r) => (
          <tr key={r.id} className={tr}>
            <td className={cn(cell, 'max-xl:order-2 xl:w-[18%]')}>
              <At iso={r.at} />
            </td>
            <td className={cn(main, 'xl:w-[18%]')}>{live.actions[r.action] ?? r.action}</td>
            <td className={cn(cell, 'max-xl:order-1 xl:w-[18%]')}>
              <Named name={t.log.cols[2]!}>{r.by ?? t.detail.none}</Named>
            </td>
            <td className={cn(cell, 'max-xl:order-1 xl:w-[24%]')}>
              <Named name={t.log.cols[3]!}>{r.who ?? t.detail.none}</Named>
            </td>
            <td className={cn(cell, 'max-xl:order-1 xl:w-[22%]')}>
              <Named name={t.log.cols[4]!}>{r.room.title}</Named>
            </td>
          </tr>
        ))}
      </Table>
      <Pager list={list} href={(n) => href('log', n)} prev={t.prev} next={t.next} />
      <p className="text-[12px] text-ink-muted">{t.log.note}</p>
    </div>
  );
}

/** /admin/live (MC-Admin-Live): the schedule, who may be a host, what listeners reported and what hosts did. */
export default async function AdminLive({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireLive();
  const me = await requireAdmin('BOARD_MODERATOR');
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const tab = LiveAdminQuery.shape.tab.safeParse(one('tab')).data ?? 'rooms';
  const page = LiveAdminQuery.shape.page.safeParse(one('page')).data ?? 1;
  const counts = await adminApi<LiveAdminCounts>('/admin/live/counts');
  const n: Partial<Record<LiveAdminTab, number>> = counts;
  return (
    <AdminShell active="live" me={me} small>
      <AdminHeader title={t.title} sub={t.lead} />
      <PillTabs
        label={t.tabsLabel}
        items={LIVE_ADMIN_TABS.map((x) => ({
          href: href(x),
          label: n[x] === undefined ? t.tabs[x] : `${t.tabs[x]} ${n[x]}`,
          active: x === tab,
        }))}
      />
      {tab === 'rooms' && <Rooms page={page} id={one('id')} />}
      {tab === 'hosts' && <Hosts />}
      {tab === 'reports' && <Reports page={page} />}
      {tab === 'log' && <Log page={page} />}
    </AdminShell>
  );
}

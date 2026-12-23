import {
  BOARD_QUEUE_TABS,
  BOARD_ROOM_LABEL,
  type BoardQueueDetail,
  BoardQueueQuery,
  type BoardQueueRow,
  type BoardQueueTab,
  type BoardQueueView,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminHeader, AdminShell, RowLink, Table } from '@/components/admin/shell';
import { When } from '@/components/board/author';
import { DecisionForm } from '@/components/board/decision-form';
import { PostMedia, PostText } from '@/components/board/post';
import { TagRows } from '@/components/board/tag-rows';
import { board } from '@/i18n/th-board';
import { adminApi, requireAdmin } from '@/lib/admin';
import { ApiError } from '@/lib/api';
import { requireBoard } from '@/lib/board/api';
import { mediaChips, threadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';

const t = board.admin;
export const metadata: Metadata = { title: board.title };
export const dynamic = 'force-dynamic';

const href = (tab: BoardQueueTab, page = 1, id?: string) => {
  const p = new URLSearchParams({ tab });
  if (page > 1) p.set('page', String(page));
  if (id) p.set('id', id);
  return `/admin/board?${p}`;
};

const STATE: Record<BoardQueueRow['state'], string> = {
  WAITING: 'bg-sand text-kasaya-deep',
  TEMP_HIDDEN: 'bg-sand-deep text-ink-muted',
  HIDDEN: 'bg-sand-deep text-ink-muted',
  PUBLISHED: 'bg-surface-subtle text-ink-muted',
  APPROVED: 'bg-bodhi/15 text-bodhi',
};

/** Small facts of a row: columns from 1280px, one muted line under the reason below that. */
const cell = 'p-3 align-top max-xl:w-auto max-xl:p-0 max-xl:text-[13px] max-xl:text-ink-muted';

const cause = (r: BoardQueueRow) =>
  r.cause === 'REPORTED'
    ? t.reported(r.reasons.map((x) => t.reasons[x]).join(' · '))
    : t.cause[r.cause];

function Detail({
  d,
  tab,
  page,
  chosen,
}: {
  d: BoardQueueDetail;
  tab: BoardQueueTab;
  page: number;
  /** A row was pressed. On a phone the first row is not opened by itself: it would push the queue off the screen. */
  chosen: boolean;
}) {
  return (
    <section
      aria-label={d.title}
      data-testid="queue-detail"
      className={cn(
        'flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-4 text-[14px] max-lg:order-first',
        !chosen && 'max-lg:hidden',
      )}
    >
      <h2 className="break-words font-sans text-[15px] font-bold leading-[1.5]">
        {d.kind === 'REPLY' ? t.replyIn(d.title) : d.title}
      </h2>
      <p className="break-words text-ink-muted">
        {d.author} · <When at={d.at} />
        {d.room && ` · ${t.room(BOARD_ROOM_LABEL[d.room])}`}
      </p>
      <PostMedia media={d.files} src={(id) => `/admin/board/media/${encodeURIComponent(id)}`} />
      <PostText body={d.body} tags={d.tags} newTab className="text-[14px] md:text-[14px]" />
      <TagRows tags={d.tags} newTab />
      {(d.state === 'PUBLISHED' || d.state === 'APPROVED') && (
        <Link href={threadHref(d.threadId)} target="_blank" className="self-start font-semibold">
          {t.openThread} ›<span className="sr-only"> {board.thread.newTab}</span>
        </Link>
      )}
      {d.details.some((x) => x.detail) && (
        <div className="flex flex-col gap-1 rounded-[8px] bg-surface-subtle px-3 py-2">
          <b className="text-[13px]">{t.details}</b>
          <ul className="flex flex-col gap-1">
            {d.details
              .filter((x) => x.detail)
              .map((x, i) => (
                <li key={i} className="break-words">
                  {t.reasons[x.reason]}: {x.detail}
                </li>
              ))}
          </ul>
        </div>
      )}
      <p className="border-t border-line pt-3 text-[13px] text-ink-muted">{t.checklist}</p>
      {d.canDecide ? (
        <DecisionForm
          key={`${d.id}-${d.version}-${d.state}`}
          id={d.id}
          version={d.version}
          state={d.state}
          after={href(tab, page)}
        />
      ) : (
        <p className="font-semibold">{t.own}</p>
      )}
      <p className="text-[12px] text-ink-muted">{t.logged}</p>
    </section>
  );
}

/** /admin/board (MC-Admin-Board): the queue of ลานสนทนา, for its own moderators only (owner decision 3). */
export default async function AdminBoard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireBoard();
  const me = await requireAdmin('BOARD_MODERATOR');
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const tab = BoardQueueQuery.shape.tab.safeParse(one('tab')).data ?? 'review';
  const page = BoardQueueQuery.shape.page.safeParse(one('page')).data ?? 1;
  const list = await adminApi<BoardQueueView>(`/admin/board/queue?tab=${tab}&page=${page}`);
  const id = one('id') ?? list.items[0]?.id;
  let detail: BoardQueueDetail | null = null;
  if (id)
    try {
      detail = await adminApi<BoardQueueDetail>(`/admin/board/posts/${encodeURIComponent(id)}`);
    } catch (e) {
      // decided or deleted since the list was drawn
      if (!(e instanceof ApiError && (e.status === 404 || e.status === 400))) throw e;
    }
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  return (
    <AdminShell active="board" me={me} small>
      <AdminHeader title={t.title} sub={t.lead} />
      <nav aria-label={t.tabsLabel} className="flex flex-wrap gap-2">
        {BOARD_QUEUE_TABS.map((x) => (
          <Link
            key={x}
            href={href(x)}
            aria-current={x === tab ? 'page' : undefined}
            className={cn(
              "relative inline-flex min-h-[34px] items-center rounded-full border px-[14px] text-[13px] font-semibold no-underline after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-['']",
              x === tab
                ? 'border-brand-maroon bg-brand-maroon text-cream-soft hover:text-cream-soft'
                : 'border-line bg-transparent text-ink hover:border-kasaya-deep hover:text-ink',
            )}
          >
            {t.tabs[x]}
            {x !== 'approved' && ` ${list.counts[x]}`}
          </Link>
        ))}
      </nav>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {list.items.length ? (
          <div className="flex min-w-0 flex-col gap-3">
            <Table cols={t.cols} dense stack>
              {list.items.map((r) => (
                <RowLink
                  key={r.id}
                  href={href(tab, page, r.id)}
                  selected={r.id === detail?.id}
                  tone="ground"
                  className="max-xl:flex max-xl:flex-wrap max-xl:gap-x-3 max-xl:gap-y-1 max-xl:p-3"
                >
                  <td className="w-[20%] break-words p-3 align-top max-xl:min-w-0 max-xl:flex-1 max-xl:p-0 max-xl:font-semibold">
                    {r.kind === 'REPLY' ? t.replyIn(r.title) : r.title}
                  </td>
                  <td className={cn(cell, 'w-[14%] max-xl:order-2')}>
                    {mediaChips(r.media).join(' · ') || t.textOnly}
                  </td>
                  <td className="w-[26%] p-3 align-top max-xl:order-1 max-xl:w-full max-xl:p-0">
                    {cause(r)}
                  </td>
                  <td className={cn(cell, 'w-[14%] break-words max-xl:order-2')}>{r.author}</td>
                  <td className={cn(cell, 'w-[14%] max-xl:order-2')}>
                    <When at={r.at} />
                  </td>
                  <td className="w-[12%] p-3 align-top max-xl:w-auto max-xl:p-0">
                    <span
                      className={cn(
                        'inline-flex items-center whitespace-nowrap rounded-full px-[10px] py-[2px] text-[12px] font-semibold',
                        STATE[r.state],
                      )}
                    >
                      {t.state[r.state]}
                    </span>
                  </td>
                </RowLink>
              ))}
            </Table>
            {pages > 1 && (
              <nav aria-label="หน้า" className="flex items-center gap-4 text-[14px]">
                {page > 1 && <Link href={href(tab, page - 1)}>{t.prev}</Link>}
                <span>
                  {page} / {pages}
                </span>
                {page < pages && <Link href={href(tab, page + 1)}>{t.next}</Link>}
              </nav>
            )}
          </div>
        ) : (
          <p
            role="status"
            className="rounded-[14px] border border-line bg-surface px-4 py-3 text-[14px]"
          >
            {t.empty}
          </p>
        )}
        {detail && <Detail d={detail} tab={tab} page={page} chosen={!!one('id')} />}
      </div>
    </AdminShell>
  );
}

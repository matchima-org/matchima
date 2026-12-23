import {
  BOARD_FILTERS,
  BOARD_ROOM_LABEL,
  BOARD_ROOMS,
  type BoardList,
  BoardListQuery,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { boardTitle, BoardPage, HelpCard, NoClaimNote, RulesCard } from '@/components/board/frame';
import { BoardSortSelect, SuttaFilter } from '@/components/board/list-controls';
import * as s from '@/components/board/styles';
import { ThreadCard } from '@/components/board/thread-card';
import { board as t } from '@/i18n/th-board';
import { boardApi, requireBoard } from '@/lib/board/api';
import { suttaTitle } from '@/lib/board/suttas';
import { listHref, newThreadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

// noindex until the owner decides whether members' threads may be found through search engines (MO-11)
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Unknown words in the address fall back to the plain list, one by one. */
function readQuery(sp: Record<string, string | string[] | undefined>): BoardListQuery {
  const one = Object.fromEntries(
    Object.entries(sp).flatMap(([k, v]) => {
      const pair = { [k]: Array.isArray(v) ? v[0] : v };
      return BoardListQuery.safeParse(pair).success ? [Object.entries(pair)[0]!] : [];
    }),
  );
  return BoardListQuery.parse(one);
}

/** /pativedha/board (MC-Board · Pad · M): newest first, never by numbers. */
export default async function Board({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireBoard();
  const q = readQuery(await searchParams);
  const api = new URLSearchParams(
    Object.entries(q).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])),
  );
  const [list, title] = await Promise.all([
    boardApi<BoardList>(`/board/threads?${api}`),
    q.sutta ? suttaTitle(q.sutta) : null,
  ]);
  const all = BOARD_ROOMS.reduce((n, r) => n + list.rooms[r], 0);
  const rooms = [
    { room: undefined, label: t.rooms.all, n: all },
    ...BOARD_ROOMS.map((room) => ({ room, label: BOARD_ROOM_LABEL[room], n: list.rooms[room] })),
  ];
  const more = list.page * list.pageSize < list.total;
  return (
    <BoardPage back="/pativedha" next={listHref(q)} crumbs={[[t.section, '/pativedha'], [t.title]]}>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex max-w-[640px] flex-col gap-1">
          <h1 className={boardTitle}>{t.title}</h1>
          <p className="text-[17px] text-ink-muted md:text-[19px]">{t.lead}</p>
        </div>
        <Link href={newThreadHref()} prefetch={false} className={s.btn}>
          {t.newThread}
        </Link>
      </header>
      <NoClaimNote />
      <div className="grid items-start gap-5 md:gap-7 lg:grid-cols-[180px_minmax(0,1fr)_260px] xl:grid-cols-[220px_minmax(0,1fr)_300px]">
        <nav
          aria-label={t.rooms.nav}
          className="flex min-w-0 gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 md:flex-wrap md:gap-1 lg:flex-col"
        >
          <b className="w-full px-[14px] pb-[6px] text-[15px] max-md:hidden">{t.rooms.label}</b>
          {rooms.map((x) => {
            const on = x.room === q.room;
            return (
              <Link
                key={x.label}
                href={listHref({ ...q, room: x.room, page: 1 })}
                prefetch={false}
                aria-current={on ? 'true' : undefined}
                className={cn(
                  // phone: a row of chips; from 768px: rows with the number of threads
                  'max-md:inline-flex max-md:min-h-7 max-md:flex-none max-md:items-center max-md:rounded-full max-md:border max-md:px-[10px] max-md:text-[13px] max-md:font-bold',
                  'no-underline md:flex md:min-h-touch md:items-center md:justify-between md:gap-1 md:rounded-[12px] md:px-[14px] md:text-[15px] md:text-ink md:hover:text-ink lg:gap-3',
                  on
                    ? 'max-md:border-transparent max-md:bg-kasaya-deep max-md:text-surface md:bg-ground md:font-bold'
                    : 'max-md:border-line max-md:bg-surface-subtle max-md:text-ink-muted md:hover:bg-surface-subtle',
                )}
              >
                {x.label}
                <span
                  className={cn(
                    'text-[14px] text-ink-muted max-md:hidden',
                    on ? 'font-bold' : 'font-normal',
                  )}
                >
                  {thaiNum(x.n)}
                </span>
              </Link>
            );
          })}
        </nav>
        <section aria-label={t.title} className={s.col}>
          <ul
            aria-label={t.filters.label}
            className="flex gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 md:flex-wrap md:gap-[10px]"
          >
            {BOARD_FILTERS.map((f) => (
              <li key={f} className="flex-none">
                <Link
                  href={listHref({ ...q, filter: f, page: 1 })}
                  prefetch={false}
                  aria-current={f === q.filter ? 'true' : undefined}
                  className={f === q.filter ? s.chipOn : s.chipLink}
                >
                  {t.filters[f]}
                </Link>
              </li>
            ))}
          </ul>
          <SuttaFilter query={q} title={title} />
          <div className="flex items-center justify-between gap-3">
            <span className={s.meta} data-testid="thread-count">
              {t.count(thaiNum(list.total))}
            </span>
            <BoardSortSelect query={q} />
          </div>
          {list.items.length ? (
            <ul className="flex flex-col gap-[14px]" data-testid="threads">
              {list.items.map((c) => (
                <ThreadCard key={c.id} c={c} />
              ))}
            </ul>
          ) : (
            <p className={cn(s.card, s.meta)}>{t.empty}</p>
          )}
          {more && (
            <Link
              href={listHref({ ...q, page: q.page + 1 })}
              prefetch={false}
              className={cn(s.btnGhost, 'self-center')}
            >
              {t.nextThreads}
            </Link>
          )}
        </section>
        <aside className={s.col} aria-label={t.rules.title}>
          <RulesCard />
          <HelpCard />
        </aside>
      </div>
    </BoardPage>
  );
}

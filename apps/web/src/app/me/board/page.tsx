import { BOARD_MINE_TABS, BOARD_TEXTS, BoardMineQuery, type BoardMineView } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { boardTitle, BoardPage, HelpCard, NoClaimNote, RulesCard } from '@/components/board/frame';
import { LineSwitch, ReadAll } from '@/components/board/mine-controls';
import { MineItem, Notice } from '@/components/board/mine-list';
import * as s from '@/components/board/styles';
import { board as t } from '@/i18n/th-board';
import { boardApi, isSignedOut, requireBoard } from '@/lib/board/api';
import { BOARD_HOME, loginHref, mineHref, newThreadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.mine.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** /me/board (MC-Board-Mine · M) and ?tab=notices (MC-Board-Notif · M). */
export default async function MyBoard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireBoard();
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const q = {
    tab: BoardMineQuery.shape.tab.safeParse(one('tab')).data ?? 'threads',
    page: BoardMineQuery.shape.page.safeParse(one('page')).data ?? 1,
  };
  const here = mineHref(q.tab, q.page);
  let v: BoardMineView;
  try {
    v = await boardApi<BoardMineView>(`/me/board?tab=${q.tab}&page=${q.page}`);
  } catch (e) {
    if (isSignedOut(e)) redirect(loginHref(here));
    throw e;
  }
  const notices = q.tab === 'notices';
  const list = v.items ?? v.notices;
  const more = !!list && list.page * list.pageSize < list.total;
  return (
    <BoardPage
      back={BOARD_HOME}
      next={here}
      crumbs={[
        [t.mine.me, '/me'],
        ...(notices
          ? ([[t.mine.title, mineHref('threads')], [t.mine.noticesCrumb]] as [string, string?][])
          : ([[t.mine.title]] as [string][])),
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <h1 className={boardTitle}>{notices ? t.mine.noticesTitle : t.mine.title}</h1>
        {notices ? (
          <ReadAll disabled={v.counts.notices === 0} />
        ) : (
          <Link href={newThreadHref()} prefetch={false} className={s.btn}>
            {t.newThread}
          </Link>
        )}
      </div>
      <nav
        aria-label={t.mine.tabsLabel}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {BOARD_MINE_TABS.map((tab) => (
          <Link
            key={tab}
            href={mineHref(tab)}
            prefetch={false}
            aria-current={tab === q.tab ? 'page' : undefined}
            className={cn(
              'flex min-h-touch flex-none items-center whitespace-nowrap px-4 text-[14px] font-bold no-underline md:text-[15px]',
              tab === q.tab
                ? 'text-ink shadow-[inset_0_-3px_0_var(--kasaya-deep)] hover:text-ink'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {t.mine.tabs[tab]} {thaiNum(v.counts[tab])}
          </Link>
        ))}
      </nav>
      <div className={s.grid2}>
        <div className={s.col}>
          {list?.items.length ? (
            <ul className="flex flex-col gap-[14px]" data-testid="mine-list">
              {v.notices?.items.map((n) => (
                <Notice key={n.id} n={n} />
              ))}
              {v.items?.items.map((p) => (
                <MineItem key={p.id} p={p} saved={q.tab === 'saved'} />
              ))}
            </ul>
          ) : (
            <p className={cn(s.card, s.meta)}>{t.mine.empty[q.tab]}</p>
          )}
          {more && (
            <Link
              href={mineHref(q.tab, q.page + 1)}
              prefetch={false}
              className={cn(s.btnGhost, 'self-center')}
            >
              {t.nextItems}
            </Link>
          )}
        </div>
        <aside className={s.col} aria-label={t.mine.data.title}>
          {notices ? (
            <section aria-labelledby="channels" className={s.side}>
              <h2 id="channels" className={s.sideTitle}>
                {t.mine.channels.title}
              </h2>
              <label className="flex items-start gap-[10px] text-[14px] leading-[1.6]">
                <input
                  type="checkbox"
                  checked
                  disabled
                  readOnly
                  className="mt-[2px] h-5 w-5 flex-none accent-kasaya-deep"
                />
                {t.mine.channels.web}
              </label>
              <LineSwitch on={v.line.on} linked={v.line.linked} />
              <p className={cn(s.meta, 'whitespace-pre-line')}>{BOARD_TEXTS.lineConsent}</p>
            </section>
          ) : (
            <>
              <section aria-labelledby="my-data" className={s.side}>
                <h2 id="my-data" className={s.sideTitle}>
                  {t.mine.data.title}
                </h2>
                <p className="text-[14px] md:text-[15px]">{t.mine.data.body}</p>
                <Link href="/me/account" className={s.textLink}>
                  {t.mine.data.link} ›
                </Link>
                <p className={cn(s.meta, 'whitespace-pre-line')}>{BOARD_TEXTS.retention}</p>
              </section>
              <RulesCard />
            </>
          )}
          <HelpCard />
          <NoClaimNote />
        </aside>
      </div>
    </BoardPage>
  );
}

import {
  BOARD_ROOM_LABEL,
  type BoardEditView,
  BoardPageQuery,
  type BoardReplyView,
  type BoardThreadView,
} from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { boardTitle, BoardPage, HelpCard, NoClaimNote, RulesCard } from '@/components/board/frame';
import { Byline, PostMedia, PostText } from '@/components/board/post';
import { PostActions } from '@/components/board/post-actions';
import { ReplyForm } from '@/components/board/reply-form';
import { StatusBox, StatusChip } from '@/components/board/status';
import * as s from '@/components/board/styles';
import { TagRows } from '@/components/board/tag-rows';
import { board as t } from '@/i18n/th-board';
import { boardApiOrNull, boardConfig, requireBoard } from '@/lib/board/api';
import { BOARD_HOME, boardFileHref, loginHref, threadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { currentUser } from '@/lib/me';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Reply({ r, thread, member }: { r: BoardReplyView; thread: string; member: boolean }) {
  return (
    <li>
      <article id={`r-${r.id}`} className={cn(s.card, 'scroll-mt-6')} data-testid="reply">
        <Byline author={r.author} at={r.at} />
        {r.hidden ? (
          <p className="rounded-[12px] bg-surface-subtle px-4 py-[14px] text-[14px] text-ink-muted">
            {t.thread.hiddenReply}
          </p>
        ) : (
          <>
            {r.status !== 'PUBLISHED' && (
              <>
                <span className={s.row}>
                  <StatusChip p={{ kind: 'REPLY', status: r.status, hasMedia: !!r.media.length }} />
                </span>
                <StatusBox p={{ kind: 'REPLY', status: r.status, hasMedia: !!r.media.length }} />
              </>
            )}
            <PostText body={r.body} tags={r.tags} />
            <PostMedia media={r.media} src={boardFileHref} mine={r.mine} />
            <TagRows tags={r.tags} />
            {r.status === 'PUBLISHED' && (
              <PostActions
                id={r.id}
                threadId={thread}
                kind="REPLY"
                member={member}
                mine={r.mine}
                anumodana={r.anumodana}
                reported={r.reported}
              />
            )}
          </>
        )}
      </article>
    </li>
  );
}

/** /pativedha/board/t/[id] (MC-Board-Thread · M · Pad, and -Guest · -Guest-M for a visitor who is not signed in). */
export default async function Thread({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireBoard();
  const { id } = await params;
  const sp = await searchParams;
  const page = BoardPageQuery.safeParse({ page: one(sp.page) ?? 1 }).data?.page ?? 1;
  const [thread, me] = await Promise.all([
    boardApiOrNull<BoardThreadView>(`/board/threads/${encodeURIComponent(id)}?page=${page}`),
    currentUser(),
  ]);
  if (!thread) notFound();
  const member = !!me;
  const open = thread.status === 'PUBLISHED';
  const href = threadHref(thread.id);
  const { replies } = thread;
  const editId = one(sp.edit);
  const [config, edit] =
    member && open
      ? await Promise.all([
          boardConfig(),
          editId
            ? boardApiOrNull<BoardEditView>(`/board/posts/${encodeURIComponent(editId)}/edit`)
            : null,
        ])
      : [null, null];
  const sent = one(sp.sent);
  const status = {
    kind: 'THREAD' as const,
    status: thread.status,
    hasMedia: !!thread.media.length,
  };
  const images = thread.media.filter((m) => m.kind === 'IMAGE').length;
  const has = (kind: string) => thread.media.some((m) => m.kind === kind);
  return (
    <BoardPage
      back={BOARD_HOME}
      next={href}
      crumbs={[
        [t.section, '/pativedha'],
        [t.title, BOARD_HOME],
        ...(thread.room ? ([[BOARD_ROOM_LABEL[thread.room]]] as [string][]) : []),
      ]}
    >
      <div className={s.grid2}>
        <div className={s.col}>
          <article className={cn(s.card, 'gap-[18px]')} data-testid="thread">
            <div className={s.row}>
              {thread.room && <span className={s.chip}>{BOARD_ROOM_LABEL[thread.room]}</span>}
              {images > 0 && <span className={s.chip}>{t.media.images(thaiNum(images))}</span>}
              {has('AUDIO') && <span className={s.chip}>{t.media.audio}</span>}
              {has('VIDEO_LINK') && <span className={s.chip}>{t.media.video}</span>}
              {!open && <StatusChip p={status} />}
            </div>
            <h1 className={cn(boardTitle, 'break-words')}>{thread.title || t.mine.status.DRAFT}</h1>
            {!open && <StatusBox p={status} />}
            <Byline author={thread.author} at={thread.at} />
            <PostText body={thread.body} tags={thread.tags} />
            <PostMedia media={thread.media} src={boardFileHref} mine={thread.mine} />
            <TagRows tags={thread.tags} />
            {open && (
              <PostActions
                id={thread.id}
                threadId={thread.id}
                kind="THREAD"
                member={member}
                mine={thread.mine}
                anumodana={thread.anumodana}
                saved={thread.saved}
                reported={thread.reported}
              />
            )}
          </article>
          {(open || replies.total > 0) && (
            <h2 className="mt-2 text-[21px] md:text-[24px]" data-testid="replies-title">
              {t.thread.repliesTitle(thaiNum(replies.total))}
            </h2>
          )}
          {replies.items.length > 0 && (
            <ol className="flex flex-col gap-[14px]">
              {replies.items.map((r) => (
                <Reply key={r.id} r={r} thread={thread.id} member={member} />
              ))}
            </ol>
          )}
          {replies.page * replies.pageSize < replies.total && (
            <Link
              href={`${href}?page=${replies.page + 1}`}
              prefetch={false}
              className={cn(s.btnGhost, 'self-center')}
            >
              {t.nextReplies}
            </Link>
          )}
          {(sent === 'ok' || sent === 'review') && (
            <p role="status" className={cn(s.card, 'text-[14px] md:text-[15px]')}>
              {sent === 'ok' ? t.reply.sent : t.reply.sentReview}
            </p>
          )}
          {open && config && (
            <ReplyForm
              key={edit?.id ?? 'new'}
              threadId={thread.id}
              config={config}
              edit={edit?.threadId === thread.id ? edit : null}
              lastPage={Math.ceil((replies.total + 1) / replies.pageSize)}
            />
          )}
          {open && !member && (
            <section aria-labelledby="join" className={s.card}>
              <h2
                id="join"
                className="font-sans text-[14px] font-bold leading-[1.65] md:text-[15px]"
              >
                {t.thread.guestTitle}
              </h2>
              <p className="text-[14px] text-ink-muted md:text-[15px]">{t.thread.guestBody}</p>
              <Link href={loginHref(href)} className={cn(s.btn, 'self-start')}>
                {t.thread.guestCta}
              </Link>
            </section>
          )}
        </div>
        <aside className={s.col} aria-label={t.rules.title}>
          <RulesCard />
          <HelpCard />
          {thread.sameRoom.length > 0 && (
            <section aria-labelledby="same-room" className={s.side}>
              <h2 id="same-room" className={s.sideTitle}>
                {t.thread.sameRoom}
              </h2>
              <ul className="flex flex-col gap-[10px]">
                {thread.sameRoom.map((x) => (
                  <li key={x.id}>
                    <Link
                      href={threadHref(x.id)}
                      prefetch={false}
                      className={cn(s.textLink, 'break-words')}
                    >
                      {x.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <NoClaimNote />
        </aside>
      </div>
    </BoardPage>
  );
}

import type { BoardEditView } from '@matchima/shared';
import { BoardSuttaPath } from '@matchima/shared';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { boardTitle, BoardPage, HelpCard, NoClaimNote, RulesCard } from '@/components/board/frame';
import { StatusBox } from '@/components/board/status';
import * as s from '@/components/board/styles';
import { ThreadForm } from '@/components/board/thread-form';
import { board as t } from '@/i18n/th-board';
import { boardApiOrNull, boardConfig, requireBoard } from '@/lib/board/api';
import { tagFor } from '@/lib/board/suttas';
import { BOARD_HOME, loginHref, newThreadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { currentUser } from '@/lib/me';

export const metadata: Metadata = { title: t.newThread, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** "หลังกดส่ง" (MC-Board-New): what happens to text, and what happens to media. */
function Steps() {
  const steps: [string, string][] = [
    ['๑', t.form.steps.draft],
    ['๒', t.form.steps.text],
    ['๒', t.form.steps.media],
    ['๓', t.form.steps.done],
  ];
  return (
    <section aria-labelledby="after" className={s.side}>
      <h2 id="after" className={s.sideTitle}>
        {t.form.steps.title}
      </h2>
      <ol className="flex flex-col gap-[10px] text-[14px]">
        {steps.map(([n, label], i) => (
          <li key={label} className="flex items-center gap-[10px]">
            <span
              aria-hidden="true"
              className={cn(
                'flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border-[1.5px] text-[12px]',
                i === 0 ? 'border-kasaya-deep bg-kasaya-deep text-surface' : 'border-line',
              )}
            >
              {n}
            </span>
            {label}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** /pativedha/board/new (MC-Board-New · M · Pad). ?id = own draft or returned thread; ?ref = a text to quote. */
export default async function NewThread({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireBoard();
  const sp = await searchParams;
  const get = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  const id = get('id');
  const ref = BoardSuttaPath.safeParse(get('ref')).data;
  const n = Number(get('n')) || undefined;
  const here = newThreadHref({ id, ref, n, ed: get('ed') });
  if (!(await currentUser())) redirect(loginHref(here));
  const [config, edit, start] = await Promise.all([
    boardConfig(),
    id ? boardApiOrNull<BoardEditView>(`/board/posts/${encodeURIComponent(id)}/edit`) : null,
    ref ? tagFor(ref, get('ed'), n) : null,
  ]);
  if (id && edit?.kind !== 'THREAD') notFound();
  return (
    <BoardPage back={BOARD_HOME} next={here} crumbs={[[t.title, BOARD_HOME], [t.newThread]]}>
      <h1 className={boardTitle}>{t.form.title}</h1>
      <div className={s.grid2}>
        <div className={s.col}>
          {edit && (
            <StatusBox
              p={{
                kind: 'THREAD',
                status: edit.status,
                hasMedia: edit.media.length > 0,
                reviewNote: edit.reviewNote,
              }}
            />
          )}
          <ThreadForm config={config} edit={edit} start={start} />
        </div>
        <aside className={s.col} aria-label={t.form.steps.title}>
          <Steps />
          <RulesCard />
          <HelpCard />
          <NoClaimNote />
        </aside>
      </div>
    </BoardPage>
  );
}

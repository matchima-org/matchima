import { BOARD_ROOM_LABEL, type BoardReaderView } from '@matchima/shared';
import Link from 'next/link';
import { board } from '@/i18n/th-board';
import { listHref, threadHref } from '@/lib/board/text';
import type { Doc } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';
import { When } from '../board/author';
import { QuoteInThread } from './reader-board';
import { paraRange } from './source-panel';

const t = board.reader;

const wait = (hours: number) =>
  hours >= 24 && hours % 24 === 0 ? t.days(thaiNum(hours / 24)) : t.hours(thaiNum(hours));

/**
 * "กระทู้ที่อ้างข้อนี้" (ReadDeskBoard · Pad · ReadMobBoard): what members wrote about this text, marked as theirs and
 * never as part of the text. Rendered inside ReaderApp (it uses the reader's theme variables).
 */
export function BoardPanel({ doc, path, view }: { doc: Doc; path: string; view: BoardReaderView }) {
  const muted = 'text-[color:var(--r-muted)]';
  const chip =
    'inline-flex min-h-[26px] items-center rounded-full border border-[color:var(--r-line)] bg-[var(--r-subtle)] px-[10px] text-[12px] font-bold text-[color:var(--r-muted)]';
  const pill =
    'inline-flex min-h-touch items-center rounded-full border px-[18px] text-[14px] font-bold no-underline';
  const title = 'text-[16px] font-bold leading-[1.5]';
  return (
    <div
      data-testid="board-panel"
      className="flex flex-col gap-[18px] text-[14px] text-[color:var(--r-ink)]"
    >
      <p className={muted}>
        {[doc.title, paraRange(doc), doc.source.edition.name].filter(Boolean).join(' · ')}
      </p>
      <p className="rounded-lg border-l-4 border-[color:var(--r-soft)] px-4 py-3 leading-[1.6]">
        {t.note}
      </p>
      <ul className="flex flex-col gap-[18px] max-md:gap-[14px]">
        {view.items.map((c) => (
          <li
            key={c.id}
            className="relative flex flex-col gap-[6px] rounded-[14px] border border-[color:var(--r-line)] bg-[var(--r-surface)] px-4 py-[14px] focus-within:border-[color:var(--r-edge)] hover:border-[color:var(--r-edge)]"
          >
            <span className="flex flex-wrap gap-[6px]">
              <span className={chip}>{BOARD_ROOM_LABEL[c.room]}</span>
              {c.media.images > 0 && (
                <span className={chip}>{board.media.images(thaiNum(c.media.images))}</span>
              )}
              {c.media.audio && <span className={chip}>{board.media.audio}</span>}
              {c.media.video && <span className={chip}>{board.media.video}</span>}
            </span>
            <h3 className={`m-0 break-words font-sans ${title}`}>
              <Link
                href={threadHref(c.id)}
                prefetch={false}
                className="text-[color:var(--r-ink)] no-underline after:absolute after:inset-0 after:content-[''] hover:text-[color:var(--r-ink)]"
              >
                {c.title}
              </Link>
            </h3>
            <span className={`break-words text-[13px] ${muted}`}>
              {c.author} · <When at={c.at} /> · {board.replies(thaiNum(c.replies))}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Link
          href={listHref({ sutta: path })}
          prefetch={false}
          className={`${pill} border-[color:var(--r-line)] text-[color:var(--r-ink)] hover:text-[color:var(--r-ink)]`}
        >
          {t.all}
        </Link>
        <QuoteInThread
          path={path}
          edition={doc.source.edition.id}
          className={`${pill} border-transparent bg-[var(--r-act)] text-[color:var(--r-onact)] hover:text-[color:var(--r-onact)]`}
        />
      </div>
      <p className={`text-[13px] leading-[1.65] ${muted}`}>
        {t.rule(view.readerDelayHours === null ? null : wait(view.readerDelayHours))}
      </p>
    </div>
  );
}

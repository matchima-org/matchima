import type { BoardTagView } from '@matchima/shared';
import Link from 'next/link';
import { board as t } from '@/i18n/th-board';
import { readerHref } from '@/lib/board/text';

/** "พระสูตรที่แท็ก": made from the tags, one row per place in the texts. */
export function TagRows({
  tags,
  newTab = false,
}: {
  tags: BoardTagView[];
  /** On the form: opening the text must not lose what is being written. */
  newTab?: boolean;
}) {
  const key = (x: BoardTagView) => `${x.path} ${x.edition} ${x.n}`;
  const once = tags.filter((x, i) => tags.findIndex((y) => key(y) === key(x)) === i);
  return once.map((x) => (
    <div
      key={key(x)}
      data-testid="tag-row"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[12px] border border-dashed border-line px-4 py-3 text-[14px]"
    >
      <span className="min-w-0 break-words">
        <b>{t.thread.tagged}</b> · {x.title} {x.ref} · {x.editionName}
      </span>
      <Link
        href={readerHref(x)}
        prefetch={false}
        target={newTab ? '_blank' : undefined}
        className="no-underline hover:underline"
      >
        {t.thread.openReader} ›{newTab && <span className="sr-only"> {t.thread.newTab}</span>}
      </Link>
    </div>
  ));
}

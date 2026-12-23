import { BOARD_ROOM_LABEL, type BoardThreadCard } from '@matchima/shared';
import Link from 'next/link';
import { board as t } from '@/i18n/th-board';
import { cardTags, mediaChips, threadHref } from '@/lib/board/text';
import { thaiNum } from '@/lib/thai-num';
import { Avatar, When } from './author';
import * as s from './styles';

/** One thread in the list (MC-Board). The whole card opens the thread; the title is the link a screen reader hears. */
export function ThreadCard({ c }: { c: BoardThreadCard }) {
  return (
    <li>
      <article
        className={`${s.card} relative focus-within:border-kasaya-deep hover:border-kasaya-deep`}
      >
        <div className={s.row}>
          <span className={s.chip}>{BOARD_ROOM_LABEL[c.room]}</span>
          {mediaChips(c.media).map((x) => (
            <span key={x} className={s.chip}>
              {x}
            </span>
          ))}
          {c.pending && <span className={s.chipWarn}>{t.waiting}</span>}
        </div>
        <h2 className="break-words font-sans text-[18px] font-bold leading-[1.45] md:text-[19px]">
          <Link
            href={threadHref(c.id)}
            prefetch={false}
            className="text-ink no-underline after:absolute after:inset-0 after:rounded-[18px] after:content-[''] hover:text-ink"
          >
            {c.title}
          </Link>
        </h2>
        <p className="line-clamp-2 break-words text-[14px] text-ink-muted md:text-[15px]">
          {c.excerpt}
        </p>
        <div className={`${s.row} ${s.meta}`}>
          <Avatar name={c.author} small />
          <span className="min-w-0 break-words">{c.author}</span>
          <span>
            · <When at={c.at} />
          </span>
          <span>· {t.replies(thaiNum(c.replies))}</span>
          {cardTags(c).map((x) => (
            <span
              key={x.path}
              className={`${s.suttaTag} inline-block max-w-full truncate text-[13px]`}
            >
              @{x.title}
            </span>
          ))}
        </div>
      </article>
    </li>
  );
}

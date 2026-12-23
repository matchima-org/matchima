'use client';
import { BOARD_SORTS, type BoardListQuery, type BoardSort } from '@matchima/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { listHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { Select } from './select';
import * as s from './styles';
import { useSuttaPicker } from './sutta-picker';

/** "@ กรองตามพระสูตร": picking a text shows the threads that tag it. */
export function SuttaFilter({
  query,
  title,
}: {
  query: BoardListQuery;
  /** Name of the text the list is filtered by now. */
  title: string | null;
}) {
  const router = useRouter();
  const [text, setText] = useState('');
  const picker = useSuttaPicker(
    text.replace(/^\s*@/, '').trim() ? text.replace(/^\s*@/, '') : null,
    (x) => {
      setText('');
      router.push(listHref({ ...query, sutta: x.path, page: 1 }));
    },
  );
  if (query.sutta)
    return (
      <p className={cn(s.row, s.meta)}>
        {t.suttaFilterLabel}
        <span className={cn(s.suttaTag, 'inline-block max-w-full truncate')} data-testid="sutta-on">
          @{title ?? t.suttaUnknown}
        </span>
        <Link href={listHref({ ...query, sutta: undefined, page: 1 })} className={s.quiet}>
          {t.suttaClear}
        </Link>
      </p>
    );
  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) picker.close();
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-label={t.suttaFilterLabel}
        aria-expanded={picker.open}
        {...picker.aria}
        aria-controls={picker.aria['aria-controls'] ?? ''}
        autoComplete="off"
        maxLength={100}
        value={text}
        placeholder={t.suttaFilter}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (picker.onKeyDown(e)) e.preventDefault();
        }}
        className={cn(s.input, 'min-h-[42px] text-ellipsis')}
      />
      {picker.popup && (
        <div className="absolute left-0 right-0 top-full z-20 mt-2">{picker.popup}</div>
      )}
    </div>
  );
}

/** By time only: latest reply, or latest thread. */
export function BoardSortSelect({ query }: { query: BoardListQuery }) {
  const router = useRouter();
  return (
    <Select
      aria-label={t.sortLabel}
      value={query.sort}
      onChange={(e) =>
        router.push(listHref({ ...query, sort: e.target.value as BoardSort, page: 1 }))
      }
      className="min-h-[42px] text-[15px] text-ink-muted"
    >
      {BOARD_SORTS.map((x) => (
        <option key={x} value={x}>
          {t.sort[x]}
        </option>
      ))}
    </Select>
  );
}

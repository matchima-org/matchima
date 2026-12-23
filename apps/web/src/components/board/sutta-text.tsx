'use client';
import {
  BOARD_TEXT_LIMITS,
  type BoardTagInput,
  splitBoardBody,
  tagsInBody,
} from '@matchima/shared';
import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { editionLabel, tagQueryAt } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { useSuttaPicker } from './sutta-picker';

export interface SuttaTextHandle {
  focus: () => void;
  /** Types an "@" where the caret stands (the "@ แท็กพระสูตร" chip). */
  startTag: () => void;
}

const same = (a: BoardTagInput, b: BoardTagInput) =>
  a.path === b.path && a.edition === b.edition && a.n === b.n;

/**
 * Text field with @ tags (MC-Board-New, MC-Board-Thread). The text stays plain text: a tag is "@" and its label, and it
 * exists for as long as those words stand there. The tags are drawn on a copy of the text behind the field; the two
 * share one grid cell, so the field grows with its text and never scrolls apart from the copy.
 */
export function SuttaText({
  id,
  text,
  tags,
  onChange,
  placeholder,
  invalid,
  describedBy,
  label,
  tall = false,
  handle,
}: {
  id: string;
  text: string;
  /** Every tag picked so far; those no longer in the text are left out when the form is sent. */
  tags: BoardTagInput[];
  onChange: (text: string, tags: BoardTagInput[]) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  /** For a field without a visible label of its own. */
  label?: string;
  tall?: boolean;
  handle?: React.Ref<SuttaTextHandle>;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  /** Where the caret goes once React has written the new text. */
  const moveTo = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (moveTo.current === null) return;
    area.current?.setSelectionRange(moveTo.current, moveTo.current);
    moveTo.current = null;
  }, [text]);

  const write = (next: string, at: number, all = tags) => {
    moveTo.current = at;
    setCaret(at);
    onChange(next, all);
  };

  const query = focused ? tagQueryAt(text, caret, tags) : null;
  const onPick = useCallback(
    (item: BoardTagInput) => {
      if (!query) return;
      const inText = tagsInBody(text, tags);
      if (!inText.some((x) => same(x, item)) && inText.length >= BOARD_TEXT_LIMITS.tags)
        return setError(t.form.errors.tags);
      setError('');
      // the same reference in another edition carries the edition's name
      const taken = inText.some((x) => x.label === item.label && !same(x, item));
      const tag = taken ? { ...item, label: editionLabel(item.label, item.editionName) } : item;
      const rest = text.slice(caret);
      const next = `${text.slice(0, query.start)}@${tag.label}${/^\s/.test(rest) ? '' : ' '}${rest}`;
      write(next, query.start + tag.label.length + 2, [
        ...tags.filter((x) => x.label !== tag.label),
        tag,
      ]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `write` only wraps the props listed here
    [query?.start, text, caret, tags, onChange],
  );
  const picker = useSuttaPicker(query?.q ?? null, onPick);

  useImperativeHandle(handle, () => ({
    focus: () => area.current?.focus(),
    startTag: () => {
      const a = area.current;
      if (!a) return;
      a.focus();
      const from = a.selectionStart;
      const at = (/\S$/.test(text.slice(0, from)) ? ' ' : '') + '@';
      write(text.slice(0, from) + at + text.slice(a.selectionEnd), from + at.length);
    },
  }));

  const shared =
    'col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words px-[14px] py-3 text-left text-[16px] leading-[1.65] md:text-[15px]';
  return (
    <div
      className="flex flex-col gap-2"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div
        className={cn(
          'grid rounded-[12px] border bg-surface focus-within:border-kasaya-deep focus-within:outline focus-within:outline-2 focus-within:outline-kasaya-deep',
          invalid ? 'border-alert' : 'border-line',
          tall ? 'min-h-[166px]' : 'min-h-[122px]',
        )}
      >
        <div aria-hidden="true" className={cn(shared, 'text-transparent')}>
          {splitBoardBody(text, tags).map((x, i) =>
            typeof x === 'string' ? (
              x
            ) : (
              <span
                key={i}
                data-testid="tag-mark"
                className="rounded-sm bg-sand shadow-[0_0_0_2px_var(--sand)] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
              >
                @{x.label}
              </span>
            ),
          )}
          {/* the last line break takes up room only when something follows it */}
          {'\u200b'}
        </div>
        <textarea
          ref={area}
          id={id}
          value={text}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-haspopup="listbox"
          {...picker.aria}
          maxLength={BOARD_TEXT_LIMITS.body}
          onChange={(e) => {
            setCaret(e.target.selectionStart);
            setError('');
            onChange(e.target.value, tags);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => {
            if (picker.onKeyDown(e)) e.preventDefault();
          }}
          className={cn(
            shared,
            'resize-none overflow-hidden rounded-[12px] bg-transparent text-ink placeholder:text-ink-muted placeholder:opacity-100 focus:outline-none',
          )}
        />
      </div>
      {picker.popup}
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
    </div>
  );
}

'use client';
import type { BoardTagInput } from '@matchima/shared';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

/** Wait after the last key before the corpus is asked. */
const PAUSE_MS = 250;

type Found = { q: string; items: BoardTagInput[]; down: boolean };

/**
 * Popup of an @ tag (MC-Board-Thread) and of "กรองตามพระสูตร". `q` = what stands after the @, null = closed.
 * The caller keeps the focus in its own field and passes the keys on.
 */
export function useSuttaPicker(q: string | null, onPick: (item: BoardTagInput) => void) {
  const id = useId();
  const [found, setFound] = useState<Found | null>(null);
  const [active, setActive] = useState(0);
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const term = q?.trim() ?? '';

  useEffect(() => {
    if (!term) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      void fetch(`/bff/board/suttas?q=${encodeURIComponent(term)}`, { signal: stop.signal })
        .then(async (r) => {
          const items = r.ok ? ((await r.json()) as { items: BoardTagInput[] }).items : [];
          setFound({ q: term, items, down: !r.ok });
          setActive(0);
        })
        .catch(() => {
          if (!stop.signal.aborted) setFound({ q: term, items: [], down: true });
        });
    }, PAUSE_MS);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [term]);

  const fresh = found && found.q === term && term ? found : null;
  const items = fresh?.items ?? [];
  // Words with a space that match nothing are the writer's own sentence, not a name being looked up.
  const prose = !!fresh && !fresh.down && !items.length && term.includes(' ');
  const open = q !== null && closedFor !== q && !prose;

  const pick = useCallback(
    (x: BoardTagInput) => {
      onPick(x);
      setFound(null);
    },
    [onPick],
  );

  /** true = the key was for the popup. */
  const onKeyDown = (e: React.KeyboardEvent): boolean => {
    if (!open || e.nativeEvent.isComposing) return false;
    if (e.key === 'Escape') {
      setClosedFor(q);
      return true;
    }
    if (!items.length) return false;
    if (e.key === 'ArrowDown') setActive((i) => (i + 1) % items.length);
    else if (e.key === 'ArrowUp') setActive((i) => (i - 1 + items.length) % items.length);
    else if (e.key === 'Enter') pick(items[active] ?? items[0]!);
    else return false;
    return true;
  };

  return {
    open,
    onKeyDown,
    close: () => setClosedFor(q),
    aria: {
      'aria-autocomplete': 'list' as const,
      'aria-controls': open ? id : undefined,
      'aria-activedescendant': open && items.length ? `${id}-${active}` : undefined,
    },
    popup: open ? (
      <Popup id={id} term={term} found={fresh} active={active} setActive={setActive} pick={pick} />
    ) : null,
  };
}

function Popup({
  id,
  term,
  found,
  active,
  setActive,
  pick,
}: {
  id: string;
  term: string;
  found: Found | null;
  active: number;
  setActive: (i: number) => void;
  pick: (x: BoardTagInput) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const items = found?.items ?? [];
  const line = 'block px-[14px] py-[10px]';
  return (
    <div
      className="w-[min(100%,420px)] overflow-hidden rounded-[14px] border border-line bg-surface text-[14px] shadow-[0_12px_32px_rgba(30,42,43,.14)]"
      data-testid="sutta-popup"
    >
      {term && <span className={cn(line, 'text-[12px] text-ink-muted')}>{t.pick.head(term)}</span>}
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={t.pick.label}
        className="max-h-[280px] overflow-y-auto"
      >
        {items.map((x, i) => (
          // The keys belong to the text field (aria-activedescendant), so the rows themselves take only the pointer.
          <div
            key={`${x.edition}/${x.path}/${x.n}`}
            id={`${id}-${i}`}
            role="option"
            tabIndex={-1}
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(x)}
            onKeyDown={undefined}
            className={cn(
              'flex min-h-touch cursor-pointer flex-col justify-center gap-[2px] border-t border-line px-[14px] py-[10px]',
              i === active && 'bg-ground',
            )}
          >
            <b className="break-words">{x.title}</b>
            <span className="text-[12px] text-ink-muted">
              {x.pitaka} · {x.ref} · {x.editionName}
            </span>
          </div>
        ))}
      </div>
      <span className={cn(line, 'text-[12px] text-ink-muted', term && 'border-t border-line')}>
        {found?.down ? t.pick.down : t.pick.foot}
      </span>
      <span role="status" className="sr-only">
        {found && !found.down ? t.pick.found(thaiNum(items.length)) : ''}
      </span>
    </div>
  );
}
